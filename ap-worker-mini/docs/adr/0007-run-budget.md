# ADR-0007: Run budget (D4)

**Status:** Accepted (2026-12-28)

## Context
Each company run needs a limit on turns, dollars and seconds, checked before every model call. All companies together must finish within Cloudflare's 15-minute cron limit. Invoices not reached stay `open` for the next run.

## Options

The numbers are Claude's suggestions, not from README.

| Option | Turns | Dollars | Seconds | Trade-off |
|---|---|---|---|---|
| A. Tight | 8 | $0.05 | 60 | Cheapest; may stop before all invoices are done |
| B. Medium | 15 | $0.15 | 120 | Room for the seven seed cases |
| C. Wide | 30 | $0.50 | 300 | Handles more invoices; only about 3 companies fit in 15 minutes |

A dollar cap below about $0.25 may stop Sonnet or Opus early, based on an estimate of 100k input and 5k output tokens per run.

## Decision
Option B, medium: 15 turns, $0.15 and 120 seconds per company run.

## Consequences
- A run stops at whichever limit comes first, with `turn_limit`, `cost_cap` or `time_limit`.
- With 120 seconds each, at most 7 companies fit in one 15-minute cron run.
- Sonnet or Opus may reach the dollar cap before all invoices are done; Haiku should not, based on the estimate above.

## Who decided
Naveed
