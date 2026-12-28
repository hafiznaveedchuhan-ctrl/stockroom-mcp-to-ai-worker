# Progress

Updated: 2026-12-28

## Current phase
Between B and C: spec-driven setup is written. Phase C has not started.

## Done
- Phase A: plan approved.
- Phase B: copy, rename, staging removed. 14/14 tests, typecheck and architecture check passed.
- Resource ID variables renamed to `AP_MINI_D1_ID` and `AP_MINI_HD_ID`. Typecheck, 14/14 tests and the architecture check passed again.
- Spec, plan, tasks, ADRs and prompt history created.
- Naveed asked for finished work to be pushed to `main` of the public GitHub repo as it is done (PHR 0004).

## Next 3 actions
1. Naveed decides ADR-0004 to ADR-0007. ADR-0004 and ADR-0005 block Phase C.
2. Naveed writes `ARCHITECTURE.md`.
3. Naveed approves the start of Phase C (T-01).

## Open questions
- **D1-D4:** see ADR-0004 to ADR-0007.
- **`AP_MODEL`:** which model for the one real run in T-12?
- **Phase D order:** the real model runs once in Phase D, but settle and hold are built in Phase E. Claude suggests showing the model both tools in Phase D with a "not enabled yet" answer, so the recording also covers its choices. Naveed decides before T-12.
- **npm audit:** 3 high severity vulnerabilities, not investigated. Naveed said not to run `npm audit fix`.
