package app

import (
	"testing"

	centralauthz "github.com/stjosephsplacements/AetherCode/libs/pkg/authz"
)

// ADR-0102: a placement officer reads the directory of every college and
// changes none of it.
func TestPlacementOfficerDirectoryIsReadOnly(t *testing.T) {
	t.Parallel()
	officer := Assignment{Role: centralauthz.RolePlacementUser, ScopeKind: "placement_department", ScopeID: "track"}
	held := map[string]struct{}{"track": {}}
	for _, test := range []struct {
		service, action, resource, tenant string
		want                              bool
	}{
		{"tenant", "read", "tenants", "", true},
		{"tenant", "read", "placement_organizations", "", true},
		{"tenant", "read", "departments", "college", true},
		{"tenant", "read", "batches", "college", true},
		{"tenant", "write", "tenants", "", false},
		{"tenant", "write", "placement_organizations", "", false},
		{"tenant", "delete", "departments", "college", false},
		{"tenant", "write", "batches", "college", false},
		{"tenant", "read", "provisioning_requests", "", false},
		{"tenant", "read", "legal_holds", "college", false},
		{"tenant", "read", "retention_policies", "college", false},
		{"user", "read", "staff_audit", "college", false},
	} {
		request := Request{TargetService: test.service, Action: test.action, ResourceType: test.resource, ResourceID: test.resource, TenantID: test.tenant}
		if got := assignmentApplies(officer, request, false, nil, held, nil); got != test.want {
			t.Errorf("%s %s %s tenant=%q = %v, want %v", test.service, test.action, test.resource, test.tenant, got, test.want)
		}
		// An officer whose membership in the track ended reads none of it.
		if assignmentApplies(officer, request, false, nil, nil, nil) {
			t.Errorf("%s %s %s applied without a staff membership", test.service, test.action, test.resource)
		}
	}
}
