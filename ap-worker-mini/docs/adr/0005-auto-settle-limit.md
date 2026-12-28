# ADR-0005: Auto-settle limit (D2)

**Status:** Accepted (2026-12-28)

## Context
Above some amount, a person must approve even a clean invoice. The limit applies to each invoice and is stored per company in `ap_policies`. For scale, the 18-unit PO in the current seed totals PKR 2,222.10.

## Options

The numbers are Claude's suggestions, not from README.

| Option | Limit | Trade-off |
|---|---|---|
| A. Low | PKR 2,500 (250,000 paisa) | Small possible loss; more manager work |
| B. Medium | PKR 10,000 (1,000,000 paisa) | Balanced for the demo data |
| C. High | PKR 50,000 (5,000,000 paisa) | Least manager work; a wrong settlement costs more |

## Decision
Option A, low: `auto_settle_limit_paisa = 250000` (PKR 2,500).

## Consequences
- A total of exactly PKR 2,500 may be settled automatically; anything above it is held for a person.
- The clean seed invoice must be at or below this limit, and the over-limit case above it.

## Who decided
Naveed, by choosing from the options above. Written down by Claude.
