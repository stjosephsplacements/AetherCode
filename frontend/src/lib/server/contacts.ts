import "server-only";

/**
 * Addresses each deployment publishes, from its environment. A page shows a
 * contact only when it is set, so self-hosted copies never point at ours.
 */
export type Contacts = {
  /** Help with accounts and exams. */
  support: string | null;
  /** The grievance officer the DPDP Act requires a data fiduciary to name. */
  grievance: string | null;
  /**
   * Where vulnerability reports go, one or more addresses separated by commas. When empty, the page sends
   * reports through the college's exam administrator.
   */
  security: string[];
};

const isEmail = (value: string) => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(value);

const emails = (name: string) =>
  (process.env[name] ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(isEmail);

const email = (name: string) => emails(name)[0] ?? null;

export function contacts(): Contacts {
  return { support: email("SUPPORT_EMAIL"), grievance: email("GRIEVANCE_EMAIL"), security: emails("SECURITY_EMAIL") };
}
