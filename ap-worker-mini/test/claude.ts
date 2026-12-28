// A scripted Claude API for tests: no network and no cost. Every reply reports
// 1,000 input and 100 output tokens unless it says otherwise.
type Usage = { input_tokens: number; output_tokens: number };
type Reply = { stop_reason: string; content: unknown[]; usage: Usage };
type ToolResult = { tool_use_id: string; content: string; is_error?: boolean };
type Request = {
  headers: Headers;
  body: {
    model: string;
    tools: { name: string }[];
    messages: { role: string; content: unknown }[];
  };
};
const usage = { input_tokens: 1000, output_tokens: 100 };

export const say = (text: string, stop_reason = "end_turn"): Reply => ({
  stop_reason,
  content: [{ type: "text", text }],
  usage,
});
export const use = (...calls: [name: string, input: unknown][]): Reply => ({
  stop_reason: "tool_use",
  content: calls.map(([name, input]) => ({
    type: "tool_use",
    id: "toolu_" + crypto.randomUUID(),
    name,
    input,
  })),
  usage,
});

/** Answers with each scripted reply in turn. A number is an HTTP error status. */
export function fakeClaude(script: (Reply | number)[]) {
  const requests: Request[] = [];
  const fetcher = (async (_url: unknown, init: RequestInit) => {
    const next = script[requests.length];
    requests.push({
      headers: new Headers(init.headers),
      body: JSON.parse(String(init.body)),
    });
    if (next === undefined) throw Error("Unexpected model call");
    return typeof next === "number"
      ? Response.json({ type: "error" }, { status: next })
      : Response.json(next);
  }) as unknown as typeof fetch;
  return {
    fetcher,
    requests,
    /** The tool results sent in request number `index`, counted from 0. */
    results: (index: number) =>
      requests[index]!.body.messages.at(-1)!.content as ToolResult[],
  };
}
