// Package edge implements AetherCode's stateless public HTTP edge. It is not
// a service-discovery proxy: every reachable destination is fixed at startup.
package edge

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	"github.com/stjosephsplacements/AetherCode/libs/pkg/authn"
	"github.com/stjosephsplacements/AetherCode/libs/pkg/ratelimit"
)

const (
	maxSEBHeaderBytes   = 1024
	maxSEBResponseBytes = 64 << 10
	secureConfigHeader  = "X-SafeExamBrowser-ConfigKeyHash"
	secureBrowserHeader = "X-SafeExamBrowser-RequestHash"
	defaultSEBCheckPath = "/v1/tenants/%s/request-checks"
)

var publicIdentityRoutes = map[string]struct{}{
	http.MethodPost + " /v1/auth/register":                {},
	http.MethodPost + " /v1/auth/verify-email":            {},
	http.MethodPost + " /v1/auth/login":                   {},
	http.MethodPost + " /v1/auth/sso/start":               {},
	http.MethodPost + " /v1/auth/sso/callback":            {},
	http.MethodPost + " /v1/auth/refresh":                 {},
	http.MethodPost + " /v1/auth/logout":                  {},
	http.MethodPost + " /v1/auth/password-reset":          {},
	http.MethodPost + " /v1/auth/password-reset/complete": {},
}

var publicServices = map[string]struct{}{
	"identity":      {},
	"tenant":        {},
	"user":          {},
	"question-bank": {},
	"assessment":    {},
	"submission":    {},
	"seb":           {},
	"notification":  {},
	"analytics":     {},
}

var hopByHopHeaders = map[string]struct{}{
	"connection":          {},
	"keep-alive":          {},
	"proxy-authenticate":  {},
	"proxy-authorization": {},
	"proxy-connection":    {},
	"te":                  {},
	"trailer":             {},
	"transfer-encoding":   {},
	"upgrade":             {},
}

// AssertionVerifier is intentionally minimal so the handler can be tested
// without weakening the production verifier's exact JWS checks.
type AssertionVerifier interface {
	Verify(token string, now time.Time) (authn.Claims, error)
}

// Config is constructed from the validated gateway runtime configuration.
type Config struct {
	Upstreams            map[string]*url.URL
	Verifier             AssertionVerifier
	Limiter              *ratelimit.Limiter
	PublicLimiter        *ratelimit.Limiter
	TrustedProxyCIDRs    []*net.IPNet
	SEBProtectedPrefixes []string
	SEBPublicOrigin      string
	Client               *http.Client
	RequestTimeout       time.Duration
	SEBValidationTimeout time.Duration
	Now                  func() time.Time
}

// Handler proxies only fixed platform service URLs. It holds no positive
// authentication or authorization cache.
type Handler struct {
	upstreams            map[string]*url.URL
	verifier             AssertionVerifier
	limiter              *ratelimit.Limiter
	publicLimiter        *ratelimit.Limiter
	trustedProxyCIDRs    []*net.IPNet
	sebProtectedPrefixes []string
	sebPublicOrigin      string
	client               *http.Client
	sebValidationTimeout time.Duration
	now                  func() time.Time
}

type route struct {
	service       string
	forwardedPath string
	externalPath  string
	upstream      *url.URL
}

func New(config Config) (*Handler, error) {
	if config.Verifier == nil {
		return nil, fmt.Errorf("gateway assertion verifier is required")
	}
	if config.Limiter == nil {
		return nil, fmt.Errorf("gateway limiter is required")
	}
	publicLimiter := config.PublicLimiter
	if publicLimiter == nil {
		publicLimiter = config.Limiter
	}
	if len(config.Upstreams) == 0 {
		return nil, fmt.Errorf("gateway requires at least one upstream")
	}
	upstreams := make(map[string]*url.URL, len(config.Upstreams))
	for service, upstream := range config.Upstreams {
		if _, allowed := publicServices[service]; !allowed || upstream == nil || !upstream.IsAbs() || upstream.Host == "" {
			return nil, fmt.Errorf("invalid gateway upstream %q", service)
		}
		copy := *upstream
		upstreams[service] = &copy
	}
	if len(config.SEBProtectedPrefixes) > 0 && (upstreams["seb"] == nil || config.SEBPublicOrigin == "") {
		return nil, fmt.Errorf("SEB-protected routes require the seb upstream and the public origin")
	}
	for _, prefix := range config.SEBProtectedPrefixes {
		if !validSEBPrefix(prefix) {
			return nil, fmt.Errorf("invalid SEB-protected prefix %q", prefix)
		}
	}
	if config.RequestTimeout <= 0 || config.SEBValidationTimeout <= 0 {
		return nil, fmt.Errorf("gateway request timeouts must be positive")
	}
	client := config.Client
	if client == nil {
		client = secureHTTPClient(config.RequestTimeout)
	}
	now := config.Now
	if now == nil {
		now = time.Now
	}
	return &Handler{
		upstreams:            upstreams,
		verifier:             config.Verifier,
		limiter:              config.Limiter,
		publicLimiter:        publicLimiter,
		trustedProxyCIDRs:    append([]*net.IPNet(nil), config.TrustedProxyCIDRs...),
		sebProtectedPrefixes: append([]string(nil), config.SEBProtectedPrefixes...),
		sebPublicOrigin:      strings.TrimSuffix(config.SEBPublicOrigin, "/"),
		client:               client,
		sebValidationTimeout: config.SEBValidationTimeout,
		now:                  now,
	}, nil
}

// upstreamConnsPerService bounds the requests one gateway replica has open to one service.
const upstreamConnsPerService = 256

func secureHTTPClient(timeout time.Duration) *http.Client {
	transport := http.DefaultTransport.(*http.Transport).Clone()
	// Platform service URLs must be explicit. An environment proxy could turn a
	// redirect or an outage into an unintended external network path.
	transport.Proxy = nil
	// A whole exam hall waits on these connections. A low per-service cap queues requests here, which shows up as
	// tail latency while the service behind is idle; idle connections are kept so a burst does not redial.
	transport.MaxIdleConns = 2048
	transport.MaxIdleConnsPerHost = upstreamConnsPerService
	transport.MaxConnsPerHost = upstreamConnsPerService
	transport.IdleConnTimeout = 90 * time.Second
	return &http.Client{
		Transport: transport,
		Timeout:   timeout,
		CheckRedirect: func(_ *http.Request, _ []*http.Request) error {
			return http.ErrUseLastResponse
		},
	}
}

// ServeHTTP applies header trust rules, verifies every protected request, then
// optionally enforces SEB before opening the fixed upstream connection.
func (handler *Handler) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	matched, err := handler.route(request)
	if err != nil {
		writeError(writer, http.StatusNotFound, "route is not available")
		return
	}
	if err := handler.rejectUnsafeInboundHeaders(request); err != nil {
		writeError(writer, http.StatusBadRequest, "request contains disallowed proxy headers")
		return
	}
	clientIP, err := handler.clientIP(request)
	if err != nil {
		writeError(writer, http.StatusBadRequest, "request has an invalid client address")
		return
	}

	public := (matched.service == "identity" && isPublicIdentityRoute(request.Method, matched.forwardedPath)) ||
		(matched.service == "user" && isPublicProfileRoute(request.Method, matched.forwardedPath)) ||
		(matched.service == "analytics" && isPublicTalentCardRoute(request.Method, matched.forwardedPath)) ||
		(matched.service == "seb" && isPublicLaunchFileRoute(request.Method, matched.forwardedPath, request.URL.Query().Get("ticket"))) ||
		(matched.service == "tenant" && isPublicBrandingRoute(request.Method, matched.forwardedPath))
	assertion := ""
	principalID := ""
	if !public {
		assertion, err = bearerAssertion(request)
		if err != nil {
			writeError(writer, http.StatusUnauthorized, "a valid bearer assertion is required")
			return
		}
		claims, verifyErr := handler.verifier.Verify(assertion, handler.now().UTC())
		if verifyErr != nil {
			writeError(writer, http.StatusUnauthorized, "a valid bearer assertion is required")
			return
		}
		principalID = claims.Subject
		if principalID == "" {
			writeError(writer, http.StatusUnauthorized, "a valid bearer assertion is required")
			return
		}
	}

	limitKey := "ip:" + clientIP
	limiter := handler.limiter
	if principalID != "" {
		limitKey = "principal:" + principalID
	} else if matched.service == "identity" && isPublicIdentityRoute(request.Method, matched.forwardedPath) {
		limiter = handler.publicLimiter
	}
	if !limiter.Allow(limitKey, handler.now()) {
		writer.Header().Set("Retry-After", "1")
		writeError(writer, http.StatusTooManyRequests, "rate limit exceeded")
		return
	}

	if handler.requiresSEB(matched.externalPath) {
		if err := handler.enforceSEB(request, matched, assertion, clientIP); err != nil {
			// A check that could not be made refuses the request too, but says it may be retried: a busy server
			// must not tell a candidate their browser is wrong.
			if errors.Is(err, errSEBUnavailable) {
				writer.Header().Set("Retry-After", "1")
				writeError(writer, http.StatusServiceUnavailable, "the exam check is busy; try again")
				return
			}
			message := "secure exam browser validation failed"
			if errors.Is(err, errOutsideLabNetwork) {
				message = "this exam can only be taken from the college lab network"
			}
			writeError(writer, http.StatusForbidden, message)
			return
		}
	}

	handler.forward(writer, request, matched, clientIP)
}

// Ready verifies that every configured dependency is reachable through its
// operational health endpoint. A healthy process with an unreachable service
// is deliberately not ready for traffic.
func (handler *Handler) Ready(contextValue context.Context) error {
	for service, upstream := range handler.upstreams {
		target := joinURL(upstream, "/healthz")
		request, err := http.NewRequestWithContext(contextValue, http.MethodGet, target.String(), nil)
		if err != nil {
			return fmt.Errorf("build %s readiness request: %w", service, err)
		}
		response, err := handler.client.Do(request)
		if err != nil {
			return fmt.Errorf("probe %s upstream: %w", service, err)
		}
		_, _ = io.Copy(io.Discard, io.LimitReader(response.Body, 4096))
		_ = response.Body.Close()
		if response.StatusCode < http.StatusOK || response.StatusCode >= http.StatusMultipleChoices {
			return fmt.Errorf("%s upstream readiness returned %d", service, response.StatusCode)
		}
	}
	return nil
}

func (handler *Handler) route(request *http.Request) (route, error) {
	if request == nil || request.URL == nil || request.URL.RawPath != "" || strings.Contains(request.URL.Path, "//") || strings.Contains(request.URL.Path, "..") {
		return route{}, errors.New("malformed route")
	}
	pathValue := request.URL.Path
	if !strings.HasPrefix(pathValue, "/api/") {
		return route{}, errors.New("outside API")
	}
	remainder := strings.TrimPrefix(pathValue, "/api/")
	parts := strings.SplitN(remainder, "/", 2)
	if len(parts) == 0 || parts[0] == "" {
		return route{}, errors.New("missing service")
	}
	if _, allowed := publicServices[parts[0]]; !allowed {
		return route{}, errors.New("service not allowlisted")
	}
	upstream, configured := handler.upstreams[parts[0]]
	if !configured {
		return route{}, errors.New("service not configured")
	}
	forwarded := "/"
	if len(parts) == 2 {
		forwarded += parts[1]
	}
	// Prometheus scrapes services directly; their counters are not for users.
	if forwarded == "/metrics" {
		return route{}, errors.New("operational route")
	}
	return route{service: parts[0], forwardedPath: forwarded, externalPath: pathValue, upstream: upstream}, nil
}

// publicProfilePattern is the one anonymous read outside identity: a student's opt-in public profile (ADR-0062).
var publicProfilePattern = regexp.MustCompile(`^/v1/public/profiles/[a-z0-9][a-z0-9-]{2,30}$`)

func isPublicProfileRoute(method, forwardedPath string) bool {
	return method == http.MethodGet && publicProfilePattern.MatchString(forwardedPath)
}

var (
	publicBrandingPattern     = regexp.MustCompile(`^/v1/branding$`)
	publicBrandingLogoPattern = regexp.MustCompile(`^/v1/branding/logos/[0-9a-fA-F-]{36}$`)
)

func isPublicBrandingRoute(method, forwardedPath string) bool {
	return method == http.MethodGet && (publicBrandingPattern.MatchString(forwardedPath) || publicBrandingLogoPattern.MatchString(forwardedPath))
}

// publicTalentCardPattern is the other anonymous read: a recruiter verifying a talent
// card token (ADR-0081). The token is a v1 signed token; Analytics checks the signature.
var publicTalentCardPattern = regexp.MustCompile(`^/v1/public/talent-cards/v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{1,128}$`)

// maxPublicTalentCardPath bounds the claims segment (Go's regexp cannot repeat more than 1000 times). A card's claims
// are a few hundred bytes of JSON at most, base64url encoded; this leaves room for the longest identity fields.
const maxPublicTalentCardPath = 4096

func isPublicTalentCardRoute(method, forwardedPath string) bool {
	return method == http.MethodGet && len(forwardedPath) <= maxPublicTalentCardPath && publicTalentCardPattern.MatchString(forwardedPath)
}

// publicLaunchFilePattern is the one anonymous SEB route: Safe Exam Browser fetching a sebs://
// link has no session, so a one-time launch ticket in the query stands in for the bearer. The SEB
// service spends the ticket; without a well-formed one the request needs a bearer like any other.
var (
	publicLaunchFilePattern = regexp.MustCompile(`^/v1/tenants/[0-9a-fA-F-]{36}/exams/[0-9a-fA-F-]{36}/launch-file$`)
	launchTicketPattern     = regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)
)

func isPublicLaunchFileRoute(method, forwardedPath, ticket string) bool {
	return method == http.MethodGet && publicLaunchFilePattern.MatchString(forwardedPath) && launchTicketPattern.MatchString(ticket)
}

func isPublicIdentityRoute(method, forwardedPath string) bool {
	_, found := publicIdentityRoutes[method+" "+forwardedPath]
	return found
}

func (handler *Handler) requiresSEB(requestPath string) bool {
	for _, prefix := range handler.sebProtectedPrefixes {
		if requestPath == prefix || strings.HasPrefix(requestPath, prefix+"/") {
			return true
		}
	}
	return false
}

func validSEBPrefix(prefix string) bool {
	if !strings.HasPrefix(prefix, "/api/") || strings.HasSuffix(prefix, "/") || strings.Contains(prefix, "%") || strings.Contains(prefix, "//") || strings.Contains(prefix, "..") {
		return false
	}
	parts := strings.Split(strings.TrimPrefix(prefix, "/api/"), "/")
	if len(parts) == 0 {
		return false
	}
	_, allowed := publicServices[parts[0]]
	return allowed
}

func bearerAssertion(request *http.Request) (string, error) {
	values := request.Header.Values("Authorization")
	if len(values) != 1 {
		return "", errors.New("expected exactly one authorization header")
	}
	parts := strings.Fields(values[0])
	if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") || parts[1] == "" {
		return "", errors.New("invalid bearer authorization")
	}
	return parts[1], nil
}

func (handler *Handler) rejectUnsafeInboundHeaders(request *http.Request) error {
	peer, _ := parseIPFromRemoteAddr(request.RemoteAddr)
	trusted := peer != nil && handler.isTrustedProxy(peer)

	for name := range request.Header {
		lower := strings.ToLower(name)
		switch lower {
		case "forwarded", "x-forwarded-host", "x-forwarded-proto", "x-forwarded-port", "x-real-ip", "x-original-url", "x-rewrite-url", "x-accel-redirect", "x-aethercode-principal-id", "x-aethercode-actor-id", "x-aethercode-tenant-id", "x-aethercode-user-id", "x-aethercode-service", "x-aethercode-verified-principal-id":
			if !trusted {
				return fmt.Errorf("spoofable header %q", name)
			}
		}
		if strings.HasPrefix(lower, "x-aethercode-authz-") || strings.HasPrefix(lower, "x-aethercode-internal-") {
			return fmt.Errorf("spoofable internal header %q", name)
		}
	}
	return nil
}

func (handler *Handler) clientIP(request *http.Request) (string, error) {
	peer, err := parseIPFromRemoteAddr(request.RemoteAddr)
	if err != nil {
		return "", err
	}
	forwarded := request.Header.Values("X-Forwarded-For")
	if len(forwarded) == 0 {
		return peer.String(), nil
	}
	if len(forwarded) != 1 || !handler.isTrustedProxy(peer) {
		return "", errors.New("untrusted forwarded-for header")
	}
	parts := strings.Split(forwarded[0], ",")
	if len(parts) == 0 || len(parts) > 16 {
		return "", errors.New("invalid forwarded-for chain")
	}
	chain := make([]net.IP, len(parts))
	for index, part := range parts {
		chain[index] = net.ParseIP(strings.TrimSpace(part))
		if chain[index] == nil {
			return "", errors.New("invalid forwarded-for chain")
		}
	}
	// The client is the rightmost address that none of our own proxies added. Everything to the left of it is
	// whatever the client chose to send (Cloudflare appends to an existing header instead of replacing it), so
	// reading the leftmost entry would let a student outside the lab claim a lab address (ADR-0030).
	// shortcut: loopback counts as a proxy hop because cloudflared runs on the node; drop it if that changes.
	for index := len(chain) - 1; index >= 0; index-- {
		if !chain[index].IsLoopback() && !handler.isTrustedProxy(chain[index]) {
			return chain[index].String(), nil
		}
	}
	return chain[0].String(), nil // every hop is internal: an in-cluster caller
}

func parseIPFromRemoteAddr(remoteAddress string) (net.IP, error) {
	host, _, err := net.SplitHostPort(remoteAddress)
	if err != nil {
		host = remoteAddress
	}
	parsed := net.ParseIP(strings.TrimSpace(host))
	if parsed == nil {
		return nil, errors.New("invalid remote address")
	}
	return parsed, nil
}

func (handler *Handler) isTrustedProxy(peer net.IP) bool {
	for _, cidr := range handler.trustedProxyCIDRs {
		if cidr.Contains(peer) {
			return true
		}
	}
	return false
}

// enforceSEB asks SEB whether this request may proceed (ADR-0022). Safe Exam
// Browser sends sha256(absolute URL + key) for its Browser Exam Key and its
// Config Key on every request; SEB compares them with the keys of the exams
// the bearer candidate is sitting. The URL is rebuilt from the configured
// public origin and the raw request target, exactly as the browser sent it.
// errOutsideLabNetwork: the candidate's open exam is limited to lab networks
// and the request comes from outside them (ADR-0030).
var errOutsideLabNetwork = errors.New("request comes from outside the exam's lab networks")

// errSEBUnavailable: the check could not be made (unreachable, busy or failing), so the answer is unknown.
var errSEBUnavailable = errors.New("SEB request check is unavailable")

func (handler *Handler) enforceSEB(request *http.Request, route route, assertion, clientIP string) error {
	tenantID, err := tenantFromPath(route.externalPath)
	if err != nil {
		return err
	}
	requestHash, err := optionalSEBHeader(request, secureBrowserHeader)
	if err != nil {
		return err
	}
	configKeyHash, err := optionalSEBHeader(request, secureConfigHeader)
	if err != nil {
		return err
	}
	if request.RequestURI == "" || !strings.HasPrefix(request.RequestURI, "/") || strings.Contains(request.RequestURI, "#") {
		return errors.New("request target is not a path")
	}
	result, err := handler.checkSEBRequest(request.Context(), assertion, tenantID, sebCheckRequest{
		URL: handler.sebPublicOrigin + request.RequestURI, RequestHash: requestHash, ConfigKeyHash: configKeyHash,
		ClientIP: clientIP,
	})
	if err != nil {
		return err
	}
	if result == "network_refused" {
		return errOutsideLabNetwork
	}
	if result != "matched" && result != "not_required" {
		return fmt.Errorf("SEB request check returned %s", result)
	}
	return nil
}

// tenantFromPath reads the tenant from /api/<service>/v1/tenants/<id>/...;
// every SEB-protected route is tenant-scoped.
func tenantFromPath(externalPath string) (string, error) {
	parts := strings.Split(externalPath, "/")
	if len(parts) < 6 || parts[3] != "v1" || parts[4] != "tenants" || !isUUID(parts[5]) {
		return "", errors.New("SEB-protected request is not tenant-scoped")
	}
	return parts[5], nil
}

func optionalSEBHeader(request *http.Request, name string) (string, error) {
	values := request.Header.Values(name)
	if len(values) == 0 {
		return "", nil
	}
	if len(values) != 1 || len(values[0]) > maxSEBHeaderBytes {
		return "", fmt.Errorf("invalid %s", name)
	}
	return strings.TrimSpace(values[0]), nil
}

func isUUID(value string) bool {
	if len(value) != 36 {
		return false
	}
	for index, character := range value {
		if index == 8 || index == 13 || index == 18 || index == 23 {
			if character != '-' {
				return false
			}
			continue
		}
		//nolint:staticcheck // QF1001: the negated-range form reads more clearly for character validation
		if !((character >= '0' && character <= '9') || (character >= 'a' && character <= 'f') || (character >= 'A' && character <= 'F')) {
			return false
		}
	}
	return true
}

type sebCheckRequest struct {
	URL           string `json:"url"`
	RequestHash   string `json:"request_hash,omitempty"`
	ConfigKeyHash string `json:"config_key_hash,omitempty"`
	ClientIP      string `json:"client_ip,omitempty"`
}

type sebCheckResponse struct {
	Result string `json:"result"`
}

func (handler *Handler) checkSEBRequest(parentContext context.Context, assertion, tenantID string, check sebCheckRequest) (string, error) {
	payload, err := json.Marshal(check)
	if err != nil {
		return "", fmt.Errorf("marshal SEB request check: %w", err)
	}
	contextValue, cancel := context.WithTimeout(parentContext, handler.sebValidationTimeout)
	defer cancel()
	target := joinURL(handler.upstreams["seb"], fmt.Sprintf(defaultSEBCheckPath, tenantID))
	request, err := http.NewRequestWithContext(contextValue, http.MethodPost, target.String(), strings.NewReader(string(payload)))
	if err != nil {
		return "", fmt.Errorf("create SEB request check: %w", err)
	}
	request.Header.Set("Authorization", "Bearer "+assertion)
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Accept", "application/json")
	response, err := handler.client.Do(request)
	if err != nil {
		return "", fmt.Errorf("%w: call SEB request check: %w", errSEBUnavailable, err)
	}
	defer func() { _ = response.Body.Close() }()
	if response.StatusCode != http.StatusOK {
		_, _ = io.Copy(io.Discard, io.LimitReader(response.Body, maxSEBResponseBytes))
		if response.StatusCode >= http.StatusInternalServerError || response.StatusCode == http.StatusTooManyRequests {
			return "", fmt.Errorf("%w: SEB request check returned %d", errSEBUnavailable, response.StatusCode)
		}
		return "", fmt.Errorf("SEB request check returned %d", response.StatusCode)
	}
	var result sebCheckResponse
	if err := json.NewDecoder(io.LimitReader(response.Body, maxSEBResponseBytes)).Decode(&result); err != nil || result.Result == "" {
		return "", fmt.Errorf("%w: SEB request check returned an invalid response", errSEBUnavailable)
	}
	return result.Result, nil
}

func (handler *Handler) forward(writer http.ResponseWriter, request *http.Request, route route, clientIP string) {
	target := joinURL(route.upstream, route.forwardedPath)
	target.RawQuery = request.URL.RawQuery
	outbound, err := http.NewRequestWithContext(request.Context(), request.Method, target.String(), request.Body)
	if err != nil {
		writeError(writer, http.StatusBadGateway, "unable to construct upstream request")
		return
	}
	outbound.ContentLength = request.ContentLength
	outbound.Header = sanitizedForwardHeaders(request.Header, clientIP, request.Host, request.TLS != nil)
	response, err := handler.client.Do(outbound)
	if err != nil {
		writeError(writer, http.StatusBadGateway, "upstream service is unavailable")
		return
	}
	defer func() { _ = response.Body.Close() }()
	copyResponseHeaders(writer.Header(), response.Header)
	writer.WriteHeader(response.StatusCode)
	_, _ = io.Copy(writer, response.Body)
}

func sanitizedForwardHeaders(source http.Header, clientIP, host string, tls bool) http.Header {
	result := make(http.Header, len(source)+3)
	for name, values := range source {
		lower := strings.ToLower(name)
		if _, forbidden := hopByHopHeaders[lower]; forbidden || lower == "forwarded" || strings.HasPrefix(lower, "x-forwarded-") || lower == "x-real-ip" || lower == "x-original-url" || lower == "x-rewrite-url" || lower == "x-accel-redirect" || lower == "x-aethercode-principal-id" || lower == "x-aethercode-actor-id" || lower == "x-aethercode-tenant-id" || lower == "x-aethercode-user-id" || lower == "x-aethercode-service" || lower == "x-aethercode-verified-principal-id" || strings.HasPrefix(lower, "x-aethercode-authz-") || strings.HasPrefix(lower, "x-aethercode-internal-") || lower == strings.ToLower(secureConfigHeader) || lower == strings.ToLower(secureBrowserHeader) {
			continue
		}
		for _, value := range values {
			result.Add(name, value)
		}
	}
	result.Set("X-Forwarded-For", clientIP)
	result.Set("X-Forwarded-Host", host)
	if tls {
		result.Set("X-Forwarded-Proto", "https")
	} else {
		result.Set("X-Forwarded-Proto", "http")
	}
	return result
}

func copyResponseHeaders(destination, source http.Header) {
	for name, values := range source {
		if _, hopByHop := hopByHopHeaders[strings.ToLower(name)]; hopByHop {
			continue
		}
		for _, value := range values {
			destination.Add(name, value)
		}
	}
}

func joinURL(base *url.URL, suffix string) *url.URL {
	copy := *base
	basePath := strings.TrimSuffix(copy.Path, "/")
	if basePath == "" {
		basePath = "/"
	}
	if suffix == "/" {
		copy.Path = basePath + "/"
	} else {
		copy.Path = strings.TrimSuffix(basePath, "/") + "/" + strings.TrimPrefix(suffix, "/")
	}
	copy.RawPath = ""
	copy.RawQuery = ""
	copy.Fragment = ""
	return &copy
}

func writeError(writer http.ResponseWriter, status int, message string) {
	writer.Header().Set("Content-Type", "application/json")
	writer.Header().Set("Cache-Control", "no-store")
	writer.WriteHeader(status)
	payload, _ := json.Marshal(struct {
		Error string `json:"error"`
	}{Error: message})
	_, _ = writer.Write(payload)
	_, _ = io.WriteString(writer, "\n")
}
