# ADR-0002: The cron run creates its own limited identity

**Status:** Accepted (2026-12-28)

## Context
A scheduled run has no signed-in user and no token, but every query needs a company and an actor. The company must never come from the model, tool input or an HTTP request.

In the copied code, any role may call ordinary writes unless the tool is manager-only, so a new role would get stock writes by default. Also, every sign-up gets a personal company in the D1 `tenant` table.

## Options
- **A. Build the identity inside `scheduled()`** from D1 `tenant` rows, with a new role `worker`.
- **B. Use a service account with a stored token.** It is a long-lived secret and could be used over HTTP.
- **C. Trigger runs through a protected HTTP route.** It adds a public entry point to the worker's power.

## Decision
Option A.
- `scheduled()` reads companies from D1 and builds `{ orgId, userId: "ap-worker", role: "worker" }` in code.
- `worker` has an explicit allow-list: `list_open_invoices`, `get_invoice_match`, `get_daily_report`, settle and hold.
- `resolveTenant()` still returns only `staff` or `manager`.
- `fetch()` has no route to the run, and the architecture check allows only `src/index.ts` to import it.
- Companies with no `ap_policies` row are skipped.

## Consequences
- No extra secret, and no HTTP way to start a run.
- Every query still goes through `forTenant()`, so RLS limits it to one company.
- Every new tool is closed to `worker` until someone adds it to the list.
- Runs can be started by hand only on the local development server.

## Who decided
Naveed: README Section 6 sets the identity rules, and Naveed accepted the details from plan A5.
