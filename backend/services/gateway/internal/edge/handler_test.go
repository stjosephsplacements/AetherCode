package edge

import (
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/stjosephsplacements/AetherCode/libs/pkg/authn"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/ratelimit"
)

type testVerifier struct {
	claims authn.Claims
	err    error
	calls  atomic.Int32
}

func (verifier *testVerifier) Verify(_ string, _ time.Time) (authn.Claims, error) {
	verifier.calls.Add(1)
	return verifier.claims, verifier.err
}

func newTestHandler(t *testing.T, upstreams map[string]*url.URL, verifier AssertionVerifier, prefixes []string, trusted []*net.IPNet) *Handler {
	t.Helper()
	limiter, err := ratelimit.New(ratelimit.Config{
		Capacity: 100, RefillPerSecond: 100, MaxEntries: 100, IdleTTL: time.Minute,
	})
	if err != nil {
		t.Fatalf("new limiter: %v", err)
	}
	handler, err := New(Config{
		Upstreams:            upstreams,
		Verifier:             verifier,
		Limiter:              limiter,
		TrustedProxyCIDRs:    trusted,
		SEBProtectedPrefixes: prefixes,
		SEBPublicOrigin:      "https://exam.example",
		RequestTimeout:       time.Second,
		SEBValidationTimeout: time.Second,
	})
	if err != nil {
		t.Fatalf("new handler: %v", err)
	}
	return handler
}

func mustURL(t *testing.T, raw string) *url.URL {
	t.Helper()
	parsed, err := url.Parse(raw)
	if err != nil {
		t.Fatalf("parse URL: %v", err)
	}
	return parsed
}

func proxyRequest(method, target string) *http.Request {
	request := httptest.NewRequest(method, target, nil)
	request.RemoteAddr = "192.0.2.44:4242"
	return request
}

func TestHandlerVerifiesProtectedRouteAndStripsServicePrefix(t *testing.T) {
	var calls atomic.Int32
	upstream := httptest.NewServer(http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		calls.Add(1)
		if request.URL.Path != "/v1/attempts" || request.URL.RawQuery != "page=2" {
			t.Errorf("unexpected upstream route %q?%q", request.URL.Path, request.URL.RawQuery)
		}
		if got := request.Header.Get("Authorization"); got != "Bearer assertion" {
			t.Errorf("authorization was not preserved: %q", got)
		}
		if got := request.Header.Get("Idempotency-Key"); got != "key-1" {
			t.Errorf("idempotency key was not preserved: %q", got)
		}
		if got := request.Header.Get("Traceparent"); got != "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00" {
			t.Errorf("traceparent was not preserved: %q", got)
		}
		if got := request.Header.Get("X-Forwarded-For"); got != "192.0.2.44" {
			t.Errorf("unexpected forwarded address: %q", got)
		}
		if got := request.Header.Get("Keep-Alive"); got != "" {
			t.Errorf("hop-by-hop Keep-Alive was forwarded: %q", got)
		}
		writer.WriteHeader(http.StatusCreated)
	}))
	defer upstream.Close()
	verifier := &testVerifier{claims: authn.Claims{Subject: "11111111-1111-4111-8111-111111111111"}}
	handler := newTestHandler(t, map[string]*url.URL{"submission": mustURL(t, upstream.URL)}, verifier, nil, nil)
	request := proxyRequest(http.MethodPost, "/api/submission/v1/attempts?page=2")
	request.Header.Set("Authorization", "Bearer assertion")
	request.Header.Set("Idempotency-Key", "key-1")
	request.Header.Set("Traceparent", "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00")
	// Browsers and nginx send hop-by-hop headers; they are accepted and dropped.
	request.Header.Set("Connection", "keep-alive")
	request.Header.Set("Keep-Alive", "timeout=5")
	recorder := httptest.NewRecorder()

	handler.ServeHTTP(recorder, request)

	if recorder.Code != http.StatusCreated {
		t.Fatalf("status = %d, body = %s", recorder.Code, recorder.Body.String())
	}
	if calls.Load() != 1 || verifier.calls.Load() != 1 {
		t.Fatalf("upstream calls = %d, verifier calls = %d", calls.Load(), verifier.calls.Load())
	}
}

func TestHandlerPublicIdentityRateLimitIsSeparateFromAuthenticated(t *testing.T) {
	authLimiter, err := ratelimit.New(ratelimit.Config{Capacity: 5, RefillPerSecond: 5, MaxEntries: 10, IdleTTL: time.Minute})
	if err != nil {
		t.Fatal(err)
	}
	publicLimiter, err := ratelimit.New(ratelimit.Config{Capacity: 1, RefillPerSecond: 1, MaxEntries: 10, IdleTTL: time.Minute})
	if err != nil {
		t.Fatal(err)
	}
	var loginCalls atomic.Int32
	login := httptest.NewServer(http.HandlerFunc(func(writer http.ResponseWriter, _ *http.Request) {
		loginCalls.Add(1)
		writer.WriteHeader(http.StatusNoContent)
	}))
	defer login.Close()
	var protectedCalls atomic.Int32
	protected := httptest.NewServer(http.HandlerFunc(func(writer http.ResponseWriter, _ *http.Request) {
		protectedCalls.Add(1)
		writer.WriteHeader(http.StatusNoContent)
	}))
	defer protected.Close()
	verifier := &testVerifier{claims: authn.Claims{Subject: "11111111-1111-4111-8111-111111111111"}}
	handler, err := New(Config{
		Upstreams:      map[string]*url.URL{"identity": mustURL(t, login.URL), "submission": mustURL(t, protected.URL)},
		Verifier:       verifier,
		Limiter:        authLimiter,
		PublicLimiter:  publicLimiter,
		RequestTimeout: time.Second, SEBValidationTimeout: time.Second,
	})
	if err != nil {
		t.Fatal(err)
	}
	recorder := httptest.NewRecorder()
	handler.ServeHTTP(recorder, proxyRequest(http.MethodPost, "/api/identity/v1/auth/login"))
	if recorder.Code != http.StatusNoContent || loginCalls.Load() != 1 {
		t.Fatalf("first login status = %d, calls = %d", recorder.Code, loginCalls.Load())
	}
	recorder = httptest.NewRecorder()
	handler.ServeHTTP(recorder, proxyRequest(http.MethodPost, "/api/identity/v1/auth/login"))
	if recorder.Code != http.StatusTooManyRequests || loginCalls.Load() != 1 {
		t.Fatalf("throttled login status = %d, calls = %d", recorder.Code, loginCalls.Load())
	}
	for range 3 {
		recorder = httptest.NewRecorder()
		request := proxyRequest(http.MethodPost, "/api/submission/v1/attempts")
		request.Header.Set("Authorization", "Bearer assertion")
		handler.ServeHTTP(recorder, request)
		if recorder.Code != http.StatusNoContent {
			t.Fatalf("authenticated status = %d", recorder.Code)
		}
	}
	if protectedCalls.Load() != 3 {
		t.Fatalf("protected calls = %d", protectedCalls.Load())
	}
}

func TestHandlerOnlyAllowsExplicitIdentityPublicRoutes(t *testing.T) {
	var calls atomic.Int32
	upstream := httptest.NewServer(http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		calls.Add(1)
		if request.URL.Path != "/v1/auth/login" {
			t.Errorf("unexpected path %q", request.URL.Path)
		}
		writer.WriteHeader(http.StatusNoContent)
	}))
	defer upstream.Close()
	verifier := &testVerifier{claims: authn.Claims{Subject: "11111111-1111-4111-8111-111111111111"}}
	handler := newTestHandler(t, map[string]*url.URL{"identity": mustURL(t, upstream.URL)}, verifier, nil, nil)

	publicRequest := proxyRequest(http.MethodPost, "/api/identity/v1/auth/login")
	publicRecorder := httptest.NewRecorder()
	handler.ServeHTTP(publicRecorder, publicRequest)
	if publicRecorder.Code != http.StatusNoContent || verifier.calls.Load() != 0 {
		t.Fatalf("public route status = %d, verifier calls = %d", publicRecorder.Code, verifier.calls.Load())
	}

	protectedRequest := proxyRequest(http.MethodPost, "/api/identity/v1/auth/change-password")
	protectedRecorder := httptest.NewRecorder()
	handler.ServeHTTP(protectedRecorder, protectedRequest)
	if protectedRecorder.Code != http.StatusUnauthorized {
		t.Fatalf("protected status = %d", protectedRecorder.Code)
	}
}

func TestHandlerNeverRoutesJudgeOrSpoofedForwardingHeaders(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		t.Fatal("upstream must not receive rejected gateway requests")
	}))
	defer upstream.Close()
	verifier := &testVerifier{claims: authn.Claims{Subject: "11111111-1111-4111-8111-111111111111"}}
	handler := newTestHandler(t, map[string]*url.URL{"submission": mustURL(t, upstream.URL)}, verifier, nil, nil)

	judgeRequest := proxyRequest(http.MethodGet, "/api/judge/v1/jobs")
	judgeRecorder := httptest.NewRecorder()
	handler.ServeHTTP(judgeRecorder, judgeRequest)
	if judgeRecorder.Code != http.StatusNotFound {
		t.Fatalf("judge status = %d", judgeRecorder.Code)
	}

	metricsRequest := proxyRequest(http.MethodGet, "/api/submission/metrics")
	metricsRequest.Header.Set("Authorization", "Bearer assertion")
	metricsRecorder := httptest.NewRecorder()
	handler.ServeHTTP(metricsRecorder, metricsRequest)
	if metricsRecorder.Code != http.StatusNotFound {
		t.Fatalf("metrics status = %d, want 404: service metrics are not for users", metricsRecorder.Code)
	}

	spoofedRequest := proxyRequest(http.MethodGet, "/api/submission/v1/attempts")
	spoofedRequest.Header.Set("Authorization", "Bearer assertion")
	spoofedRequest.Header.Set("X-Forwarded-For", "203.0.113.4")
	spoofedRecorder := httptest.NewRecorder()
	handler.ServeHTTP(spoofedRecorder, spoofedRequest)
	if spoofedRecorder.Code != http.StatusBadRequest {
		t.Fatalf("spoofed forwarding status = %d", spoofedRecorder.Code)
	}
}

func TestHandlerUsesForwardedForOnlyFromTrustedIngress(t *testing.T) {
	_, trustedRange, err := net.ParseCIDR("10.0.0.0/8")
	if err != nil {
		t.Fatal(err)
	}
	upstream := httptest.NewServer(http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		if got := request.Header.Get("X-Forwarded-For"); got != "203.0.113.8" {
			t.Errorf("forwarded client = %q", got)
		}
		writer.WriteHeader(http.StatusNoContent)
	}))
	defer upstream.Close()
	verifier := &testVerifier{claims: authn.Claims{Subject: "11111111-1111-4111-8111-111111111111"}}
	handler := newTestHandler(t, map[string]*url.URL{"submission": mustURL(t, upstream.URL)}, verifier, nil, []*net.IPNet{trustedRange})
	request := proxyRequest(http.MethodGet, "/api/submission/v1/attempts")
	request.RemoteAddr = "10.1.2.3:2345"
	request.Header.Set("Authorization", "Bearer assertion")
	request.Header.Set("X-Forwarded-For", "203.0.113.8, 10.1.2.3")
	recorder := httptest.NewRecorder()
	handler.ServeHTTP(recorder, request)
	if recorder.Code != http.StatusNoContent {
		t.Fatalf("status = %d, body = %s", recorder.Code, recorder.Body.String())
	}
}

func TestClientIPIgnoresEntriesTheClientWroteItself(t *testing.T) {
	_, trusted, err := net.ParseCIDR("10.0.0.0/8")
	if err != nil {
		t.Fatal(err)
	}
	handler := newTestHandler(t, map[string]*url.URL{"submission": mustURL(t, "http://127.0.0.1:1")}, &testVerifier{}, nil, []*net.IPNet{trusted})
	for _, test := range []struct{ name, header, want string }{
		{"single client", "203.0.113.8, 10.1.2.3", "203.0.113.8"},
		{"client forged the left of the chain", "10.9.9.9, 198.51.100.7, 10.1.2.3", "198.51.100.7"},
		{"forged public address", "192.0.2.1, 198.51.100.7, 127.0.0.1, 10.1.2.3", "198.51.100.7"},
		{"all hops internal", "10.5.5.5, 10.1.2.3", "10.5.5.5"},
	} {
		request := proxyRequest(http.MethodGet, "/api/submission/v1/attempts")
		request.RemoteAddr = "10.1.2.3:2345"
		request.Header.Set("X-Forwarded-For", test.header)
		got, err := handler.clientIP(request)
		if err != nil || got != test.want {
			t.Errorf("%s: clientIP = %q, %v; want %q", test.name, got, err, test.want)
		}
	}
}

func TestHandlerChecksSEBRequestHashBeforeForwarding(t *testing.T) {
	const tenantID = "33333333-3333-4333-8333-333333333333"
	requestHash, configKeyHash := strings.Repeat("a", 64), strings.Repeat("b", 64)
	var targetCalls atomic.Int32
	target := httptest.NewServer(http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		targetCalls.Add(1)
		for _, header := range []string{secureConfigHeader, secureBrowserHeader} {
			if request.Header.Get(header) != "" {
				t.Errorf("SEB input header %s leaked to the target service", header)
			}
		}
		writer.WriteHeader(http.StatusAccepted)
	}))
	defer target.Close()
	var checks atomic.Int32
	seb := httptest.NewServer(http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		checks.Add(1)
		if request.URL.Path != "/v1/tenants/"+tenantID+"/request-checks" {
			t.Errorf("SEB check path = %s", request.URL.Path)
		}
		if request.Header.Get("Authorization") != "Bearer assertion" {
			t.Errorf("SEB did not receive the original bearer assertion")
		}
		var body sebCheckRequest
		if err := json.NewDecoder(request.Body).Decode(&body); err != nil {
			t.Errorf("decode body: %v", err)
		}
		want := sebCheckRequest{
			URL:         "https://exam.example/api/submission/v1/tenants/" + tenantID + "/attempts/22222222-2222-4222-8222-222222222222/submit?x=%2F",
			RequestHash: requestHash, ConfigKeyHash: configKeyHash, ClientIP: "192.0.2.44",
		}
		if body != want {
			t.Errorf("SEB check = %+v, want %+v", body, want)
		}
		_ = json.NewEncoder(writer).Encode(sebCheckResponse{Result: "matched"})
	}))
	defer seb.Close()
	verifier := &testVerifier{claims: authn.Claims{Subject: "11111111-1111-4111-8111-111111111111"}}
	handler := newTestHandler(t, map[string]*url.URL{
		"submission": mustURL(t, target.URL),
		"seb":        mustURL(t, seb.URL),
	}, verifier, []string{"/api/submission/v1/tenants"}, nil)
	request := proxyRequest(http.MethodPost, "/api/submission/v1/tenants/"+tenantID+"/attempts/22222222-2222-4222-8222-222222222222/submit?x=%2F")
	request.Header.Set("Authorization", "Bearer assertion")
	request.Header.Set(secureBrowserHeader, requestHash)
	request.Header.Set(secureConfigHeader, configKeyHash)
	recorder := httptest.NewRecorder()

	handler.ServeHTTP(recorder, request)

	if recorder.Code != http.StatusAccepted || targetCalls.Load() != 1 || checks.Load() != 1 {
		t.Fatalf("status = %d, target calls = %d, checks = %d", recorder.Code, targetCalls.Load(), checks.Load())
	}
}

func TestHandlerFailsClosedOnSEBCheck(t *testing.T) {
	for name, testCase := range map[string]struct {
		path   string
		result string
		status int
	}{
		"mismatched hash":   {"/api/submission/v1/tenants/33333333-3333-4333-8333-333333333333/attempts", "mismatched", http.StatusOK},
		"missing headers":   {"/api/submission/v1/tenants/33333333-3333-4333-8333-333333333333/attempts", "missing", http.StatusOK},
		"SEB unavailable":   {"/api/submission/v1/tenants/33333333-3333-4333-8333-333333333333/attempts", "", http.StatusServiceUnavailable},
		"no tenant in path": {"/api/submission/v1/tenants/not-a-tenant/attempts", "matched", http.StatusOK},
	} {
		t.Run(name, func(t *testing.T) {
			target := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
				t.Error("target must not receive a failed SEB request")
			}))
			defer target.Close()
			seb := httptest.NewServer(http.HandlerFunc(func(writer http.ResponseWriter, _ *http.Request) {
				writer.WriteHeader(testCase.status)
				_ = json.NewEncoder(writer).Encode(sebCheckResponse{Result: testCase.result})
			}))
			defer seb.Close()
			verifier := &testVerifier{claims: authn.Claims{Subject: "11111111-1111-4111-8111-111111111111"}}
			handler := newTestHandler(t, map[string]*url.URL{
				"submission": mustURL(t, target.URL),
				"seb":        mustURL(t, seb.URL),
			}, verifier, []string{"/api/submission/v1/tenants"}, nil)
			request := proxyRequest(http.MethodGet, testCase.path)
			request.Header.Set("Authorization", "Bearer assertion")
			recorder := httptest.NewRecorder()

			handler.ServeHTTP(recorder, request)

			// A check that could not be made is retryable; a refused one is final. Neither reaches the target.
			want := http.StatusForbidden
			if testCase.status >= http.StatusInternalServerError {
				want = http.StatusServiceUnavailable
			}
			if recorder.Code != want {
				t.Fatalf("status = %d, body = %s", recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestHandlerRefusesRequestsFromOutsideTheLabNetwork(t *testing.T) {
	const tenantID = "33333333-3333-4333-8333-333333333333"
	target := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		t.Error("a request from outside the lab must not reach the service")
	}))
	defer target.Close()
	seb := httptest.NewServer(http.HandlerFunc(func(writer http.ResponseWriter, _ *http.Request) {
		_ = json.NewEncoder(writer).Encode(sebCheckResponse{Result: "network_refused"})
	}))
	defer seb.Close()
	verifier := &testVerifier{claims: authn.Claims{Subject: "11111111-1111-4111-8111-111111111111"}}
	handler := newTestHandler(t, map[string]*url.URL{
		"submission": mustURL(t, target.URL),
		"seb":        mustURL(t, seb.URL),
	}, verifier, []string{"/api/submission/v1/tenants"}, nil)
	request := proxyRequest(http.MethodGet, "/api/submission/v1/tenants/"+tenantID+"/attempts")
	request.Header.Set("Authorization", "Bearer assertion")
	recorder := httptest.NewRecorder()

	handler.ServeHTTP(recorder, request)

	if recorder.Code != http.StatusForbidden || !strings.Contains(recorder.Body.String(), "lab network") {
		t.Fatalf("status = %d, body = %s; want 403 naming the lab network", recorder.Code, recorder.Body.String())
	}
}

// Only a GET of one public profile by slug is anonymous in the user service; everything else there needs a sign-in.
func TestHandlerAllowsOnlyPublicProfileReadsAnonymously(t *testing.T) {
	var paths []string
	upstream := httptest.NewServer(http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		paths = append(paths, request.URL.Path)
		writer.WriteHeader(http.StatusNoContent)
	}))
	defer upstream.Close()
	verifier := &testVerifier{claims: authn.Claims{Subject: "11111111-1111-4111-8111-111111111111"}}
	handler := newTestHandler(t, map[string]*url.URL{"user": mustURL(t, upstream.URL)}, verifier, nil, nil)

	for _, test := range []struct {
		method, path string
		want         int
	}{
		{http.MethodGet, "/api/user/v1/public/profiles/asha-menon", http.StatusNoContent},
		{http.MethodGet, "/api/user/v1/public/profiles/ab", http.StatusUnauthorized},
		{http.MethodGet, "/api/user/v1/public/profiles/asha/extra", http.StatusUnauthorized},
		{http.MethodPut, "/api/user/v1/public/profiles/asha-menon", http.StatusUnauthorized},
		{http.MethodGet, "/api/user/v1/tenants/11111111-1111-4111-8111-111111111111/students", http.StatusUnauthorized},
	} {
		recorder := httptest.NewRecorder()
		handler.ServeHTTP(recorder, proxyRequest(test.method, test.path))
		if recorder.Code != test.want {
			t.Errorf("%s %s = %d, want %d", test.method, test.path, recorder.Code, test.want)
		}
	}
	if len(paths) != 1 || verifier.calls.Load() != 0 {
		t.Fatalf("upstream calls = %v, verifier calls = %d; want one anonymous call", paths, verifier.calls.Load())
	}
}

func TestTalentCardVerificationIsTheOnlyAnonymousAnalyticsRoute(t *testing.T) {
	t.Parallel()
	token := "v1.eyJraWQiOiJhIn0.c2ln"
	for _, test := range []struct {
		method, path string
		want         bool
	}{
		{http.MethodGet, "/v1/public/talent-cards/" + token, true},
		{http.MethodPost, "/v1/public/talent-cards/" + token, false},
		{http.MethodGet, "/v1/public/talent-cards/v2.a.b", false},
		{http.MethodGet, "/v1/public/talent-cards/" + token + "/x", false},
		{http.MethodGet, "/v1/tenants/t/exam-results", false},
	} {
		if got := isPublicTalentCardRoute(test.method, test.path); got != test.want {
			t.Errorf("isPublicTalentCardRoute(%s %s) = %v, want %v", test.method, test.path, got, test.want)
		}
	}
}

func TestLaunchFileIsAnonymousOnlyWithAWellFormedTicket(t *testing.T) {
	t.Parallel()
	path := "/v1/tenants/018f4b0d-08f8-7c09-9ba7-efdf9c223001/exams/018f4b0d-08f8-7c09-9ba7-efdf9c223002/launch-file"
	ticket := strings.Repeat("A", 43)
	for _, test := range []struct {
		method, path, ticket string
		want                 bool
	}{
		{http.MethodGet, path, ticket, true},
		{http.MethodGet, path, "", false},
		{http.MethodGet, path, ticket + "A", false},
		{http.MethodGet, path, "short", false},
		{http.MethodPost, path, ticket, false},
		{http.MethodGet, path + "/x", ticket, false},
		{http.MethodGet, strings.Replace(path, "launch-file", "seb-policy/launch-file", 1), ticket, false},
	} {
		if got := isPublicLaunchFileRoute(test.method, test.path, test.ticket); got != test.want {
			t.Errorf("isPublicLaunchFileRoute(%s %s ticket=%q) = %v, want %v", test.method, test.path, test.ticket, got, test.want)
		}
	}
}
