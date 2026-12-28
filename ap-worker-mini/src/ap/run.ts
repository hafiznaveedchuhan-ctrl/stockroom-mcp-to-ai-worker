// One worker run for one company. The caller builds the identity (ADR-0002);
// nothing in this file takes a company from the model or from a request.
import { z } from "zod";
import { run } from "../business.ts";
import { check, inputs } from "../rules.ts";
import { forTenant, type TenantContext } from "../tenant.ts";
import { RUN_LIMITS, RunBudget, type StopReason } from "./budget.ts";
import { runLoop, type ToolDefinition } from "./loop.ts";
import { priceFor } from "./prices.ts";
import { START_MESSAGE, SYSTEM_PROMPT } from "./prompt.ts";

const invoice = inputs.get_invoice_match.invoice;
const tools = {
  list_open_invoices: {
    description:
      "List this company's open supplier invoices, oldest first, at most 50 per page. Totals are in paisa.",
    input: z.strictObject({ offset: z.int().min(0).max(100000).optional() }),
  },
  get_invoice_match: {
    description:
      "Compare one invoice with its purchase order and goods receipts. Returns clean, within_auto_settle_limit and the reasons for any mismatch, all computed by code.",
    input: z.strictObject({ invoice }),
  },
  settle_invoice: {
    description:
      "Settle one open invoice. Code checks the match and the limit again, and refuses if either fails.",
    input: z.strictObject({ invoice }),
  },
  hold_invoice: {
    description: "Hold one open invoice so a manager can decide.",
    input: z.strictObject({
      invoice,
      reason: z.string().trim().min(2).max(240),
    }),
  },
};
type WorkerTool = keyof typeof tools;
const definitions: ToolDefinition[] = Object.entries(tools).map(
  ([name, t]) => ({
    name,
    description: t.description,
    // "input" keeps optional fields optional in the schema the model sees.
    input_schema: z.toJSONSchema(t.input, { io: "input" }),
  }),
);

export type RunResult = { run_id: string; stop_reason: StopReason };
export type RunOptions = {
  apiKey: string;
  model: string;
  fetcher?: typeof fetch;
};

/** Returns null when the company has no invoice policy: it does not use the worker. */
export async function runCompany(
  who: TenantContext,
  o: RunOptions,
): Promise<RunResult | null> {
  check(who.role === "worker", "Only the worker can start a run.");
  const [state] = await forTenant(who, (q) =>
    q<{ policy: boolean; open: number }>(
      "select exists(select 1 from ap_policies) as policy,(select count(*)::int from supplier_invoices where status='open') as open",
    ),
  );
  if (!state?.policy) return null;

  const run_id = crypto.randomUUID();
  const started = new Date();
  const seen = new Set<string>();
  let budget: RunBudget | undefined;
  let stop_reason: StopReason = "failed";

  async function execute(name: string, input: unknown) {
    check(Object.hasOwn(tools, name), "Unknown tool.");
    const tool = name as WorkerTool;
    const parsed = tools[tool].input.safeParse(input);
    check(parsed.success, "Invalid input. Check the tool's schema.");
    // Settle and hold arrive with the action layer in Phase E (T-14).
    check(
      tool === "list_open_invoices" || tool === "get_invoice_match",
      "This action is not enabled yet. Go on to the next invoice.",
    );
    const args = parsed.data as { invoice?: string; offset?: number };
    const rows = await forTenant(who, (q) => run(q, who, tool, args));
    if (args.invoice) seen.add(args.invoice);
    return JSON.stringify(rows);
  }

  try {
    if (state.open === 0) stop_reason = "finished";
    else {
      budget = new RunBudget(priceFor(o.model), RUN_LIMITS);
      stop_reason = await runLoop({
        ...o,
        system: SYSTEM_PROMPT,
        start: START_MESSAGE,
        tools: definitions,
        execute,
        budget,
      });
    }
  } catch (error) {
    console.error(
      "AP run failed: " +
        (error instanceof Error ? error.message : "unknown error"),
    );
  } finally {
    // The table is append-only, so the record is written once, at the end.
    await forTenant(who, (q) =>
      q(
        "insert into worker_runs(run_id,started_at,ended_at,stop_reason,turns,input_tokens,output_tokens,cost_micro_usd,invoices_seen,invoices_settled,invoices_held) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
        [
          run_id,
          started,
          new Date(),
          stop_reason,
          budget?.turns ?? 0,
          budget?.inputTokens ?? 0,
          budget?.outputTokens ?? 0,
          budget?.costMicroUsd ?? 0,
          seen.size,
          0,
          0,
        ],
      ),
    );
  }
  return { run_id, stop_reason };
}
