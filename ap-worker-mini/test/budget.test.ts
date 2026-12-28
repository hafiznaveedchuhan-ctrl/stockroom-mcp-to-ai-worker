import { describe, expect, it } from "vitest";
import { RUN_LIMITS, RunBudget, type Limits } from "../src/ap/budget";
import { runLoop } from "../src/ap/loop";
import { cost, priceFor } from "../src/ap/prices";
import { Problem } from "../src/rules";
import { fakeClaude, say, use } from "./claude";

const haiku = priceFor("claude-haiku-5-5");

describe("prices", () => {
  it("uses the higher Haiku rates only above 100,000 prompt tokens", () => {
    expect(cost(haiku, 100000, 1000)).toBe(10500);
    expect(cost(haiku, 100001, 1000)).toBe(52501);
    expect(cost(haiku, 3, 0)).toBe(1);
    expect(cost(priceFor("claude-sonnet-5-6"), 200000, 1000)).toBe(410000);
  });
  it("refuses a model without a price", () => {
    expect(() => priceFor("unknown")).toThrow(/No price/);
  });
});

describe("run budget", () => {
  it("has the limits from ADR-0007", () => {
    expect(RUN_LIMITS).toEqual({ turns: 15, micro_usd: 150000, seconds: 120 });
  });
  it("stops at each limit, counting what the next call could cost", () => {
    let now = 0;
    const limits = { turns: 2, micro_usd: 1000, seconds: 10 };
    const budget = new RunBudget(haiku, limits, () => now);
    expect(budget.blocks(5000, 1000)).toBeNull();
    expect(budget.blocks(5001, 1000)).toBe("cost_cap");
    budget.record(5000, 0);
    expect(budget.blocks(5000, 0)).toBeNull();
    expect(budget.blocks(5000, 1)).toBe("cost_cap");
    now = 9999;
    expect(budget.blocks(0, 0)).toBeNull();
    now = 10000;
    expect(budget.blocks(0, 0)).toBe("time_limit");
    now = 0;
    budget.record(0, 0);
    expect(budget.blocks(0, 0)).toBe("turn_limit");
  });
});

describe("agent loop", () => {
  function loop(
    script: Parameters<typeof fakeClaude>[0],
    limits: Partial<Limits> = {},
    fetcher?: typeof fetch,
  ) {
    const claude = fakeClaude(script);
    const budget = new RunBudget(haiku, { ...RUN_LIMITS, ...limits });
    const stopped = runLoop({
      apiKey: "test-key",
      model: "claude-haiku-5-5",
      system: "Test",
      start: "Go",
      tools: [{ name: "echo", description: "", input_schema: {} }],
      execute: async (name, input) => {
        if (name === "refuse") throw new Problem("Not allowed.");
        if (name === "crash") throw Error("internal detail");
        return JSON.stringify(input);
      },
      budget,
      fetcher: fetcher ?? claude.fetcher,
    });
    return { claude, budget, stopped };
  }
  const forever = Array.from({ length: 20 }, () => use(["echo", {}]));

  it("answers every tool call once, by id, in one message", async () => {
    const calls = use(["echo", { n: 1 }], ["refuse", {}], ["crash", {}]);
    const { claude, budget, stopped } = loop([calls, say("Done")]);
    expect(await stopped).toBe("finished");
    const [first, second] = claude.requests;
    expect(first?.headers.get("x-api-key")).toBe("test-key");
    expect(first?.headers.get("anthropic-version")).toBe("2026-10-21");
    expect(second?.body.messages).toHaveLength(3);
    expect(second?.body.messages[1]).toEqual({
      role: "assistant",
      content: calls.content,
    });
    const ids = (calls.content as { id: string }[]).map((c) => c.id);
    expect(claude.results(1)).toEqual([
      { type: "tool_result", tool_use_id: ids[0], content: '{"n":1}' },
      {
        type: "tool_result",
        tool_use_id: ids[1],
        content: "Not allowed.",
        is_error: true,
      },
      {
        type: "tool_result",
        tool_use_id: ids[2],
        content: "The tool failed. Go on to the next invoice.",
        is_error: true,
      },
    ]);
    expect(budget).toMatchObject({
      turns: 2,
      inputTokens: 2000,
      outputTokens: 200,
      costMicroUsd: 300,
    });
  });
  it("stops with turn_limit", async () => {
    const { claude, stopped } = loop(forever, { turns: 3 });
    expect(await stopped).toBe("turn_limit");
    expect(claude.requests).toHaveLength(3);
  });
  it("stops with cost_cap before the call that could pass it", async () => {
    const none = loop(forever, { micro_usd: 2000 });
    expect(await none.stopped).toBe("cost_cap");
    expect(none.claude.requests).toHaveLength(0);

    const some = loop(forever, { micro_usd: 2600 });
    expect(await some.stopped).toBe("cost_cap");
    expect(some.claude.requests.length).toBeGreaterThan(0);
    expect(some.budget.costMicroUsd).toBeLessThanOrEqual(2600);
  });
  it("stops with time_limit while a call is still running", async () => {
    const slow = ((_url: unknown, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal!.addEventListener("abort", () =>
          reject(init.signal!.reason),
        );
      })) as unknown as typeof fetch;
    const { stopped } = loop([], { seconds: 0.05 }, slow);
    expect(await stopped).toBe("time_limit");
  });
  it("stops with model_declined", async () => {
    expect(await loop([say("", "refusal")]).stopped).toBe("model_declined");
  });
  it("stops with failed, and runs no tool from a cut-off reply", async () => {
    expect(await loop([529]).stopped).toBe("failed");
    const cut = loop([{ ...use(["echo", {}]), stop_reason: "max_tokens" }]);
    expect(await cut.stopped).toBe("failed");
    expect(cut.claude.requests).toHaveLength(1);
    expect(await loop([say("", "something_new")]).stopped).toBe("failed");
  });
});
