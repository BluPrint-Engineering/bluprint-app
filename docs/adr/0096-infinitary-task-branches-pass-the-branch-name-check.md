# Infinitary task branches pass the branch-name check

Amends [0048](0048-hooks-enforce-agent-guardrails.md).

Agents also work through Infinitary, which gives each task its own worktree and a branch named `inf/<slug>`: a few lowercase hyphenated words from the task's title and a short code (`inf/fix-login-timeout-3f2a`). It opens the task's pull request from that branch and offers no setting to name it otherwise. The `pre-push` branch-name check refused every such branch, so an agent's push failed, and the only ways past were renaming the branch, which the app would no longer find, or skipping the hooks, which also skips `bun run typecheck` and which `guard-bash.ts` blocks.

The check now accepts `inf/[a-z0-9-]+` beside `<type>/[<issue>-]<slug>`. `inf` is a branch prefix, not a commit type: it stays out of `COMMIT_TYPES`, and commits on an `inf/` branch still pass `commit-msg`.

## Consequences

- **An `inf/` branch carries no type or issue number in its name.** The type is in its commit subjects and its pull request title, which follow Conventional Commits like any other.
- **The hook cannot tell Infinitary's `inf/` branches from a hand-made one.** `docs/ARCHITECTURE.md` §8 reserves the prefix by convention; the check still refuses the names 0048 was written against (`worktree-*`, `user/...`).
- **The push still runs `bun run typecheck`**, so a fresh worktree needs `bun install` before its first push, as any worktree does.

## Considered Options

- **Rename the branch, or push it under another name** (`git push origin HEAD:feat/<slug>`): the app opens the pull request from the task's own branch and would not find the renamed one.
- **Skip the hooks for agents** (`--no-verify`, `LEFTHOOK=0`): drops the typecheck along with the name check, and is what 0048 blocks.
- **Add `inf` to `COMMIT_TYPES`**: would also admit `inf: subject` as a commit subject, which is not a Conventional Commits type.
