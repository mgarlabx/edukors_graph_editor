import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, merge } from "../src/store/prefs";

describe("the limit of an AI text", () => {
  const limitOf = (raw: Record<string, unknown>) => merge(raw).ai.maxTokens;

  it("the old default, saved along with something else, gives way to the new one", () => {
    expect(limitOf({})).toBe(4000);
    expect(limitOf({ ai: { ...DEFAULT_PREFS.ai, maxTokens: 1200 } })).toBe(4000);
  });

  it("a limit somebody chose stays, 1200 included once chosen", () => {
    expect(limitOf({ ai: { ...DEFAULT_PREFS.ai, maxTokens: 2500 } })).toBe(2500);
    expect(limitOf({ textLimit: 4000, ai: { ...DEFAULT_PREFS.ai, maxTokens: 1200 } })).toBe(1200);
  });
});
