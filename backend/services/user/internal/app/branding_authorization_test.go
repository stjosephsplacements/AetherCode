package app

import (
	"context"
	"encoding/base64"
	"strings"
	"testing"

	centralauthz "github.com/stjosephsplacements/AetherCode/libs/pkg/authz"
)

// Branding exists for the platform (no tenant) and for each college (ADR-0059):
// a college's administrators change their own, and nobody else's.
func TestBrandingBelongsToThePlatformOrOneCollege(t *testing.T) {
	t.Parallel()
	const otherTenant = "018f4b0d-08f8-7c09-9ba7-efdf9c220999"
	keyring, err := centralauthz.ParseKeyring(`[{"audience":"aether_tenant","key_id":"` + testKeyID + `","secret_base64":"` + base64.StdEncoding.EncodeToString([]byte(strings.Repeat("t", 32))) + `"}]`)
	if err != nil {
		t.Fatalf("ParseKeyring() error = %v", err)
	}
	flags := []string{"tenant.branding.read", "tenant.branding.write"}
	admin := Assignment{Role: centralauthz.RoleCollegeAdmin, ScopeKind: "college", TenantID: testTenant, ScopeID: testTenant}
	custom := Assignment{Role: centralauthz.RoleCustom, ScopeKind: "college", TenantID: testTenant, ScopeID: testTenant}
	department := Assignment{Role: centralauthz.RoleDepartmentUser, ScopeKind: "department", TenantID: testTenant, ScopeID: testPrincipal}
	platform := Assignment{Role: centralauthz.RoleSuperAdmin, ScopeKind: "platform"}
	for _, scenario := range []struct {
		name       string
		assignment Assignment
		tenant     string
		action     string
		want       bool
	}{
		{"college admin edits own college", admin, testTenant, "write", true},
		{"college admin reads own college", admin, testTenant, "read", true},
		{"college admin edits another college", admin, otherTenant, "write", false},
		{"college admin edits the platform", admin, "", "write", false},
		{"college admin reads the platform settings", admin, "", "read", false},
		{"custom role with the permission edits own college", custom, testTenant, "write", true},
		{"department user reads own college", department, testTenant, "read", true},
		{"department user edits own college", department, testTenant, "write", false},
		{"platform edits the platform", platform, "", "write", true},
		{"platform edits a college", platform, testTenant, "write", true},
	} {
		service, err := NewService(fakeStore{snapshot: withBits(Snapshot{Revision: 1, Assignments: []Assignment{scenario.assignment}}, flags...)}, keyring, nil, false)
		if err != nil {
			t.Fatalf("NewService() error = %v", err)
		}
		resource := scenario.tenant
		if resource == "" {
			resource = "00000000-0000-4000-8000-0000000000bf"
		}
		decision, err := service.Authorize(context.Background(), Request{
			PrincipalID: testPrincipal, TenantID: scenario.tenant, RequestID: testRequestID,
			Action: scenario.action, ResourceType: "branding", ResourceID: resource, TargetService: "tenant",
		})
		if err != nil {
			t.Fatalf("%s: Authorize() error = %v", scenario.name, err)
		}
		if decision.Allowed != scenario.want {
			t.Fatalf("%s: allowed = %v, want %v", scenario.name, decision.Allowed, scenario.want)
		}
	}
}
