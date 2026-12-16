// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BrainPage from "@/app/brain/page";
import BrainError from "@/app/brain/error";

const { createClient, getBrainData, redirect, state } = vi.hoisted(() => ({
  createClient: vi.fn(),
  getBrainData: vi.fn(),
  redirect: vi.fn((path: string): never => { throw new Error(`REDIRECT:${path}`); }),
  state: {
    user: { id: "signed-in-user" } as { id: string } | null,
    membership: { business_id: "membership-business" } as { business_id: string } | null,
    membershipError: null as { message: string } | null,
    filters: [] as Array<[string, unknown]>,
  },
}));

vi.mock("@/lib/supabase/server", () => ({ createClient }));
vi.mock("@/lib/brain-data", () => ({ getBrainData }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/components/brain/BusinessBrain", () => ({
  default: ({ data }: { data: { businessName: string } }) => <div>Brain loaded: {data.businessName}</div>,
}));

describe("Business Brain route reliability and membership context", () => {
  let root: Root | undefined;
  let container: HTMLDivElement | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    state.user = { id: "signed-in-user" };
    state.membership = { business_id: "membership-business" };
    state.membershipError = null;
    state.filters = [];
    getBrainData.mockResolvedValue({ businessName: "Workspace" });
    createClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: state.user }, error: null }) },
      from: (table: string) => {
        if (table !== "business_users") throw new Error("Unexpected table");
        return {
          select: () => ({
            eq: (_key: string, value: unknown) => {
              state.filters.push([_key, value]);
              return {
                limit: () => ({
                  maybeSingle: async () => ({ data: state.membership, error: state.membershipError }),
                }),
              };
            },
          }),
        };
      },
    });
  });

  afterEach(async () => {
    if (root) await act(async () => root?.unmount());
    root = undefined;
    container?.remove();
    container = undefined;
  });

  it("passes only the authenticated user's membership business to the data loader", async () => {
    const html = renderToStaticMarkup(await BrainPage());

    expect(html).toContain("Brain loaded: Workspace");
    expect(state.filters).toContainEqual(["user_id", "signed-in-user"]);
    expect(getBrainData).toHaveBeenCalledOnce();
    expect(getBrainData).toHaveBeenCalledWith("membership-business");
  });

  it("redirects unauthenticated users before membership or business data reads", async () => {
    state.user = null;

    await expect(BrainPage()).rejects.toThrow("REDIRECT:/login");

    expect(state.filters).toEqual([]);
    expect(getBrainData).not.toHaveBeenCalled();
  });

  it("sends authenticated users without membership to onboarding", async () => {
    state.membership = null;

    await expect(BrainPage()).rejects.toThrow("REDIRECT:/onboarding");

    expect(getBrainData).not.toHaveBeenCalled();
  });

  it("does not construct fallback business context when membership lookup fails", async () => {
    state.membershipError = { message: "sensitive membership provider detail" };

    await expect(BrainPage()).rejects.toThrow("BUSINESS_MEMBERSHIP_UNAVAILABLE");

    expect(getBrainData).not.toHaveBeenCalled();
  });

  it("shows a safe recoverable error and invokes Next's reset callback", async () => {
    const reset = vi.fn();
    const html = renderToStaticMarkup(<BrainError reset={reset} />);

    expect(html).toContain("Business intelligence is unavailable");
    expect(html).toContain("Try Again");
    expect(html).not.toContain("sensitive membership provider detail");
    expect(html).not.toContain("SQLSTATE");

    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => root?.render(<BrainError reset={reset} />));

    const retryButton = container.querySelector<HTMLButtonElement>("button");
    expect(retryButton?.textContent).toContain("Try Again");
    await act(async () => retryButton?.click());
    expect(reset).toHaveBeenCalledOnce();
  });
});
