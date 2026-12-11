// Measures what each model call costs and how long it takes, without touching any grader.
// The Google provider is given `trackedFetch`, which times each request and reads the
// token counts Google reports back. Failed calls (like rate limits) report no tokens, so
// they are not counted. That keeps the latency numbers to real, successful calls.

export type CallStats = {
  ms: number; // time for the API call itself
  inputTokens: number;
  outputTokens: number; // answer tokens plus thinking tokens, because Google bills both as output
  thinkingTokens: number; // the thinking part of outputTokens, shown on its own
};

// Gemini 3.5 Flash-Lite list price, USD per 1M tokens.If used Pro model add the proce of the pro model used.
export const PRICE_PER_M = { input: 0.3, output: 2.5 };

export function costUsd(s: Pick<CallStats, "inputTokens" | "outputTokens">): number {
  return (s.inputTokens * PRICE_PER_M.input + s.outputTokens * PRICE_PER_M.output) / 1_000_000;
}

let pending: CallStats[] = [];

// Returns the totals for the calls made since the last time this was called, then resets.
// One grade can use more than one call if the model's first reply was invalid, so we add them up.
export function takeStats(): CallStats & { calls: number } {
  const total = { ms: 0, inputTokens: 0, outputTokens: 0, thinkingTokens: 0, calls: pending.length };
  for (const c of pending) {
    total.ms += c.ms;
    total.inputTokens += c.inputTokens;
    total.outputTokens += c.outputTokens;
    total.thinkingTokens += c.thinkingTokens;
  }
  pending = [];
  return total;
}

export const trackedFetch: typeof fetch = async (input, init) => {
  const start = performance.now();
  const response = await fetch(input, init);
  const ms = performance.now() - start;
  try {
    const usage = (await response.clone().json()).usageMetadata;
    if (usage) {
      const thinkingTokens = usage.thoughtsTokenCount ?? 0;
      pending.push({
        ms,
        inputTokens: usage.promptTokenCount ?? 0,
        outputTokens: (usage.candidatesTokenCount ?? 0) + thinkingTokens,
        thinkingTokens,
      });
    }
  } catch {
    // Not a JSON reply with usage (for example an error page). Nothing to record.
  }
  return response;
};