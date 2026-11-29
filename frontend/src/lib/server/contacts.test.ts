import { afterEach, describe, expect, it, vi } from "vitest";
import { contacts } from "./contacts";

vi.mock("server-only", () => ({}));

describe("contacts", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("lists every security address in order", () => {
    vi.stubEnv("SECURITY_EMAIL", "admin@example.org, security@example.edu");
    expect(contacts().security).toEqual(["admin@example.org", "security@example.edu"]);
  });

  it("drops anything that is not an address", () => {
    vi.stubEnv("SECURITY_EMAIL", "nobody,,a@b, ok@example.org");
    expect(contacts().security).toEqual(["ok@example.org"]);
  });

  it("is empty when unset, and single addresses stay single", () => {
    vi.stubEnv("SECURITY_EMAIL", "");
    vi.stubEnv("SUPPORT_EMAIL", " help@example.org ");
    expect(contacts()).toMatchObject({ security: [], support: "help@example.org", grievance: null });
  });
});
