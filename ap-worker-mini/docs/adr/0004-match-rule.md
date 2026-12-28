# ADR-0004: Match rule (D1)

**Status:** PROPOSED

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


## Consequences
To be written after the decision. Blocks Phase C.

## Who decided

