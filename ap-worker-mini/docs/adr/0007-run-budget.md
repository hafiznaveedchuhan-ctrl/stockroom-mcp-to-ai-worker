# ADR-0007: Run budget (D4)

**Status:** PROPOSED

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


## Consequences
To be written after the decision. Blocks Phase D.

## Who decided

