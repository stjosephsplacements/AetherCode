package httpx

import (
	"context"
	"fmt"
	"net"
	"net/http"
	"os"
	"time"
)

// ExitIfHealthcheck handles `server healthcheck`: it asks the running server's
// /healthz and exits 0 or 1, without starting anything. Service images are built
// from scratch, so a container health check has no shell or wget to use. Call it
// first in main.
func ExitIfHealthcheck() {
	if len(os.Args) != 2 || os.Args[1] != "healthcheck" {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if err := Healthcheck(ctx, os.Getenv("HTTP_ADDR")); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	os.Exit(0)
}

// Healthcheck reports whether the server listening on address, an HTTP_ADDR such
// as "0.0.0.0:8080" (":8080" when empty), answers /healthz with 200. It always
// asks over loopback.
func Healthcheck(ctx context.Context, address string) error {
	if address == "" {
		address = ":8080"
	}
	_, port, err := net.SplitHostPort(address)
	if err != nil {
		return fmt.Errorf("healthcheck address %q: %w", address, err)
	}
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, "http://"+net.JoinHostPort("127.0.0.1", port)+"/healthz", nil)
	if err != nil {
		return fmt.Errorf("healthcheck request: %w", err)
	}
	// No proxy: the question is only ever for this container.
	client := &http.Client{
		Transport: &http.Transport{Proxy: nil, DisableKeepAlives: true},
		// A redirect is an answer other than 200, wherever it points.
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
	response, err := client.Do(request)
	if err != nil {
		return fmt.Errorf("healthcheck: %w", err)
	}
	defer response.Body.Close() //nolint:errcheck
	if response.StatusCode != http.StatusOK {
		return fmt.Errorf("healthcheck: /healthz answered %d", response.StatusCode)
	}
	return nil
}
