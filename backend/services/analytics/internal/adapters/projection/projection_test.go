package projection

import (
	"encoding/json"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/stjosephsplacements/AetherCode/libs/pkg/messaging"
)

const projectionUUID = "018f4b0d-08f8-7c09-9ba7-efdf9c220099"

func TestDecodeAttemptGradedContract(t *testing.T) {
	event := messaging.Event{
		ID: projectionUUID, Type: AttemptGradedEventType, SchemaVersion: 1,
		AggregateType: "attempt", AggregateID: projectionUUID, TenantID: projectionUUID,
		OccurredAt: time.Now().UTC(), Payload: json.RawMessage(`{
			"attempt_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"candidate_assignment_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"candidate_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"exam_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"exam_version_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"attempt_number":1,"lifecycle_state":"graded","score":7,"maximum_score":10,
			"completed_at":"2026-07-24T00:00:00Z"
		}`),
	}
	var payload attemptGraded
	if err := decodeEvent(event, AttemptGradedEventType, &payload); err != nil {
		t.Fatalf("decodeEvent() error = %v", err)
	}
	if !scoreWithinMaximum(payload.Score, payload.MaximumScore) || payload.LifecycleState != "graded" {
		t.Fatal("graded payload did not preserve score fields")
	}
}

func TestDecodeAttemptSubmittedContract(t *testing.T) {
	validPayload := `{
		"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"attempt_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"candidate_assignment_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"candidate_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"exam_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"exam_version_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"evaluation_request_count":5,
		"submitted_at":"2026-07-24T00:00:00Z"
	}`
	cases := []struct {
		name          string
		payload       string
		aggregateType string
		wantErr       bool
	}{
		{name: "valid submission", payload: validPayload, aggregateType: "attempt"},
		{name: "wrong aggregate type", payload: validPayload, aggregateType: "candidate_assignment", wantErr: true},
	}
	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			event := messaging.Event{
				ID: projectionUUID, Type: AttemptSubmittedEventType, SchemaVersion: 1,
				AggregateType: testCase.aggregateType, AggregateID: projectionUUID, TenantID: projectionUUID,
				OccurredAt: time.Now().UTC(), Payload: json.RawMessage(testCase.payload),
			}
			var payload attemptSubmitted
			err := decodeEvent(event, AttemptSubmittedEventType, &payload)
			if err == nil && testCase.aggregateType != "attempt" {
				err = fmt.Errorf("wrong aggregate type")
			}
			if (err != nil) != testCase.wantErr {
				t.Fatalf("decodeEvent() error = %v, wantErr %t", err, testCase.wantErr)
			}
			if !testCase.wantErr && payload.SubmittedAt.IsZero() {
				t.Fatal("submitted_at was not decoded")
			}
		})
	}
}

func TestDecodeAttemptStartedContract(t *testing.T) {
	validPayload := `{
		"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"attempt_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"candidate_assignment_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"candidate_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"exam_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"exam_version_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"started_at":"2026-07-24T00:00:00Z"
	}`
	cases := []struct {
		name          string
		payload       string
		aggregateType string
		wantErr       bool
	}{
		{name: "strict safe payload", payload: validPayload, aggregateType: "attempt"},
		{name: "wrong aggregate type", payload: validPayload, aggregateType: "candidate_assignment", wantErr: true},
	}
	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			payload, err := decodeAttemptStarted(messaging.Event{
				ID: projectionUUID, Type: AttemptStartedEventType, SchemaVersion: 1,
				AggregateType: testCase.aggregateType, AggregateID: projectionUUID, TenantID: projectionUUID,
				OccurredAt: time.Now().UTC(), Payload: json.RawMessage(testCase.payload),
			})
			if (err != nil) != testCase.wantErr {
				t.Fatalf("decodeAttemptStarted() error = %v, wantErr %t", err, testCase.wantErr)
			}
			if !testCase.wantErr && payload.StartedAt.IsZero() {
				t.Fatal("started_at was not decoded")
			}
		})
	}
}

func TestAssignmentItemsRejectDuplicateAndInvalidChecksums(t *testing.T) {
	valid := assignmentItem{ExamItemID: projectionUUID, EvaluationBundleObjectKey: "bundle/key", EvaluationBundleChecksum: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", MaximumScore: json.Number("1")}
	if validAssignmentItems([]assignmentItem{valid, valid}) {
		t.Fatal("duplicate assignment items were accepted")
	}
	valid.EvaluationBundleChecksum = "bad"
	if validAssignmentItems([]assignmentItem{valid}) {
		t.Fatal("invalid checksum was accepted")
	}
}

func TestDecodeStudentBatchAffiliationSnapshotContract(t *testing.T) {
	validActive := `{
		"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"student_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"batch_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
		"lifecycle_state":"active","version":1
	}`
	cases := []struct {
		name    string
		payload string
		wantErr bool
	}{
		{name: "active membership", payload: validActive},
		{name: "inactive null batch", payload: `{
			"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"student_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"batch_id":null,"lifecycle_state":"inactive","version":2
		}`},
		{name: "inactive omitted batch", payload: `{
			"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"student_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"lifecycle_state":"inactive","version":2
		}`},
		{name: "active without batch", payload: `{
			"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"student_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"batch_id":null,"lifecycle_state":"active","version":1
		}`, wantErr: true},
		{name: "inactive may identify prior batch", payload: `{
			"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"student_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"batch_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"lifecycle_state":"inactive","version":2
		}`},
		{name: "inactive invalid batch", payload: `{
			"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"student_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"batch_id":"not-a-uuid","lifecycle_state":"inactive","version":2
		}`, wantErr: true},
		{name: "nonpositive version", payload: `{
			"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"student_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"batch_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"lifecycle_state":"active","version":0
		}`, wantErr: true},
		{name: "with principal", payload: `{
			"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"student_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"principal_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220098",
			"batch_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
			"lifecycle_state":"active","version":1
		}`},
	}
	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			event := messaging.Event{
				ID: projectionUUID, Type: StudentBatchAffiliationEventType, SchemaVersion: 1,
				AggregateType: "student", AggregateID: projectionUUID, TenantID: projectionUUID,
				OccurredAt: time.Now().UTC(), Payload: json.RawMessage(testCase.payload),
			}
			_, err := decodeStudentBatchAffiliationSnapshot(event)
			if (err != nil) != testCase.wantErr {
				t.Fatalf("decodeStudentBatchAffiliationSnapshot() error = %v, wantErr %t", err, testCase.wantErr)
			}
		})
	}
}

// judgeCompletedPayload mirrors the exact object built by Submission's
// record_judge_completion (migration 000018), the only producer of this event.
const judgeCompletedPayload = `{
	"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
	"evaluation_request_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
	"judge_job_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
	"judge_event_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099",
	"verdict":"accepted","execution_time_ms":12,"memory_kib":2048,
	"result_object_key":null,"result_checksum":null,"encryption_key_reference":null,
	"completed_at":"2026-10-03T08:15:30.123456Z"
}`

func TestDecodeJudgeCompletedContract(t *testing.T) {
	event := messaging.Event{
		ID: projectionUUID, Type: JudgeCompletedEventType, SchemaVersion: 1,
		AggregateType: "evaluation_request", AggregateID: projectionUUID, TenantID: projectionUUID,
		OccurredAt: time.Date(2026, 10, 3, 9, 0, 0, 0, time.UTC), Payload: json.RawMessage(judgeCompletedPayload),
	}
	payload, completedAt, err := decodeJudgeCompleted(event)
	if err != nil {
		t.Fatalf("decodeJudgeCompleted() error = %v", err)
	}
	if payload.Verdict != "accepted" {
		t.Fatalf("verdict = %q", payload.Verdict)
	}
	// The canonical completion time comes from the payload, not the envelope.
	if want := time.Date(2026, 10, 3, 8, 15, 30, 123456000, time.UTC); !completedAt.Equal(want) {
		t.Fatalf("completedAt = %v, want %v", completedAt, want)
	}
}

func TestDecodeJudgeCompletedRejectsInvalidCompletionTime(t *testing.T) {
	for name, value := range map[string]string{"missing": "", "malformed": `"yesterday"`} {
		var payload string
		if value == "" {
			payload = `{"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099","evaluation_request_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099","judge_job_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099","judge_event_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099","verdict":"accepted","execution_time_ms":null,"memory_kib":null,"result_object_key":null,"result_checksum":null,"encryption_key_reference":null}`
		} else {
			payload = fmt.Sprintf(`{"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099","evaluation_request_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099","judge_job_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099","judge_event_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099","verdict":"accepted","execution_time_ms":null,"memory_kib":null,"result_object_key":null,"result_checksum":null,"encryption_key_reference":null,"completed_at":%s}`, value)
		}
		event := messaging.Event{
			ID: projectionUUID, Type: JudgeCompletedEventType, SchemaVersion: 1,
			AggregateType: "evaluation_request", AggregateID: projectionUUID, TenantID: projectionUUID,
			OccurredAt: time.Now().UTC(), Payload: json.RawMessage(payload),
		}
		if _, _, err := decodeJudgeCompleted(event); err == nil {
			t.Fatalf("%s completed_at was accepted", name)
		}
	}
}

// Assessment migration 000020 adds pinned key references and the sample
// bundle to each item (null on older items); the strict decoder accepts both.
func TestDecodeAssignmentSnapshotAcceptsPinnedBundleReferences(t *testing.T) {
	for _, extra := range []string{
		`"evaluation_bundle_key_reference":"local:k","sample_bundle_object_key":"s","sample_bundle_checksum":"c","sample_bundle_key_reference":"local:k"`,
		`"evaluation_bundle_key_reference":null,"sample_bundle_object_key":null,"sample_bundle_checksum":null,"sample_bundle_key_reference":null,"time_limit_ms":null,"memory_limit_kib":null,"supported_languages":null`,
		`"time_limit_ms":2000,"memory_limit_kib":262144,"supported_languages":["c","python3"]`,
	} {
		event := messaging.Event{
			ID: projectionUUID, Type: AssignmentSnapshotEventType, SchemaVersion: 1,
			AggregateType: "candidate_assignment", AggregateID: projectionUUID, TenantID: projectionUUID,
			OccurredAt: time.Now().UTC(), Payload: json.RawMessage(`{"items":[{"exam_item_id":"` + projectionUUID +
				`","evaluation_bundle_object_key":"e","evaluation_bundle_checksum":"c","maximum_score":10,` + extra + `}]}`),
		}
		var payload assignmentSnapshot
		if err := decodeEvent(event, AssignmentSnapshotEventType, &payload); err != nil || len(payload.Items) != 1 {
			t.Fatalf("decodeEvent() = %#v, %v", payload, err)
		}
	}
}

// The decoder reads only the fields it declares, so a reference to a student's source code that a
// publisher adds by mistake is dropped and never reaches the analytics tables.
func TestDecodeAttemptStartedDropsUndeclaredSourceReferences(t *testing.T) {
	t.Parallel()
	payload, err := decodeAttemptStarted(messaging.Event{
		ID: projectionUUID, Type: AttemptStartedEventType, SchemaVersion: 1, AggregateType: "attempt", AggregateID: projectionUUID,
		TenantID: projectionUUID, OccurredAt: time.Now().UTC(),
		Payload: []byte(`{"tenant_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099","attempt_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099","candidate_assignment_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099","candidate_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099","exam_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099","exam_version_id":"018f4b0d-08f8-7c09-9ba7-efdf9c220099","started_at":"2026-07-24T00:00:00Z","source_object_key":"must-not-be-kept"}`),
	})
	if err != nil {
		t.Fatalf("decodeAttemptStarted() error = %v", err)
	}
	if strings.Contains(fmt.Sprintf("%+v", payload), "must-not-be-kept") {
		t.Fatalf("the source reference reached the decoded payload: %+v", payload)
	}
}

func TestAssignmentItemsAcceptMultipleChoiceWithoutBundle(t *testing.T) {
	mcq, coding := "mcq", "coding"
	item := assignmentItem{ExamItemID: projectionUUID, MaximumScore: json.Number("1"), Kind: &mcq}
	if !validAssignmentItems([]assignmentItem{item}) {
		t.Fatal("multiple-choice item without a bundle was rejected")
	}
	item.Kind = &coding
	if validAssignmentItems([]assignmentItem{item}) {
		t.Fatal("coding item without a bundle was accepted")
	}
}
