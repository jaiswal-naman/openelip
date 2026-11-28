import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApi } from "@/lib/api/client";
import { fail, fakeFetch, ok } from "@/test/render";
import Home from "./page";

// Where a person in local mode starts. redirect() ends the render by throwing in Next; here it throws the target.
let routes: Record<string, Response> = {};
vi.mock("@/lib/api/server", () => ({
  serverApi: async () => createApi({ baseUrl: "http://localhost", fetch: fakeFetch(routes).fetch }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));

// An invented account
const me = { id: "5c9d1e3f-4a6b-4c8d-8e2f-a3b4c5d6e780", email: "owner@example.test", timezone: "UTC", created_at: "2026-11-22T00:00:00Z" };

describe("the home page in local mode", () => {
  beforeEach(() => vi.stubEnv("APP_MODE", "local"));
  afterEach(() => vi.unstubAllEnvs());

  it("always opens Today, with or without a resume: Get started on Today offers the rest", async () => {
    routes = { "GET /v1/me": ok(me) };
    await expect(Home()).rejects.toThrow("redirect /app/today");
  });

  it("opens the owner's session first when the cookie is one the API no longer knows, then decides here again", async () => {
    // A reinstall with a new database: the browser still holds the old cookie, so the proxy let the visit through
    routes = { "GET /v1/me": fail(401, "unauthenticated") };
    await expect(Home()).rejects.toThrow("redirect /local-session?next=%2F");
  });

  it("goes to Today when the API cannot answer: not knowing is no reason to repeat the setup", async () => {
    routes = { "GET /v1/me": fail(503, "dependency_unavailable") };
    await expect(Home()).rejects.toThrow("redirect /app/today");
  });
});
