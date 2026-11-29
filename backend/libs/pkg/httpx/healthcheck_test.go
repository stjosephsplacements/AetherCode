package httpx

import (
	"context"
	"net"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestHealthcheck(t *testing.T) {
	status := http.StatusOK
	server := httptest.NewServer(http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		if request.URL.Path != "/healthz" {
			writer.WriteHeader(http.StatusNotFound)
			return
		}
		writer.WriteHeader(status)
	}))
	defer server.Close()
	_, port, err := net.SplitHostPort(server.Listener.Addr().String())
	if err != nil {
		t.Fatal(err)
	}
	address := "0.0.0.0:" + port

	if err := Healthcheck(context.Background(), address); err != nil {
		t.Fatalf("a healthy server: %v", err)
	}
	status = http.StatusServiceUnavailable
	if err := Healthcheck(context.Background(), address); err == nil {
		t.Fatal("an unhealthy server passed")
	}
	server.Close()
	if err := Healthcheck(context.Background(), address); err == nil {
		t.Fatal("a stopped server passed")
	}
	if err := Healthcheck(context.Background(), "no-port"); err == nil {
		t.Fatal("an address without a port passed")
	}
}
