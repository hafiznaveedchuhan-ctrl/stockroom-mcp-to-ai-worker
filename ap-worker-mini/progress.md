# Progress

Updated: 2026-12-28

## Current phase
Phase D. T-07 to T-11 are done. T-12 (one real model run) and T-13 (its recording) are left.

## Done
- Phase A: plan approved.
- Phase B: copy, rename, staging removed. 14/14 tests, typecheck and architecture check passed.
- Resource ID variables renamed to `AP_MINI_D1_ID` and `AP_MINI_HD_ID`. Typecheck, 14/14 tests and the architecture check passed again.
- Spec, plan, tasks, ADRs and prompt history created.
- Naveed decided D1 (exact match), D2 (PKR 2,500), D3 (managers only) and D4 (15 turns, $0.15, 120 seconds): ADR-0004 to ADR-0007. `specs/spec.md` has the same values.
- Phase C (T-01 to T-06): five AP tables, seven seed invoices per company, the match and two read tools. 30/30 tests, typecheck, architecture, security and `test:db` passed.
- Phase D so far: prices, budget, prompt, loop, role `worker` and the run record. 45/45 tests, typecheck, architecture, security and `test:db` passed.
- Naveed chose `claude-haiku-5-5` as `AP_MODEL`, and approved showing settle and hold as "not enabled yet" in Phase D.
- Work up to Phase C is on `main` of the public GitHub repo (`45e6fdb`). Since PHR 0006, every commit and push waits for Naveed's "haan".

## Next 3 actions
1. Naveed reviews the file list and diff, then says "haan" to commit and push.
2. Claude proposes how to start the one real run locally (T-12), since the cron comes in Phase F.
3. Before T-12, Naveed puts the API key in `.dev.vars`.

## Open questions
- **npm audit:** 3 high severity vulnerabilities, not investigated. Naveed said not to run `npm audit fix`.
