# ADR-0006: Who may approve held invoices (D3)

**Status:** PROPOSED

## Context
Held invoices need a person's decision. README's default is manager only. Under every option, the person must belong to the invoice's company and confirm the action.

## Options

| Option | Trade-off |
|---|---|
| A. Manager only (README default) | Simplest and matches current roles; managers can become a bottleneck |
| B. Staff under a limit, manager above | Faster; needs a new policy column, more tests and a spec change |
| C. Manager, but not the person who approved the PO | Best fraud control; a one-manager company gets stuck |

## Decision


## Consequences
To be written after the decision. Blocks Phase E. Option B also changes migration 002, so it is best decided before Phase C.

## Who decided

