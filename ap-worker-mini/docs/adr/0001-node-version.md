# ADR-0001: Use Node 24.22 or later in the 24.x line

**Status:** Accepted (2026-12-28)

## Context
`cf` 1.1.0 requires Node `^22.23.0 || ^24.22.0 || ^26.12.0`. The computer had v24.17.0.

## Options
- **A. 24.x, 24.22.0 or later:** the smallest change.
- **B. 26.x, 26.12.0 or later:** newer, but a major version jump.
- **C. 22.x, 22.23.0 or later:** supported, but a downgrade.

## Decision
Option A. Installed v24.22.3 with winget package `OpenJS.NodeJS.24`. The `OpenJS.NodeJS.LTS` package now offers only 26.x.

## Consequences
- `cf`, the tests and typecheck run on a supported version.
- Future updates must use `OpenJS.NodeJS.24`; the LTS package would move the computer to 26.x.

## Who decided
Naveed
