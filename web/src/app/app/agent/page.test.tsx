import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApi } from "@/lib/api/client";
import { fail, fakeFetch, ok, renderWithApi } from "@/test/render";
import AgentRoute, { metadata } from "./page";

const me = { id: "5c9d1e3f-4a6b-4c8d-8e2f-a3b4c5d6e780", email: "reader@example.test", timezone: "UTC", created_at: "2026-11-22T00:00:00Z" };
let meAnswer: Response;

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
  usePathname: () => "/app/agent",
}));
vi.mock("@/lib/api/server", () => ({
  serverApi: async () => createApi({ baseUrl: "http://localhost", fetch: fakeFetch({ "GET /v1/me": meAnswer }).fetch }),
}));

beforeEach(() => {
  meAnswer = ok(me);
});

describe("the Agent page", () => {
  it("is titled Agent", () => {
    expect(metadata.title).toBe("Agent");
  });

  it("sends nobody who is signed out to sign in, and back here", async () => {
    meAnswer = fail(401, "unauthenticated");
    await expect(AgentRoute()).rejects.toThrow("redirect:/sign-in?next=%2Fapp%2Fagent");
  });

  it("shows the agent, with its empty state, to a signed-in candidate", async () => {
    const page = await AgentRoute();
    renderWithApi(page, { "GET /v1/chat/sessions": ok([]) });
    expect(await screen.findByRole("heading", { level: 2, name: "Ask about your search" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Your agent, with sources." })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^(Which of my matches|What is missing)/ })).toHaveLength(2);
  });

  it("still shows the page when the API cannot answer", async () => {
    meAnswer = fail(503, "dependency_unavailable");
    renderWithApi(await AgentRoute(), { "GET /v1/chat/sessions": fail(503, "dependency_unavailable") });
    expect(await screen.findByRole("heading", { level: 2, name: "Ask about your search" })).toBeInTheDocument();
  });
});
