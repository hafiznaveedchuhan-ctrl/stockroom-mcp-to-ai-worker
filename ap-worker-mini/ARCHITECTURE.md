# ARCHITECTURE — ap-worker-mini

> Draft by Claude (chat), reviewed by Naveed on 2026-12-28. Naveed will rewrite it in his own words after studying it.
> Claude Code reads this file and never edits it.

## Boxes and arrows
```
Cron (04:00 UTC = 09:00 PKT) --> scheduled() in src/index.ts --> Worker loop (src/ap/run.ts, loop.ts)
Worker loop <--> Claude Messages API (brain: only ASKS for a tool, never runs one)
Worker loop --> read functions (src/ap/read.ts) + match (src/ap/match.ts, pure code)
Worker loop --> action layer (src/ap/actions.ts): settle_invoice / hold_invoice
read.ts + actions.ts --> forTenant() in src/tenant.ts --> Hyperdrive --> Neon (schema inventory, forced RLS)
Rosa/Ben (Claude/ChatGPT) --> /mcp (Better Auth token, D1) --> list_open_invoices, get_invoice_match,
   get_daily_report, approve_held_invoice, reject_held_invoice (manager only)
```

## Who may call whom
- The model never touches the database. Only read.ts and actions.ts do, and only through forTenant().
- Settle and hold happen only through the action layer. Code re-checks the match inside the same transaction.
- settle_invoice and hold_invoice are NOT exposed on /mcp. Only the worker can call them.
- Approve and reject are MCP tools for a manager of the same company, with requireConfirmation().
- Only src/tenant.ts imports pg (scripts/database.ts excepted, owner-only migrations).

## Where the company comes from
- For Rosa/Ben: the sign-in token -> resolveTenant() checks membership and role in D1 -> TenantContext.
- For the cron run: scheduled() reads companies from the D1 tenant table and builds
  { orgId, userId: "ap-worker", role: "worker" } in code. No HTTP request can reach this path,
  and resolveTenant() can never return the worker role.
- Never from tool input, model output or supplier text.

## Boundary rules
1. Company identity comes only from the token or scheduled(); never from input.
2. Every write goes through the action layer with an idempotency key; a second run changes nothing.
3. Money and match math are done in code; the model only chooses among allowed actions.
4. Supplier text is untrusted data, wrapped in <untrusted_supplier_text>, never obeyed.
5. Every run has a budget (15 turns, $0.15, 120 s) and writes one worker_runs row.
