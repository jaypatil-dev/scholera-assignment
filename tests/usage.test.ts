import { afterEach, describe, expect, it, vi } from "vitest";
import { costUsd, takeStats, trackedFetch } from "../src/usage";

afterEach(() => vi.unstubAllGlobals());

const fakeReply = (body: unknown) => async () => new Response(JSON.stringify(body), { status: 200 });

describe("trackedFetch", () => {
  it("records tokens from Google's usage numbers and counts thinking as output", async () => {
    vi.stubGlobal(
      "fetch",
      fakeReply({ usageMetadata: { promptTokenCount: 400, candidatesTokenCount: 50, thoughtsTokenCount: 150 } }),
    );
    takeStats();
    await trackedFetch("https://example.test");
    const stats = takeStats();
    expect(stats).toMatchObject({ calls: 1, inputTokens: 400, outputTokens: 200, thinkingTokens: 150 });
    expect(takeStats().calls).toBe(0); // reading the stats resets them
  });

  it("ignores replies without usage, like rate-limit errors", async () => {
    vi.stubGlobal("fetch", fakeReply({ error: { code: 429 } }));
    takeStats();
    await trackedFetch("https://example.test");
    expect(takeStats().calls).toBe(0);
  });
});

describe("costUsd", () => {
  it("prices a call at $0.30 per 1M input and $2.50 per 1M output tokens", () => {
    expect(costUsd({ inputTokens: 1_000_000, outputTokens: 1_000_000 })).toBeCloseTo(2.8);
  });
});