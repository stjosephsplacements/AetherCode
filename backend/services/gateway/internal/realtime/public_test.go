package realtime

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"slices"
	"sync/atomic"
	"testing"
	"time"
)

func TestPublicStatus(t *testing.T) {
	var probes atomic.Int64
	upstream := httptest.NewServer(http.HandlerFunc(func(writer http.ResponseWriter, _ *http.Request) {
		probes.Add(1)
		writer.WriteHeader(http.StatusOK)
	}))
	defer upstream.Close()
	address, err := url.Parse(upstream.URL)
	if err != nil {
		t.Fatal(err)
	}
	prober := NewProber(map[string]*url.URL{"user": address}, map[string]string{"user": "Accounts"}, upstream.Client(), time.Second)
	handler := PublicStatus(prober)
	serve := func(method string) *httptest.ResponseRecorder {
		recorder := httptest.NewRecorder()
		handler.ServeHTTP(recorder, httptest.NewRequest(method, "/api/status", nil))
		return recorder
	}

	if early := serve(http.MethodGet); early.Code != http.StatusServiceUnavailable {
		t.Fatalf("before the first probe: status %d, want 503", early.Code)
	}

	prober.latest = prober.Probe(context.Background())
	probed := probes.Load()
	response := serve(http.MethodGet)
	if response.Code != http.StatusOK || response.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("status %d, cache %q", response.Code, response.Header().Get("Cache-Control"))
	}
	if probes.Load() != probed {
		t.Fatal("a public request probed an upstream")
	}

	// Nothing beyond the snapshot's public fields may appear, least of all upstream addresses.
	var body struct {
		Services []map[string]any `json:"services"`
	}
	if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if len(body.Services) != 1 {
		t.Fatalf("services = %v", body.Services)
	}
	fields := make([]string, 0, len(body.Services[0]))
	for field := range body.Services[0] {
		fields = append(fields, field)
	}
	slices.Sort(fields)
	if want := []string{"description", "milliseconds", "name", "ready"}; !slices.Equal(fields, want) {
		t.Fatalf("fields = %v, want %v", fields, want)
	}

	if posted := serve(http.MethodPost); posted.Code != http.StatusMethodNotAllowed {
		t.Fatalf("POST: status %d, want 405", posted.Code)
	}
}
