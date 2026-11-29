package realtime

import (
	"encoding/json"
	"net/http"
)

// PublicStatus serves the prober's latest snapshot to anyone, for the public
// status page (ADR-0095). It carries only what Health carries: each service's
// name, description, readiness and response time. A request never probes an
// upstream, so anonymous traffic cannot be turned into load on the services.
func PublicStatus(prober *Prober) http.Handler {
	return http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		if request.Method != http.MethodGet && request.Method != http.MethodHead {
			writer.Header().Set("Allow", "GET, HEAD")
			writeError(writer, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		snapshot := prober.Latest()
		if snapshot.CheckedAt.IsZero() {
			writer.Header().Set("Retry-After", "1")
			writeError(writer, http.StatusServiceUnavailable, "no health snapshot yet")
			return
		}
		writer.Header().Set("Content-Type", "application/json")
		writer.Header().Set("Cache-Control", "no-store")
		_ = json.NewEncoder(writer).Encode(snapshot)
	})
}
