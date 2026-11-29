package httpadapter

import (
	"bytes"
	"encoding/json"
	"errors"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"

	apperrors "github.com/stjosephsplacements/AetherCode/libs/pkg/errors"
	"github.com/stjosephsplacements/AetherCode/services/tenant/internal/domain/branding"
)

func TestDecodeBrandingBody(t *testing.T) {
	t.Parallel()
	request := httptest.NewRequest(http.MethodPut, "/v1/branding/platform", bytes.NewReader([]byte(`{"app_name":"College","accent_color":"#336699"}`)))
	request.Header.Set("Content-Type", "application/json")
	body, err := decodeBrandingBody(request)
	if err != nil || body.AppName != "College" || body.accentColor != "#336699" {
		t.Fatalf("decode branding body: %+v err=%v", body, err)
	}
}

func TestOptionalTenantQuery(t *testing.T) {
	t.Parallel()
	request := httptest.NewRequest(http.MethodGet, "/v1/branding", nil)
	if id, err := optionalTenantQuery(request); err != nil || id != nil {
		t.Fatalf("empty tenant query: %v %v", id, err)
	}
	const college = "018f4b0d-08f8-7c09-9ba7-efdf9c220001"
	request = httptest.NewRequest(http.MethodGet, "/v1/branding?tenant_id="+college, nil)
	if id, err := optionalTenantQuery(request); err != nil || id == nil || *id != college {
		t.Fatalf("valid tenant query: %v %v", id, err)
	}
	request = httptest.NewRequest(http.MethodGet, "/v1/branding?tenant_id=not-a-uuid", nil)
	if _, err := optionalTenantQuery(request); err == nil {
		t.Fatal("invalid tenant query should fail")
	}
}

func TestReadLogoUpload(t *testing.T) {
	t.Parallel()
	upload := func(size int) (int, error) {
		body := &bytes.Buffer{}
		writer := multipart.NewWriter(body)
		part, err := writer.CreateFormFile("logo", "logo.png")
		if err != nil {
			t.Fatal(err)
		}
		if _, err := part.Write(bytes.Repeat([]byte{'a'}, size)); err != nil {
			t.Fatal(err)
		}
		if err := writer.Close(); err != nil {
			t.Fatal(err)
		}
		request := httptest.NewRequest(http.MethodPost, "/v1/branding/platform/logos", body)
		request.Header.Set("Content-Type", writer.FormDataContentType())
		data, _, err := readLogoUpload(httptest.NewRecorder(), request)
		return len(data), err
	}
	if size, err := upload(branding.MaxLogoBytes); err != nil || size != branding.MaxLogoBytes {
		t.Fatalf("a logo at the limit: %d %v", size, err)
	}
	for _, size := range []int{branding.MaxLogoBytes + 1, 2 * branding.MaxLogoBytes} {
		_, err := upload(size)
		var refused *apperrors.Error
		if !errors.As(err, &refused) || refused.Code != apperrors.CodeInvalidArgument {
			t.Fatalf("%d bytes: %v", size, err)
		}
	}
}

func TestBrandingPayloadJSON(t *testing.T) {
	t.Parallel()
	var payload brandingPayload
	if err := json.Unmarshal([]byte(`{"app_name":"Aether","accent_color":"#336699"}`), &payload); err != nil || payload.AppName != "Aether" {
		t.Fatalf("payload json: %+v err=%v", payload, err)
	}
}
