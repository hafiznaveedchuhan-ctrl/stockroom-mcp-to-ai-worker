# Progress

Updated: 2026-12-28

## Current phase
Between C and D: Phase C is done. Phase D has not started.

## Done
- Phase A: plan approved.
- Phase B: copy, rename, staging removed. 14/14 tests, typecheck and architecture check passed.
- Resource ID variables renamed to `AP_MINI_D1_ID` and `AP_MINI_HD_ID`. Typecheck, 14/14 tests and the architecture check passed again.
- Spec, plan, tasks, ADRs and prompt history created.
- Naveed decided D1 (exact match), D2 (PKR 2,500), D3 (managers only) and D4 (15 turns, $0.15, 120 seconds): ADR-0004 to ADR-0007. `specs/spec.md` has the same values.
- Phase C (T-01 to T-06): five AP tables, seven seed invoices per company, the match and two read tools. 30/30 tests, typecheck, architecture, security and `test:db` passed.
- Earlier work is on `main` of the public GitHub repo. Since PHR 0006, every commit and push waits for Naveed's "haan".

## Next 3 actions
1. Naveed reviews the Phase C diff and says "haan" to commit and push it.
2. Naveed approves the start of Phase D (T-07).
3. Before T-12, Naveed chooses `AP_MODEL` and puts the API key in `.dev.vars`.

## Open questions
- **`AP_MODEL`:** which model for the one real run in T-12?
- **Phase D order:** the real model runs once in Phase D, but settle and hold are built in Phase E. Claude suggests showing the model both tools in Phase D with a "not enabled yet" answer, so the recording also covers its choices. Naveed decides before T-12.
- **npm audit:** 3 high severity vulnerabilities, not investigated. Naveed said not to run `npm audit fix`.
