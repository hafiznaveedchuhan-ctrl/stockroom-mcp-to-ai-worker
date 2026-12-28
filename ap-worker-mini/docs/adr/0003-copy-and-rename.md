# ADR-0003: Copy step-21 selectively and rename everything

**Status:** Accepted (2026-12-28)

## Context
This project starts from the finished step-21 app, which must stay read-only. Leftover names, scripts or IDs could make a command act on step-21's live resources. README asks for all of `scripts/`, but some scripts depend on files README says to skip or serve a staging environment that is out of scope.

## Options
- **A. Copy the listed code, leave out unusable scripts, rename everything.**
- **B. Copy all of `scripts/` as README says.** Keeps broken scripts and step-21's Neon host.
- **C. Import code from the step-21 folder.** Less copying, but ties the two projects together.

## Decision
Option A.
- **Left out of README's `scripts/` copy:** four staging scripts, `create-production-hyperdrive.mjs`, `check-evals.ts`. Step-21's `README.md` and `HANDOFF.md` were not copied either.
- **Names:** package, Worker and MCP server `ap-worker-mini`; D1 `ap-worker-mini-auth`; Hyperdrive `ap-worker-mini`; Neon branch `ap-mini`; local database `ap_mini`.
- **Resource IDs:** `AP_MINI_D1_ID` and `AP_MINI_HD_ID` instead of step-21's `PROD_D1_ID` and `PROD_HD_ID`.
- **Staging removed** from config, npm scripts and preflight.

## Consequences
- IDs left in a terminal for step-21 are ignored here.
- `scripts/database.ts` accepts only the branch name `ap-mini`.
- Fixes made in step-21 later must be copied by hand.
- With no staging, the first deploy goes straight to the live Worker. `preflight.ts` checks only that the IDs are valid.

## Who decided
Naveed
