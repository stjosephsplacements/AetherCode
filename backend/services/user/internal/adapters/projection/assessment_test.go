package projection

import (
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/stjosephsplacements/AetherCode/libs/pkg/messaging"
)

func TestParseAssignmentSnapshotAcceptsRevokedTombstone(t *testing.T) {
	t.Parallel()
	event := messaging.Event{
		ID: "018f4b0d-08f8-7c09-9ba7-efdf9c223421", Type: assessmentCandidateAssignmentEvent,
		SchemaVersion: 1, AggregateType: "candidate_assignment", AggregateID: "018f4b0d-08f8-7c09-9ba7-efdf9c223422",
		TenantID: "018f4b0d-08f8-7c09-9ba7-efdf9c223423", OccurredAt: time.Now().UTC(),
		Payload: []byte(`{"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223423","candidate_assignment_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223422","candidate_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223424","exam_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223425","exam_version_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223426","available_from":"2026-07-24T00:00:00Z","available_until":"2026-07-24T01:00:00Z","attempt_limit":1,"lifecycle_state":"revoked","version":2,"items":[]}`),
	}
	payload, err := parseAssignmentSnapshot(event)
	if err != nil || payload.LifecycleState != "revoked" || payload.Version != 2 {
		t.Fatalf("parseAssignmentSnapshot() = %#v, %v", payload, err)
	}
}

func TestParseAssignmentSnapshotIgnoresUnknownFields(t *testing.T) {
	t.Parallel()
	event := messaging.Event{
		ID: "018f4b0d-08f8-7c09-9ba7-efdf9c223431", Type: assessmentCandidateAssignmentEvent,
		SchemaVersion: 1, AggregateType: "candidate_assignment", AggregateID: "018f4b0d-08f8-7c09-9ba7-efdf9c223432",
		TenantID: "018f4b0d-08f8-7c09-9ba7-efdf9c223433", OccurredAt: time.Now().UTC(),
		Payload: []byte(`{"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223433","candidate_assignment_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223432","candidate_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223434","exam_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223435","exam_version_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223436","available_from":"2026-07-24T00:00:00Z","available_until":"2026-07-24T01:00:00Z","attempt_limit":1,"lifecycle_state":"revoked","version":2,"items":[],"added_by_a_newer_publisher":true}`),
	}
	// Additive fields must never stall the projection: the publisher may roll out first.
	if _, err := parseAssignmentSnapshot(event); err != nil {
		t.Fatalf("parseAssignmentSnapshot() rejected an additive field: %v", err)
	}
}

// Assessment migrations 000020 and 000024 pin key references, the sample bundle,
// limits and languages on every item; items pinned earlier carry nulls. All
// shapes must decode.
func TestParseAssignmentSnapshotAcceptsPinnedBundleReferences(t *testing.T) {
	t.Parallel()
	item := `{"exam_item_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223427","evaluation_bundle_object_key":"qbank/e.bundle","evaluation_bundle_checksum":"` + strings.Repeat("a", 64) + `","maximum_score":10,%s}`
	for name, extra := range map[string]string{
		"pinned":     `"evaluation_bundle_key_reference":"local:k","sample_bundle_object_key":"qbank/s.bundle","sample_bundle_checksum":"` + strings.Repeat("b", 64) + `","sample_bundle_key_reference":"local:k"`,
		"legacy":     `"evaluation_bundle_key_reference":null,"sample_bundle_object_key":null,"sample_bundle_checksum":null,"sample_bundle_key_reference":null,"time_limit_ms":null,"memory_limit_kib":null,"supported_languages":null`,
		"executable": `"time_limit_ms":2000,"memory_limit_kib":262144,"supported_languages":["c","python3"]`,
		"question":   `"title":"Q","prompt_markdown":"p","kind":"mcq","choices":[{"id":"a","text":"x"}],"correct_choices":["a"],"multiple_choice":false,"choice_explanations":{"a":"because"}`,
		"coding":     `"title":"Q","prompt_markdown":"p","kind":"coding","choices":null,"correct_choices":null,"multiple_choice":null,"choice_explanations":null`,
	} {
		event := messaging.Event{
			ID: "018f4b0d-08f8-7c09-9ba7-efdf9c223421", Type: assessmentCandidateAssignmentEvent,
			SchemaVersion: 1, AggregateType: "candidate_assignment", AggregateID: "018f4b0d-08f8-7c09-9ba7-efdf9c223422",
			TenantID: "018f4b0d-08f8-7c09-9ba7-efdf9c223423", OccurredAt: time.Now().UTC(),
			Payload: []byte(`{"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223423","candidate_assignment_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223422","candidate_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223424","exam_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223425","exam_version_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223426","available_from":"2026-07-24T00:00:00Z","available_until":"2026-07-24T01:00:00Z","attempt_limit":1,"lifecycle_state":"active","version":1,"items":[` + fmt.Sprintf(item, extra) + `]}`),
		}
		if payload, err := parseAssignmentSnapshot(event); err != nil || len(payload.Items) != 1 {
			t.Fatalf("%s: parseAssignmentSnapshot() = %#v, %v", name, payload, err)
		}
	}
}

// Assessment migration 000029 adds the exam's title and instructions to every snapshot. Rejecting
// them stalled the projection and left the whole platform unable to authorize.
func TestParseAssignmentSnapshotAcceptsExamTitleAndInstructions(t *testing.T) {
	t.Parallel()
	event := messaging.Event{
		ID: "018f4b0d-08f8-7c09-9ba7-efdf9c223441", Type: assessmentCandidateAssignmentEvent,
		SchemaVersion: 1, AggregateType: "candidate_assignment", AggregateID: "018f4b0d-08f8-7c09-9ba7-efdf9c223442",
		TenantID: "018f4b0d-08f8-7c09-9ba7-efdf9c223443", OccurredAt: time.Now().UTC(),
		Payload: []byte(`{"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223443","candidate_assignment_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223442","candidate_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223444","exam_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223445","exam_version_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223446","available_from":"2026-07-24T00:00:00Z","available_until":"2026-07-24T01:00:00Z","attempt_limit":1,"duration_seconds":3600,"title":"Mid-term","instructions_markdown":"Read first.","lifecycle_state":"revoked","version":2,"items":[]}`),
	}
	payload, err := parseAssignmentSnapshot(event)
	if err != nil || payload.Title == nil || *payload.Title != "Mid-term" {
		t.Fatalf("parseAssignmentSnapshot() = %#v, %v", payload, err)
	}
}

// A multiple-choice item is graded without a bundle: Assessment sends nulls.
func TestParseAssignmentSnapshotAcceptsMultipleChoiceWithoutBundle(t *testing.T) {
	t.Parallel()
	for kind, accepted := range map[string]bool{"mcq": true, "coding": false} {
		item := `{"exam_item_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223427","evaluation_bundle_object_key":null,"evaluation_bundle_checksum":null,"maximum_score":5,"kind":"` + kind + `"}`
		event := messaging.Event{
			ID: "018f4b0d-08f8-7c09-9ba7-efdf9c223451", Type: assessmentCandidateAssignmentEvent,
			SchemaVersion: 1, AggregateType: "candidate_assignment", AggregateID: "018f4b0d-08f8-7c09-9ba7-efdf9c223422",
			TenantID: "018f4b0d-08f8-7c09-9ba7-efdf9c223423", OccurredAt: time.Now().UTC(),
			Payload: []byte(`{"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223423","candidate_assignment_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223422","candidate_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223424","exam_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223425","exam_version_id":"018f4b0d-08f8-7c09-9ba7-efdf9c223426","available_from":"2026-07-24T00:00:00Z","available_until":"2026-07-24T01:00:00Z","attempt_limit":1,"lifecycle_state":"active","version":1,"items":[` + item + `]}`),
		}
		if _, err := parseAssignmentSnapshot(event); (err == nil) != accepted {
			t.Fatalf("%s item without a bundle: parseAssignmentSnapshot() error = %v", kind, err)
		}
	}
}
