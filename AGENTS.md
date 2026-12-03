# AGENTS.md

BluPrint: construction-site management. Engineers map site issues as **pins over floor plans**, grouped by unit and by discipline, and export reports for the crews. React SPA + NestJS API in Bun workspaces; mobile-first, because the user is holding a phone inside an unfinished apartment.

## Where to look

Most of the product is specified but not built, so the code will not always tell you the rule. Open the one file that answers the question.

| You need | Open |
| --- | --- |
| A domain word and its pt-BR equivalent | `CONTEXT.md` |
| Why something is the way it is | `docs/adr/`: `ls` the titles, open the one that matches |
| Conventions, before editing `apps/api`, `apps/web` or the schema | `.claude/rules/api.md`, `web.md`, `db-schema.md` |
| Where a new file or workspace belongs | `docs/ARCHITECTURE.md`, section 1 |
| A new route end to end | `packages/shared/src/projects/` → `apps/api/src/projects/` → `apps/web/src/features/projects/api.ts` |
| Why a table is shaped that way | `docs/data-model.md`: a design; only the tables in `apps/api/src/db/schema.ts` exist |
| The rule behind an `RF-xxx` or `RNF-xx` id | `docs/requisitos.md` (pt-BR) |
| Issue tracker, triage labels, domain docs | `docs/agents/issue-tracker.md`, `triage-labels.md`, `domain.md` |

## Rules no tool checks

- **English** in code, comments, docs, commit subjects and API errors; **pt-BR** only in what a user reads and in `docs/requisitos.md`.
- **No comment by default.** `.claude/rules/code-comments.md` lists the four kinds that stay.
- **Same PR, same doc.** A changed product rule updates `docs/requisitos.md` in the PR that changes the code. A decision gets an ADR only when it is hard to reverse, surprising without context and the result of a real trade-off; anything else goes in the commit body.

- **Tests.** A test you add or edit must fail once against code that breaks its intent, then pass **3 times in a row** with no retry. Run only those files, not the suite, for the repeats. This replaces any higher repeat count a tool or skill asks for: session-restore tests take over a minute each, so 10 repeats cost an hour.
- **File and function size.** Biome and the API's ESLint warn above 300 lines per file and 80 per function in code, and above 500 lines per file in tests, test helpers and e2e (no per-function limit there); blank lines skipped. Do not add a warning in code you touch; split by responsibility first. The rule becomes an error after the existing oversized files are split. Folders follow the same split: `docs/ARCHITECTURE.md`, section 1.

## Commands

```bash
docker compose up -d --wait  # Postgres, once per session; serves dev and the integration tests
bun run dev                  # web :5173, api :3000; a worktree gets its own ports from .env.local
bun run test                 # api Jest + web Vitest
bun run lint                 # Biome; ESLint + Prettier in apps/api
bun run typecheck
bun run --filter @bluprint/api test -- -t "<name>"   # one api test; web: bunx vitest run -t "<name>"
bun run e2e                  # Playwright against bluprint_e2e; builds first
```

Every root script builds `packages/shared` first, because both apps consume it from `dist/`. Before a bare `bunx vitest` or `tsc` inside a workspace, run `bun run --filter @bluprint/shared build`, or `@bluprint/shared` fails to resolve and reads like a broken import path. One `.env` at the repo root serves both apps; only `VITE_` variables reach the browser.

## Keeping this file lean

A line earns a place here only if it is **not derivable** from something an agent already opens **and invariant**: shipping a feature never edits this file. A rule a tool can check becomes that tool, not a line here.
