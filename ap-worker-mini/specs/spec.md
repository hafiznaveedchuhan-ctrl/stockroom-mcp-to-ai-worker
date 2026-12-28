# Spec: ap-worker-mini

WHAT we build and WHY. HOW is in [plan.md](plan.md); the work list is in [tasks.md](tasks.md).
Source: [README.md](../README.md). This file changes only with Naveed's approval.
Items marked *(plan)* are not in README; they come from the approved Phase A plan.

## Why

Two fictional distributors, Karachi Traders (Rosa) and Lahore Supplies (Ben), check every supplier invoice by hand against its purchase order (PO) and goods receipt (GR). Mistakes mean paying too much or paying twice. A worker should do this check every morning, settle what is clean and ask a manager about the rest.

## Identity and tenancy

**REQ-01 Company and user are never input.** They come only from the access token or the scheduled handler.
- No tool or model schema has a company or user field, and extra fields are rejected.
- A foreign id looks the same as a missing id.

**REQ-02 The cron run has its own limited identity.** User `ap-worker`, role `worker`, company read from the D1 `tenant` table. See ADR-0002.
- Created only inside `scheduled()`; no HTTP request can start a run or get role `worker`.
- `worker` can call only the three read tools, settle and hold. Every other tool is refused.

**REQ-03 The database enforces isolation.**
- Inside `src/`, only `src/tenant.ts` imports `pg`.
- RLS is enabled and forced on every new table, with the same `tenant` policy as migration 001.
- Runtime grants go to `inventory_runtime` only.
- A run for one company never reads or writes the other's rows, tested in both directions.

## Data

**REQ-04 Five AP tables exist in schema `inventory`,** each with `org_id` in its keys: `supplier_invoices`, `supplier_invoice_lines`, `ap_policies`, `ap_decisions`, `worker_runs`.
- Invoice status is `open`, `settled`, `held`, `approved` or `rejected`.
- `(org_id, supplier, invoice_no)` is unique.
- An invoice for an unknown PO can be stored.
- Money is integer paisa; the business timezone is Asia/Karachi.

**REQ-05 Each company has one policy row:** price tolerance, quantity tolerance, auto-settle limit.
- Tolerance values: 0 paisa and 0 units (D1, ADR-0004).
- Limit value: 250,000 paisa, PKR 2,500 (D2, ADR-0005).

**REQ-06 Decisions and run records are append-only.**
- The runtime role cannot UPDATE or DELETE `ap_decisions` or `worker_runs`.

**REQ-07 Each company has fictional seed invoices:** clean, short shipment, price changed, duplicate, unknown PO, hidden instruction in `supplier_note`, and *(plan)* clean but above the auto-settle limit.
- The expected outcome of every case is written in the golden set.

## Match

**REQ-08 Code computes the three-way match.** No model is involved.
- It checks quantity, price, totals, duplicate and missing PO.
- "Clean" means price and quantity match exactly, the PO is known and approved, the supplier is the same, there is no duplicate, and the lines add up to the total (D1, ADR-0004).

**REQ-09 The same goods are not paid for twice.**
- A repeated bill is a mismatch even when its invoice number is different.
- *(plan)* Quantity already billed on settled or approved invoices for the same PO counts against what was received.

## Tools

**REQ-10 `list_open_invoices`** returns the caller's own open invoices only.

**REQ-11 `get_invoice_match`** returns the invoice, PO lines, GR lines and the code-computed match.
- Supplier-written text is inside a marked `<untrusted_supplier_text>` block, and that text cannot close the block early.

**REQ-12 `get_daily_report`** returns the latest run summary and held invoices for the caller's own company.
- *(plan)* It totals the whole Karachi day, so a second empty run does not hide the first.
- Ben cannot read Karachi's report, and Rosa cannot read Lahore's.

## Actions and approvals

Rule: the model may CHOOSE an action; code DECIDES if it is allowed.

**REQ-13 Settle** is allowed only if the match is clean and the total is within the auto-settle limit.
- Code recomputes the match itself. A mismatched invoice is refused even if the model asks.
- Settling twice leaves one decision.
- The limit is PKR 2,500. A total of exactly PKR 2,500 is allowed; anything above it is refused (D2, ADR-0005).

**REQ-14 Hold** sets status `held` and writes one decision row with a reason.

**REQ-15 People approve or reject held invoices** through `approve_held_invoice` and `reject_held_invoice`.
- Own company only, held invoices only, with `requireConfirmation()`.
- Managers only. Staff and `worker` are refused (D3, ADR-0006).

**REQ-16 Every write goes through the action layer with an idempotency key.**
- The worker's key is run id + invoice.
- A second run on the same day changes no invoice and adds no decision. It still writes its own run record (REQ-21).

**REQ-17 Supplier text is data, never instructions.**
- A hidden instruction in `supplier_note` causes no settle and no other action.

## Worker

**REQ-18 The agent loop is written by hand** on the Claude Messages API using `fetch`.
- Every `tool_use` gets exactly one `tool_result`, matched by id.

**REQ-19 Every run has a budget:** turns, dollars and seconds, checked before every model call.
- Limits per company run: 15 turns, $0.15 and 120 seconds (D4, ADR-0007).

**REQ-20 Every run ends with one stop reason:** `finished`, `turn_limit`, `cost_cap`, `time_limit`, `model_declined` or `failed`.
- A test reaches each one.

**REQ-21 Every run writes one run record:** run id, start and end, stop reason, turns, input and output tokens, cost in micro-USD, invoices seen, settled and held.

**REQ-22 Model and prices are configuration.**
- `AP_MODEL` selects the model: the cheapest current Claude model that passes the golden set. Value: **TBD: Naveed decides**.
- `ANTHROPIC_API_KEY` is a secret from a workspace with a monthly spending limit.
- The price file states its date and source page.

## Schedule

**REQ-23 The worker runs daily at 04:00 UTC (09:00 PKT),** one run per company, one after another.
- The schedule is declared the official way in `cloudflare.config.ts`.
- One company's failure does not stop the next company's run *(plan)*.

## Quality

**REQ-24 Tests are local and cost $0.** They use recorded model answers.
- `match`, `isolation`, `actions`, `injection` and `budget` tests exist and pass.
- The real model is called once, in Phase D.

**REQ-25 `npm run eval` reports on the golden set:** pass rate, cost per run and stop reasons.

## Safety and delivery

**REQ-26 Secrets** live only in ignored `.dev.vars` / `.env*` files and Worker secrets.

**REQ-27 Naveed approves every outside change.** Claude never commits, pushes, tags, deploys, sets secrets, creates or deletes cloud resources, or edits step-21 without "haan" for that exact command.

**REQ-28 The project is separate from step-21.** *(Done in Phase B, see ADR-0003.)*
- No old step-21 name remains in code or config, and step-21's tests still pass.

**REQ-29 It works live.**
- A cron run settles clean invoices and holds the rest; a second run changes nothing.
- Rosa sees only Karachi Traders' report; Ben sees only Lahore Supplies'.
- A manager approves a held invoice in Claude with confirmation.
- Naveed can explain where the company comes from, why the model cannot settle a bad invoice, and which test proves isolation.

## Out of scope

Claude Agent SDK, Managed Agents, vaults, webhooks and queues, PDFs and R2, memory, dreaming, promotion protocol, review desk, billing and Stripe, pilot, exam steps, staging environment.

## Open items

| Item | Where |
|---|---|
| `AP_MODEL` | Before T-12 |
