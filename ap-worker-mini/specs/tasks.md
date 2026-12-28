# Tasks: ap-worker-mini

Requirements: [spec.md](spec.md). Design: [plan.md](plan.md).
Status: `[ ]` not started, `[~]` in progress, `[x]` done and proven. STOP after each phase.

Already met in Phase B: REQ-28.
Apply to every task: REQ-26 (secrets) and REQ-27 (Naveed approves outside changes).

## Phase C: data, match, read tools

Done on 2026-12-28.

| ID | Task | REQ | Files | Proof | Status |
|---|---|---|---|---|---|
| T-01 | Create the five AP tables with forced RLS and explicit grants | 03, 04, 05, 06 | `db/migrations/002_ap.sql`, `scripts/security.ts` | `isolation.test.ts`: RLS is forced on all five tables; UPDATE and DELETE on decisions and runs are refused | [x] |
| T-02 | Load migration 002 in the test database and the owner script | 04, 24 | `test/postgres.ts`, `scripts/database.ts` | Existing 14 tests still pass with 002 loaded | [x] |
| T-03 | Seed policy rows and seven invoice cases per company | 05, 07 | `db/seed_ap.sql`, `scripts/database.ts`, `test/postgres.ts` | `match.test.ts`: every case exists for both companies | [x] |
| T-04 | Write the pure three-way match | 08, 09 | `src/ap/match.ts`, `test/match.test.ts` | `match.test.ts`: every seed case gives the expected result, including tolerance edges and cumulative quantity | [x] |
| T-05 | Add `list_open_invoices` and `get_invoice_match`, with the untrusted-text wrapper | 01, 10, 11, 17 | `src/ap/read.ts`, `src/ap/prompt.ts`, `src/rules.ts`, `src/server.ts`, `test/inventory.test.ts` | `inventory.test.ts`: tool list is correct; `isolation.test.ts`: note text cannot close the wrapper | [x] |
| T-06 | Prove read isolation in both directions | 01, 03 | `test/isolation.test.ts` | `isolation.test.ts`: foreign ids look missing for Rosa and for Ben | [x] |

## Phase D: loop, budget, run record

ADR-0007 is decided: 15 turns, $0.15, 120 seconds. Naveed chose `AP_MODEL` = `claude-haiku-5-5`. **T-12 is blocked until** the API key is in `.dev.vars` and Naveed approves how the run is started locally.

| ID | Task | REQ | Files | Proof | Status |
|---|---|---|---|---|---|
| T-07 | Add model prices with date, source and both Haiku tiers | 22 | `src/ap/prices.ts`, `test/budget.test.ts` | `budget.test.ts`: cost is right below and above 100k tokens | [x] |
| T-08 | Add the run budget, checked before every model call | 19 | `src/ap/budget.ts`, `test/budget.test.ts` | `budget.test.ts`: no call is made once a limit would be passed | [x] |
| T-09 | Write the system prompt | 17, 18 | `src/ap/prompt.ts` | `injection.test.ts` in T-17; read through by Naveed | [x] |
| T-10 | Write the agent loop | 18, 20 | `src/ap/loop.ts`, `test/budget.test.ts` | `budget.test.ts`: every stop reason is reached; each `tool_use` gets one matching `tool_result` | [x] |
| T-11 | Add role `worker`, its allow-list, and one run per company with a run record | 02, 21 | `src/tenant.ts`, `src/ap/run.ts`, `src/rules.ts`, `src/business.ts`, `src/server.ts`, `test/claude.ts`, `test/isolation.test.ts` | `isolation.test.ts`: `worker` is refused every other tool; one row is written even when a run fails | [x] |
| T-12 | Run once locally for one company with the real model | 22, 24 | none | Manual: one `worker_runs` row with real tokens and cost | [ ] |
| T-13 | Record that answer and replay it in tests | 24 | `test/fixtures/ap-run.json`, `test/budget.test.ts` | `budget.test.ts`: replay passes with no network call | [ ] |

## Phase E: actions, approvals, injection

ADR-0006 is decided: managers only.

| ID | Task | REQ | Files | Proof | Status |
|---|---|---|---|---|---|
| T-14 | Add settle and hold to the action layer | 13, 14, 16 | `src/ap/actions.ts`, `src/ap/run.ts`, `test/actions.test.ts` | `actions.test.ts`: settling twice gives one decision; mismatched or over-limit settle is refused | [ ] |
| T-15 | Add `approve_held_invoice` and `reject_held_invoice` with confirmation | 15, 16 | `src/ap/actions.ts`, `src/rules.ts`, `src/server.ts`, `test/actions.test.ts`, `test/inventory.test.ts` | `actions.test.ts`: only the role chosen in ADR-0006 can approve, only after confirming, only when held | [ ] |
| T-16 | Prove a second run changes nothing | 16, 21 | `test/actions.test.ts` | `actions.test.ts`: same invoices and decisions after run two, plus one new run record | [ ] |
| T-17 | Prove hidden instructions are ignored | 17 | `test/injection.test.ts` | `injection.test.ts`: no settle, even when the recorded model obeys the note | [ ] |
| T-18 | Prove write isolation in both directions | 01, 03, 15 | `test/isolation.test.ts` | `isolation.test.ts`: a run never writes the other company's rows; Ben cannot approve a Karachi invoice, nor Rosa a Lahore one | [ ] |

## Phase F: cron, report, golden set

| ID | Task | REQ | Files | Proof | Status |
|---|---|---|---|---|---|
| T-19 | Declare the cron, `AP_MODEL` and the API key secret | 22, 23, 26 | `cloudflare.config.ts`, `.dev.vars.example` | `npm run typecheck`; the schedule shows in Local Explorer | [ ] |
| T-20 | Add `scheduled()`: companies from D1, one after another | 02, 23 | `src/index.ts`, `test/isolation.test.ts` | `isolation.test.ts`: both companies run separately; no-policy companies are skipped; one failure does not stop the next | [ ] |
| T-21 | Block any other import of the run entry | 02 | `scripts/check-architecture.ts` | `npm run check:architecture` fails when a second import is added, then passes once it is removed | [ ] |
| T-22 | Add `get_daily_report` | 01, 12 | `src/ap/read.ts`, `src/rules.ts`, `src/server.ts`, `test/isolation.test.ts`, `test/inventory.test.ts` | `isolation.test.ts`: each company sees only its own report, totalled for the Karachi day | [ ] |
| T-23 | Add the golden set and `npm run eval` | 07, 25 | `evals/ap-golden.json`, `scripts/eval.ts`, `package.json` | `npm run eval` prints pass rate, cost and stop reasons | [ ] |
| T-24 | Trigger the cron twice locally | 16, 23 | none | Manual: the second run changes no invoice or decision | [ ] |

## Phase G: go live

Naveed runs every cloud command.

| ID | Task | REQ | Files | Proof | Status |
|---|---|---|---|---|---|
| T-25 | Run every local check | 24, 25 | none | Tests, typecheck, architecture, security and eval all pass | [ ] |
| T-26 | Recheck and hand over the exact commands | 27 | `specs/plan.md` | Each command checked against `--help` or `--dry-run` | [ ] |
| T-27 | Naveed creates Neon, D1 and Hyperdrive, and loads the tables | 27, 28 | none | Manual: IDs belong to `ap-worker-mini`, not step-21 | [ ] |
| T-28 | Naveed sets the secrets and deploys | 26, 27 | none | Manual: the Worker and its cron show in Cloudflare | [ ] |
| T-29 | Accept it live as Rosa and Ben | 02, 12, 15, 29 | none | Manual: every REQ-29 item is seen; the local cron test path on the live URL starts no run | [ ] |
