// The agent loop, written by hand on the Claude Messages API.
// https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
// https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
import { Problem } from "../rules.ts";
import type { RunBudget, StopReason } from "./budget.ts";

export type ToolDefinition = {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
};
type Block = { type: string; id?: string; name?: string; input?: unknown };
type Reply = {
  stop_reason: string;
  content: Block[];
  usage: { input_tokens: number; output_tokens: number };
};
type Message = { role: "user" | "assistant"; content: unknown };
export type LoopOptions = {
  apiKey: string;
  model: string;
  system: string;
  start: string;
  tools: ToolDefinition[];
  /** Runs one tool. Throw a Problem to tell the model why it was refused. */
  execute: (name: string, input: unknown) => Promise<string>;
  budget: RunBudget;
  /** Tests pass a fake, so they never use the network. */
  fetcher?: typeof fetch;
};

const MAX_OUTPUT_TOKENS = 4096;
// Room for tokens the API adds itself, such as its tool-use system prompt.
const OVERHEAD_TOKENS = 1000;
// A token covers at least one byte, so a byte count is never too low.
const bytes = (value: unknown) =>
  new TextEncoder().encode(JSON.stringify(value)).length;

async function send(
  o: LoopOptions,
  body: Record<string, unknown>,
  signal: AbortSignal,
): Promise<Reply> {
  const response = await (o.fetcher ?? fetch)(
    "https://api.anthropic.com/v1/messages",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": o.apiKey,
        "anthropic-version": "2026-10-21",
      },
      body: JSON.stringify(body),
      signal,
    },
  );
  if (!response.ok) throw Error("Claude API returned " + response.status);
  return response.json();
}

export async function runLoop(o: LoopOptions): Promise<StopReason> {
  const messages: Message[] = [{ role: "user", content: o.start }];
  const request = {
    model: o.model,
    max_tokens: MAX_OUTPUT_TOKENS,
    output_config: { effort: "medium" },
    system: o.system,
    tools: o.tools,
  };
  let maxInput = bytes({ ...request, messages }) + OVERHEAD_TOKENS;
  for (;;) {
    const blocked = o.budget.blocks(maxInput, MAX_OUTPUT_TOKENS);
    if (blocked) return blocked;

    const signal = AbortSignal.timeout(
      Math.max(1, Math.ceil(o.budget.remainingMs())),
    );
    let reply: Reply;
    try {
      reply = await send(o, { ...request, messages }, signal);
      o.budget.record(reply.usage.input_tokens, reply.usage.output_tokens);
    } catch (error) {
      // A request cut off here may still be billed, but reports no usage.
      if (signal.aborted) return "time_limit";
      console.error(
        "AP model call failed: " +
          (error instanceof Error ? error.message : "unknown error"),
      );
      return "failed";
    }

    if (reply.stop_reason === "end_turn") return "finished";
    if (reply.stop_reason === "refusal") return "model_declined";
    const calls = reply.content.filter((b) => b.type === "tool_use");
    // max_tokens and any other stop can leave a tool call incomplete.
    if (reply.stop_reason !== "tool_use" || !calls.length) {
      console.error("AP model stopped with " + reply.stop_reason);
      return "failed";
    }

    // One result per call, matched by id, all in one user message. In order,
    // because later calls may act on what earlier ones changed.
    const results: unknown[] = [];
    for (const call of calls) {
      const result = { type: "tool_result", tool_use_id: call.id };
      try {
        const content = await o.execute(call.name ?? "", call.input);
        results.push({ ...result, content });
      } catch (error) {
        const content =
          error instanceof Problem
            ? error.message
            : "The tool failed. Go on to the next invoice.";
        if (!(error instanceof Problem))
          console.error("AP tool failed: " + call.name);
        results.push({ ...result, content, is_error: true });
      }
    }
    // The reply goes back unchanged, including any thinking blocks.
    messages.push(
      { role: "assistant", content: reply.content },
      { role: "user", content: results },
    );
    maxInput =
      reply.usage.input_tokens +
      reply.usage.output_tokens +
      bytes(results) +
      OVERHEAD_TOKENS;
  }
}
