import "server-only";
import type { Readiness } from "@/lib/admin-setup";
import type { Page } from "@/lib/api-types";
import { listBatches, listDepartments } from "./directory";
import { mapLimit } from "./exams";
import { gateway } from "./gateway";

const known = (answer: Promise<unknown[]>): Promise<boolean | null> => answer.then((items) => items.length > 0, () => null);
const first = (path: string) => gateway<Page<unknown>>(path).then((page) => page.items);

/** Where each college stands on the way to its first exam, a few colleges at a time. */
export async function collegeReadiness(colleges: { id: string; display_name: string }[]): Promise<Readiness[]> {
  return mapLimit(colleges, 4, async ({ id, display_name: name }) => {
    const [departments, batches, students, exams] = await Promise.all([
      known(listDepartments(id)),
      known(listBatches(id)),
      known(first(`/user/v1/tenants/${id}/students/roster?limit=1`)),
      known(first(`/assessment/v1/tenants/${id}/exams?limit=1`)),
    ]);
    return { id, name, parts: { departments, batches, students, exams } };
  });
}
