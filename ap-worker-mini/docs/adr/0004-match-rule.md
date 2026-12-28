# ADR-0004: Match rule (D1)

**Status:** Accepted (2026-12-28)

## Context
The worker may settle only "clean" invoices, so we need price and quantity tolerances. They are stored per company in `ap_policies`.

Under every option, clean also needs a known, approved PO, the same supplier, no duplicate, and lines that add up to the total.

## Options

The numbers are Claude's suggestions, not from README.

| Option | Price / unit | Quantity | Trade-off |
|---|---|---|---|
| A. Exact | 0 | 0 | Safest and easiest to explain; rounding differences are held |
| B. Small price tolerance | PKR 1 (100 paisa) | 0 | Fewer pointless holds; small overcharges can pass |
| C. Price and quantity tolerance | PKR 5 (500 paisa) | 1 unit | Fewest holds; may pay for a unit never received |

## Decision
Option A, exact: `price_tolerance_paisa = 0` and `qty_tolerance = 0`.

## Consequences
- Any price or quantity difference is held, including rounding differences.
- The tolerance columns stay, so a company's values can change later without a code change.

## Who decided
Naveed, by choosing from the options above. Written down by Claude.
