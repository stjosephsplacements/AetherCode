"use client";

import { useEffect, useState } from "react";
import { ActionForm, Field, Select } from "@/components/staff/form";
import { modalForm } from "@/components/ui/dialog";
import { importIntakeTopic, loadIntakeTopics, type IntakeTopicOption } from "./actions";

export function IntakeImportForm({ topics: initial }: { topics: IntakeTopicOption[] }) {
  const [topics, setTopics] = useState(initial);
  useEffect(() => {
    if (initial.length > 0) return;
    loadIntakeTopics().then(setTopics).catch(() => setTopics([]));
  }, [initial.length]);
  return (
    <ActionForm action={importIntakeTopic} submitLabel="Import topic" {...modalForm}>
      <Field label="Intake topic" htmlFor="intake_topic" hint="Questions the judge verified in the intake app. Importing a topic again skips what is already here.">
        <Select id="intake_topic" name="topic_id" defaultValue="" required>
          <option value="">Choose a topic…</option>
          {topics.map((topic) => (
            <option key={topic.id} value={topic.id}>
              {topic.parentName ? `${topic.parentName} / ${topic.name}` : topic.name} ({topic.questionCount})
            </option>
          ))}
        </Select>
      </Field>
    </ActionForm>
  );
}
