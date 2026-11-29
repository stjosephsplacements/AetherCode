import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => ({ value: "token" }) }),
}));

import { gateway } from "./gateway";

describe("gateway retries", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("sends a new request after a refusal instead of reusing the memoised one", async () => {
    vi.stubEnv("GATEWAY_URL", "http://gateway.test");
    const refused = new Response("{}", { status: 429, headers: { "Retry-After": "0.001" } });
    const fetch = vi.fn().mockResolvedValueOnce(refused).mockResolvedValueOnce(Response.json({ ok: true }));
    vi.stubGlobal("fetch", fetch);
    vi.spyOn(Math, "random").mockReturnValue(0);

    await expect(gateway("/user/v1/me")).resolves.toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0]![1].signal).toBeUndefined();
    expect(fetch.mock.calls[1]![1].signal).toBeInstanceOf(AbortSignal);
  });
});
