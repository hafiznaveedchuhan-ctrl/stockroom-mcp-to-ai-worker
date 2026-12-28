# Step 21 HANDOFF + PROGRESS (read this first), updated 2026-12-22 ~15:30 PKT

This file is git-ignored by `.git/info/exclude` (`step-*/HANDOFF.md`), so it stays local. Talk to Naveed in **short Roman Urdu, in baby steps**. Repo files are in English. Give evidence for every claim (telemetry, test output), never guess, and predict before a test, then compare.

## 0. One-paragraph summary

Step 21 (Stockroom Inventory capstone) is **built, tested and live on staging**.
- **Claude works end to end:** Ben / Lahore Supplier gets A100 = **77 on hand, 18 incoming**, with the stock widget, at 14:39 PKT today.
- **ChatGPT does not work.** It signs in (OAuth 200), calls `server/discover` 200 and `tools/list` 200, and then shows **"No tools available for this app" (0 tools)**, while Step-19 shows 31 tools and Step-20 shows 33 in the same ChatGPT account.
- The cause sits in how ChatGPT imports step 21's tool list. It is not auth, scopes, deploy or data. Several hypotheses are already **ruled out** (section 4).
- The next job is to **diff the real `tools/list` JSON of step 20 against step 21** and make step 21 match step 20's shape.
- Production is half-provisioned (D1 and Neon branch are ready; the Hyperdrive login is not).

## 1. Hard rules (Naveed's, never break)

- Staging is the working environment. Production was **approved by Naveed on 2026-12-22**, but deploy only after the staging host checks pass.
- Never open, read or print `.dev.vars` or any `.env.*` (only the `*.example` files). No secrets, tokens, passwords or connection strings in chat. neonctl and pg output: print ids and names only.
- Never commit, push or tag. Naveed does that in GitHub Desktop.
- Never delete Neon branches or the graded resources of steps 0–20.
- Never reset or overwrite the named fixtures: Karachi Traders (Roza) and Lahore Supplier (Ben).
- Never type a password in the browser. Naveed signs in himself. On the staging sign-in page, use the **top "Sign in" form**. "Create account" returns **422**, because the users already exist; this mistake cost several reconnect attempts today.
- Run one vitest at a time. Windows reserved TCP **54647–54746**, so the test Postgres moved to **45432**.
- Deploy needs the env IDs: `STAGING_D1_ID=07bc5ed0-170f-4df6-972e-53106b20db41 STAGING_HD_ID=b5eb8eaa1bba4d4297dcfdf44ad29aab npm run deploy:staging`.
- Keep Claude Code connector calls separate from Claude web or Desktop evidence, and keep simulated screenshots separate from real host screenshots.
- Never edit README.md. Write-ups go in NOTES.md.

## 2. Resources (all IDs, no secrets)

| Thing | Value |
| --- | --- |
| Staging Worker | `learn-mcp-step-21-staging`. Live version **`6a817ff6-cc87-4f10-9b16-04d2d9423402`** (14:55 PKT). Earlier versions: `f000426a`, `a5966c4e`, `03cb5753` (rollback targets) |
| Staging URL | `https://learn-mcp-step-21-staging.hafiznaveedchuhan.workers.dev/mcp` (anonymous 401, OAuth metadata 200) |
| Staging D1 | `learn-mcp-step-21-staging-auth` = `07bc5ed0-170f-4df6-972e-53106b20db41` |
| Staging Hyperdrive | `learn-mcp-step-21-staging-db` = `b5eb8eaa1bba4d4297dcfdf44ad29aab` (caching off, login `inventory_staging`) |
| Neon project | `learn-mcp-step-21-staging` (`little-darkness-34158131`, Oregon, Free plan). 2/10 branches, 0.29/100 CU-hrs, 32 MB / 1 GB |
| Neon branches | `step-21-staging` (`br-purple-rain-bflk3z0y`); **`step-21`** for production (`br-old-sky-bf37da5v`, endpoint `ep-lively-bird-bfduhr6s.c-5.us-west-2.aws.neon.tech`), created today from staging |
| Neon roles | `inventory_owner` (owns db `inventory`); `inventory_runtime` (NOLOGIN group with the grants); `inventory_staging` (login, member of runtime) |
| Production D1 | `learn-mcp-step-21-auth` = **`ab773ddb-0e73-4e80-b288-03b55468455b`**, migrations 0001–0003 applied. The stray D1 `learn-mcp-step-21` is unused; leave it |
| Production Worker | `learn-mcp-step-21`. **Not deployed yet**; no secrets set |
| Cloudflare account | Workers Paid (32 Hyperdrive configs; limit 100) |
| Fixtures | Claude = Ben → Lahore Supplier: A100 77 / 18, position 95. ChatGPT = Roza → Karachi Traders: A100 4 / 18, position 22 |
| ChatGPT OAuth client | `https://chatgpt.com/oauth/client.json`. Consent scopes: openid, email, offline_access, stockroom:read, write, admin (D1 `oauthConsent` / `oauthRefreshToken`, 2026-12-22 09:47 UTC) |

## 3. What was done today (uncommitted, see `git status`)

1. **Flat output schema** (`src/server.ts`): the `output` schema replaces `z.record(z.json())`, which serialized to recursive `$ref`/`$defs`/`propertyNames`. Test: no `$ref`, `$defs` or `propertyNames` in any tool schema.
2. **Widget tools use `registerAppTool`** (step 20 pattern; it also writes the legacy `_meta["ui/resourceUri"]`). Every tool has a `title`. The server title is "Stockroom step-21". Test checks both.
3. **Removed per-tool `_meta.securitySchemes`** (step 20 has none). Scopes are still enforced by `scopeChallenge`, the membership check and RLS. Test asserts it is absent.
4. **Test port** 54721 → 45432 (`test/postgres.ts`, `vitest.config.ts`, `RELEASE.md`).
5. **Deleted** `STEP-21-IMPLEMENTATION-PLAN.txt`; its BR-01–BR-11 rules moved into `ARCHITECTURE.md`.
6. **New** `scripts/create-production-hyperdrive.mjs`. It checks `hyperdrive.json` (git-ignored) for name `learn-mcp-step-21-db`, host `ep-lively-bird…`, user `inventory_prod`, db `inventory`, port 5432 and caching off, then runs `cf hyperdrive create`. It never prints the password.
7. NOTES.md rewritten for the grader: live URL on line 1, checklist→evidence table, the "hardest bug" story, Core and Extras, price, demo script, and **drafts** of the reading and reflection that Naveed must rewrite. VERIFICATION.md has a root-cause section.
   - Note: that section still says the recursive schema was "the" root cause. It must be corrected, since ChatGPT still failed after the fix.
8. Local checks after all changes:
   - typecheck exit 0
   - `npm test` **14/14**
   - check:architecture, check:security, check:evals (25)
   - test:db, test:widgets

   All pass.
9. Untracked, for Naveed to commit: `.github/workflows/step-21.yml` and the new script.

## 4. The ChatGPT problem: evidence timeline (Cloudflare telemetry, PKT)

How to query it (read-only):

```
npx cf o11y telemetry query --body '{"queryId":"x","timeframe":{"from":<ms>,"to":<ms>},"view":"events","limit":800,"parameters":{"datasets":["cloudflare-workers"],"filters":[{"key":"$workers.scriptName","operation":"eq","type":"string","value":"learn-mcp-step-21-staging"}]}}'
```

Parse with node from the first `\n{`. Filter the user agents:
- `openai-mcp/1.0.0` (ChatGPT; "(Codex)" = ChatGPT Desktop)
- `openai-connectors-oauth/1.0` and `Python aiohttp` (ChatGPT OAuth and discovery)
- `Claude-User` and `python-httpx` (Claude)

| When | Version | ChatGPT did | Result |
| --- | --- | --- | --- |
| Dec 20 07:47 | old (recursive schema) | token, discover, tools/list 200 | 0 tools, no tools/call |
| Dec 20 09:06 | `03cb5753` (+securitySchemes) | same | 0 tools |
| Dec 22 14:02 / 14:07 / 14:36 / 14:38 | — | sign-**up** 422 (wrong form) | not connected |
| Dec 22 14:47 | `f000426a` (flat schema + registerAppTool + securitySchemes) | sign-in 200, token 200, discover 200, tools/list 200 | **0 tools** ("No tools available for this app") |
| Dec 22 15:10 | **`6a817ff6`** (flat, no securitySchemes, registerAppTool, titles) | ChatGPT Desktop: token 200, discover 200, tools/list 200 (request body 396 bytes, `mcp-protocol-version: 2026-07-28`) | **still unavailable** |

**Ruled out:**
- OAuth or sign-in (token 200)
- scopes (all granted)
- deploy (100%)
- server/data (Claude gets 77/18)
- the recursive schema alone (fixed, still fails)
- per-tool securitySchemes (removed, still fails)
- a stale catalog (15:10 was a fresh import of `6a817ff6`)
- server-side filtering of tools by client (none in `src/index.ts`, `server.ts`)

**Still open (next to check, in order):**
1. **Diff the real `tools/list` JSON of step 20 against step 21.**
   - Step 21 is captured: `C:\Users\DELL\AppData\Local\Temp\claude\s\328920658848\scratchpad\tools21.jsonl`, 23 lines (it may be cleared). To re-capture, temporarily add `for (const t of list.result!.tools) console.log("TOOL>>"+JSON.stringify(t));` before `expect(list.result?.tools).toHaveLength(23)` in `test/inventory.test.ts`, run `npx vitest run test/inventory.test.ts -t discovers --silent=false > file`, then **restore the file**.
   - Step 20: the same trick in `step-20-billing-and-distribution/test/company.test.ts` captured **0 lines**, because that run had 5/15 failures (unrelated env, probably the reserved port range). Try another step 20 test that lists tools (e.g. `test/dashboard.test.ts:64`). Step 20's test file was restored, and `git status` shows no change there.
   - Compare:
     - key sets
     - `inputSchema` features (`default`, `pattern`, `$schema`)
     - `outputSchema` shape
     - description length and the total size of the list
2. **Prime suspect: the outputSchema.** Step 21's generic rows schema uses `properties: {}` + `additionalProperties: {anyOf: [{"type": ["string","number","boolean","null"]}, …]}`. Step 20's output schemas have concrete properties.
   - Cheapest test: **drop `outputSchema`** from all step 21 tools. MCP allows `structuredContent` without it, and the widgets read `structuredContent`. Or give each screen a concrete schema.
   - Redeploy staging, then have ChatGPT re-import (delete and re-create the app) and count the tools.
3. If it is still 0, compare the `server/discover` result of the two steps (capabilities and extensions), and the tool count or size.
4. ChatGPT's own diagnosis agent (in Naveed's ChatGPT) confirmed "No tools available for this app". Ask it for the import error detail if the UI shows one.

## 5. Browser access (Claude in Chrome)

- One browser is connected (`DISDST-90651441`).
- ChatGPT opened fine (Plus account, sidebar has **Plugins**).
- Actions failed intermittently with "tab not in Claude's group", which most likely means another session or ChatGPT's own browser agent was driving Chrome. Naveed was asked to close the other controllers and say "ready".
- Naveed wants **all ChatGPT testing done by the agent in his browser**, so the agent can see the result itself.
- Plan: open Plugins → Stockroom step-21 → read the tool count; then a new chat, select `@Stockroom step-21`, send `How many A100 units do we have right now? Show me the stock table.`, and expect **4 / 18**. Never type the password; ask Naveed before deleting or creating apps in ChatGPT settings.

## 6. Remaining work to finish Step 21 (in order)

1. **Fix ChatGPT** (section 4), then get real evidence:
   - `chatgpt.png` and `claude.png`, 3 screens each (stock table, PO card or reorder form, dashboard), sidebar cropped
   - `tools/call` 200 lines from telemetry, recorded in VERIFICATION.md
   - correct the VERIFICATION and NOTES root-cause text to the real cause
2. **Production** (approved). Naveed does steps 1–2:
   1. Neon → branch `step-21` → Roles → Add role `inventory_prod`; Naveed keeps the password.
   2. Neon SQL Editor (branch `step-21`, db `inventory`):
      ```sql
      GRANT inventory_runtime TO inventory_prod;
      ALTER ROLE inventory_prod NOBYPASSRLS;
      ALTER ROLE inventory_staging NOLOGIN;
      ```
   3. Naveed writes `hyperdrive.json` (template: name `learn-mcp-step-21-db`, origin host/port 5432/database `inventory`/user `inventory_prod`/password/scheme `postgres`, `caching: {disabled: true}`), runs `node scripts/create-production-hyperdrive.mjs`, then deletes the file. The agent gets the `PROD_HD_ID` from its output.
   4. Production secrets `BETTER_AUTH_SECRET` and `REQUEST_STATE_KEY` go through `.env.deploy-secrets` and `--secrets-file`, and the file is deleted afterwards.
   5. VERIFICATION.md "Release decision: APPROVED" (the preflight requires it), then `PROD_D1_ID=ab773ddb-0e73-4e80-b288-03b55468455b PROD_HD_ID=<new> npm run deploy`.
   6. Verify 401, OAuth 200 and an A100 read.
   7. NOTES.md line 1 becomes `https://learn-mcp-step-21.hafiznaveedchuhan.workers.dev/mcp`.
   8. Production users: Naveed signs up there; the agent links the demo memberships in prod D1 (no deletes).
3. **Evidence:**
   - `evals/results.md` (real host runs only)
   - `verification/oracle.md` (Naveed computes 5 answers by hand)
   - level 3 browser run
   - rollback rehearsal on staging (roll back to `f000426a`, then forward)
4. **Learner-owned:**
   - CLIENT.md demo feedback and 5 acceptance tests (classmate as the client)
   - required reading paragraph
   - reflection in his own words
   - hours line
   - demo video (≤ 3 min) and defence video (≤ 10 min), links in NOTES.md
5. **Release:**
   1. work-checker skill on step 21
   2. Naveed commits (including `.github/workflows/step-21.yml` and the new script), pushes
   3. CI green
   4. tag `step-21-done`
   5. update the form

## 7. First message for the new session (Naveed can paste this)

> Read step-21-capstone-mcp-app/HANDOFF.md fully. Start at section 4 "Still open" step 1: diff the step 20 and step 21 tools/list JSON, find why ChatGPT imports 0 tools, fix it on staging, then test in ChatGPT in my browser yourself. Follow every rule in section 1.
