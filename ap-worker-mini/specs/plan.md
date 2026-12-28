# Plan: ap-worker-mini

HOW we build what [spec.md](spec.md) asks for. Based on the approved Phase A plan, updated with Phase B results.
Decisions and their options are in [docs/adr](../docs/adr/).

## Status

| Phase | State |
|---|---|
| A Plan | Done |
| B Copy and rename | Done |
| Spec-driven docs | Done, see [progress.md](../progress.md) |
| C Data, match, read tools | Done |
| D Loop, budget, run record | In progress, see [tasks.md](tasks.md) |
| E to G | Not started |

### Phase B results
- Node upgraded from v24.17.0 to v24.22.3 (ADR-0001).
- `npm install`: 327 packages. `npm test`: 14/14 passed. `npm run typecheck` and `npm run check:architecture`: passed.
- Old step-21 names remain only in documentation, where they describe the source.
- npm reported 3 high severity vulnerabilities. Not investigated; Naveed said not to run `npm audit fix`.
- npm blocked install scripts for 6 package entries (`workerd`, `esbuild`, `core-js-pure`). Tests still passed.
- Not run: `check:security`, `test:db`, `test:widgets`.
- After Phase B, the resource ID variables became `AP_MINI_D1_ID` and `AP_MINI_HD_ID`.

## Starting point

Reused from step-21 (read-only source; copy rules in ADR-0003):

| Need | Reuse |
|---|---|
| Every inventory query | `forTenant()` in `src/tenant.ts` |
| Human identity | `resolveTenant()` in `src/tenant.ts`, `requireIdentity()` in `src/identity.ts` |
| Manager confirmation | `requireConfirmation()` in `src/confirm.ts` |
| Tracing | `withSpan()` in `src/tracing.ts` |
| Lock and idempotency pattern | `run()` in `src/business.ts` |
| Test sign-in and companies | `test/oauth.ts`; local Postgres in `test/postgres.ts` |

Good to know:
- D1 stores `member`, `admin` and `owner`; code maps them to `staff` and `manager`.
- Migration 001 calls its columns `po`, `units` and `price_paisa`. The AP tables use README's `po_id`, `qty` and `unit_price_paisa`, so queries join them explicitly.
- `scripts/database.ts` also imports `pg`. It is an owner-only script, not Worker code.

## New files

| File | Purpose |
|---|---|
| `db/migrations/002_ap.sql` | Five AP tables, RLS, grants |
| `db/seed_ap.sql` | Fictional invoices per company |
| `src/ap/match.ts` | Pure three-way match |
| `src/ap/read.ts` | Queries shared by MCP tools and the worker |
| `src/ap/actions.ts` | The only code that settles, holds, approves or rejects |
| `src/ap/prices.ts` | Model prices with date and source |
| `src/ap/budget.ts` | Turn, dollar and time limits |
| `src/ap/prompt.ts` | System prompt and untrusted-text wrapper |
| `src/ap/loop.ts` | Hand-written Messages API loop |
| `src/ap/run.ts` | One run for one company |
| `test/{match,isolation,actions,injection,budget}.test.ts` | Tests named in README |
| `test/fixtures/ap-run.json` | Recorded model answer |
| `evals/ap-golden.json`, `scripts/eval.ts` | Golden set and `npm run eval` |

Existing files that change: `cloudflare.config.ts`, `package.json`, `src/index.ts`, `src/tenant.ts`, `src/rules.ts`, `src/server.ts`, `scripts/database.ts`, `scripts/check-architecture.ts`, `scripts/security.ts`, `test/postgres.ts`, `test/inventory.test.ts`.

MCP tools go from 23 to 28: three reads and two human approval tools. `settle_invoice` and `hold_invoice` are not exposed over MCP.

## Data design

| Table | Key | Runtime grants |
|---|---|---|
| `supplier_invoices` | PK `(org_id, id)`, unique `(org_id, supplier, invoice_no)` | SELECT, UPDATE of `status` only |
| `supplier_invoice_lines` | `(org_id, invoice_id, line_no)` | SELECT |
| `ap_policies` | `org_id` | SELECT |
| `ap_decisions` | `(org_id, id)`, unique `(org_id, idempotency_key)` and `(org_id, invoice_id, decision)` | SELECT, INSERT |
| `worker_runs` | `(org_id, run_id)` | SELECT, INSERT |

- The RLS loop covers only these five tables. Repeating 001's schema-wide loop would fail on existing policies.
- Grants are explicit: 001's `GRANT SELECT ON ALL TABLES` covered only the tables that existed then.
- `po_id` has no foreign key, so an unknown PO can be stored.
- The seeded duplicate has a different invoice number, because the unique rule already blocks an exact repeat.
- Both seed companies get the `ap_policies` values from ADR-0004 and ADR-0005.

## Worker flow

1. Cloudflare calls `scheduled()`. It reads companies from D1 and builds the worker identity (ADR-0002).
2. Companies with no `ap_policies` row are skipped. A company with no open invoices gets a run record but no model call.
3. `run.ts` starts the loop. Before each call, `budget.ts` checks turns, time, and money spent **plus the most the next call could cost**.
4. The model picks a tool. The worker allow-list and `actions.ts` decide whether it is allowed.
5. Settle locks the invoice row, requires status `open`, recomputes the match, then writes the status and decision in one transaction.
6. `run.ts` inserts the run record in a `finally` block. The table is append-only, so a hard kill by the platform would leave no record.
7. Invoices not reached stay `open` for the next run.

Mapping from the API's [stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons): `end_turn` is `finished`, `refusal` is `model_declined`, `tool_use` continues the loop, and anything unexpected, including `max_tokens`, is `failed`.

## Cron Trigger

In `cloudflare.config.ts` ([config docs](https://developers.cloudflare.com/cf/projects/cloudflare-config/#declare-triggers), [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)):

```ts
import { bindings, defineConfig, exports, triggers } from "cf/config";
// inside worker:
triggers: [triggers.scheduled({ schedule: "0 4 * * *" })]
```

Handler: `async scheduled(controller, env, ctx)` ([docs](https://developers.cloudflare.com/workers/runtime-apis/handlers/scheduled/)).

`cf dev` does not fire crons by itself. To test locally, open `http://localhost:8787/cdn-cgi/local/explorer` and choose **Cron Triggers**, or run:

```sh
curl "http://localhost:8787/cdn-cgi/local/scheduled?cron=0+4+*+*+*&format=json"
```

All companies together must finish within the [15-minute limit](https://developers.cloudflare.com/workers/platform/limits/). A new schedule can take up to 15 minutes to become active.

## Resources, commands and cost

Naveed runs these in Phase G, one at a time. Each is rechecked with `--help` or `--dry-run` first.

| # | Resource | Command | Expected cost |
|---|---|---|---|
| 1 | Claude API key and spending limit | Claude Console | [$5 minimum credit](https://platform.claude.com/docs/en/about-claude/pricing) |
| 2 | Neon branch `ap-mini` | Neon Console, or `neon branches create --name ap-mini --parent <PARENT>` | $0 on [Free](https://neon.com/docs/introduction/plans), within limits |
| 3 | Neon tables and seed | `npm run db:migrate`, `npm run db:seed` | $0 |
| 4 | D1 | `npx cf d1 create --name ap-worker-mini-auth` | $0, [included](https://developers.cloudflare.com/d1/platform/pricing/) |
| 5 | D1 tables | `npx cf d1 migrations apply <D1_ID> --dir migrations` (remote by default) | $0 |
| 6 | Hyperdrive | `npx cf hyperdrive create --name ap-worker-mini --origin-scheme postgres --origin-host <HOST> --origin-port 5432 --origin-database <DB> --origin-user <USER> --origin-password <PASSWORD>` | $0, included |
| 7 | Hyperdrive caching off | `npx cf hyperdrive edit <HD_ID> --caching-disabled` | $0 |
| 8 | First deploy | `npx cf deploy --mode production --secrets-file <IGNORED_FILE>` | $0 above the account's existing plan |
| 9 | Change a secret later | `npx cf workers secrets update ANTHROPIC_API_KEY --worker ap-worker-mini` | $0 |

Sources: [D1 commands](https://developers.cloudflare.com/d1/cli-commands/), [Hyperdrive commands](https://developers.cloudflare.com/hyperdrive/reference/cli-commands/), [secrets](https://developers.cloudflare.com/cf/wrangler/reference/), [Neon branches](https://neon.com/docs/reference/cli-branches). The Neon facts come from search results; those pages were not opened.

- Before deploying, set `AP_MINI_D1_ID` and `AP_MINI_HD_ID`. `npm run deploy` checks them; command 8 run directly does not.
- Step-21's HANDOFF says the account is already on Workers Paid, which has a [$5/month minimum](https://developers.cloudflare.com/workers/platform/pricing/).
- Typing the password in command 6 leaves it in shell history. `--body` with an ignored JSON file is an alternative.
- A Neon branch copies its parent's data, but migration 001 needs a clean database. Create an empty database `ap_mini` inside the `ap-mini` branch.

Estimated model cost, assuming 100k input + 5k output tokens per run, with each request under 100k:

| Model | Price per million, in / out | Per run | 2 companies × 30 days |
|---|---|---|---|
| `claude-haiku-5-5` | $0.10 / $0.50 | about $0.013 | about $0.75 |
| `claude-sonnet-5-6` | $2 / $10 | $0.25 | $15 |
| `claude-opus-5-6` | $4 / $20 | $0.50 | $30 |

Prices were read on 2026-12-28. Haiku costs $0.50 / $2.50 when one request passes 100k tokens, so `prices.ts` handles both tiers.

## Top 3 risks

1. **The worker gets too much power.** Guards: allow-list, D1-only identity, forced RLS, architecture check, isolation tests in both directions.
2. **An invoice is paid twice or wrongly.** Guards: match recomputed inside the settle transaction, row lock, unique decision row, cumulative quantity, injection test.
3. **A command hits step-21 by mistake.** Guards: separate names and ID variables, `database.ts` accepts only `ap-mini` and an exact host, and Naveed runs every cloud command.
