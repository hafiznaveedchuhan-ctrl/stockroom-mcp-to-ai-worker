# ADR-0006: Who may approve held invoices (D3)

**Status:** Accepted (2026-12-28)

## Context
Held invoices need a person's decision. README's default is manager only. Under every option, the person must belong to the invoice's company and confirm the action.

## Options

| Option | Trade-off |
|---|---|
| A. Manager only (README default) | Simplest and matches current roles; managers can become a bottleneck |
| B. Staff under a limit, manager above | Faster; needs a new policy column, more tests and a spec change |
| C. Manager, but not the person who approved the PO | Best fraud control; a one-manager company gets stuck |

## Decision
Option A: managers only.

## Consequences
- `approve_held_invoice` and `reject_held_invoice` are manager tools. Staff and `worker` are refused.
- Migration 002 needs no extra policy column.
- A manager may approve an invoice for a PO they approved themselves.

## Who decided
Naveed, by choosing from the options above. Written down by Claude.
