# CLAUDE.md

Project: `ap-worker-mini/`. Paths below are inside it unless they start with `../`.

## Reading order
CLAUDE.md -> `progress.md` -> `specs/spec.md` -> `specs/plan.md` -> `specs/tasks.md` -> `docs/adr/`

`specs/spec.md` is the source of truth. `README.md` is the human overview.

## Rules
- Work only in `ap-worker-mini/`. `../step-21-capstone-mcp-app` is read-only reference.
- Ask Naveed before every command.
- Never commit, push, tag, deploy, set secrets, or create or delete cloud resources without Naveed's "haan" for that exact command.
- Before any commit or push, show the file list and diff summary, then wait for "haan" for that exact push.
- Do not guess an API, CLI flag, config key or price. Read the official docs and name the source.
- Work on one phase at a time, then STOP and show the results.
- Never fill in a PROPOSED ADR; Naveed decides.
- `ARCHITECTURE.md` is written by Naveed. Read it, never edit it.
- Never write secrets in any file except ignored `.dev.vars` / `.env*`.

## After every task
After every task update tasks.md and progress.md and write a PHR. Never change spec.md or an Accepted ADR without my approval.

PHRs go in `history/prompts/NNNN.md`, one per prompt: the prompt word for word, what was done, files changed, commands run, results. Log short replies such as "haan" in the PHR they answer. Replace secrets with `[REDACTED]`.

## TODO tools
- For project TODOs, ALWAYS use the TODO MCP tools (`todo_get_tasks`, `todo_add_tasks`, `todo_update_tasks`, `todo_delete_tasks`, `todo_clear_category`, `todo_move_category`) on server `todo-mcp` or `todo-extension`.
- NEVER edit the `.todo` file directly. `specs/tasks.md` is a normal file and is edited directly.
