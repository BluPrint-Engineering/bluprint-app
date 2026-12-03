# Git hooks run the lefthook of the checkout that triggers them

Amends [0045](0045-local-git-hooks-with-lefthook.md).

`lefthook install` writes the hooks into the git common dir, so every worktree shares them (0045), and it writes the absolute path of the lefthook binary that ran it into each hook, unquoted. `bun install` runs it from whichever checkout installs, so one linked worktree's install sends every checkout's hooks to that worktree's `node_modules`. The path stops working once that worktree is removed, and never works when it holds a space, as Infinitary's worktree paths do. The hook then falls through lefthook's own search, which in a checkout with no `node_modules` ends at `Can't find lefthook in PATH` with exit 0: the commit or push goes through and no hook ran. Hook runs from a checkout with the same `lefthook.yml` leave the hooks as they are; a run from one whose `lefthook.yml` differs re-installs them with its own path.

`lefthook.yml` now sets lefthook's [`lefthook`](https://lefthook.dev/configuration/lefthook) option to a command that runs `node_modules/lefthook/bin/index.js` with `bun`. The path is relative because git starts a hook at the root of the worktree that triggers it, and the hook tries this command before any other way of finding lefthook. Each checkout runs the lefthook version it pins, and a checkout with no `node_modules` stops the commit or push with `No lefthook in this checkout: run bun install here, then retry.` and exit 1.

## Consequences

- **Every checkout needs its own `bun install` before its first commit**, not only before its first push ([0096](0096-infinitary-task-branches-pass-the-branch-name-check.md)).
- **The hooks need `bun` on `PATH` to start lefthook**, as their jobs already did. Without it git refuses the commit with `bun: command not found`.
- **lefthook still writes the installing binary's path into each hook**, after the configured command, where the hook never reaches it.
- **A lefthook on `PATH` no longer comes first**; the checkout's pinned version does.
- **A checkout on a branch from before this change still re-installs the hooks the old way** when it runs `bun install`. The next hook run from an up-to-date checkout re-installs them with the configured command, because its `lefthook.yml` differs.

## Considered Options

- **`assert_lefthook_installed: true` alone**: turns the final exit 0 into exit 1, but leaves the installing worktree's path first, so its binary still runs every checkout's hooks while it exists, whatever lefthook version that checkout pins.
- **`node_modules/.bin/lefthook` as the command**: its `#!/usr/bin/env node` needs Node on `PATH`, which the hooks did not otherwise require.
- **Install the hooks only from the main checkout**: a hook run from any branch that changes `lefthook.yml` still re-installs them with that worktree's path, and the main checkout's binary would run every worktree's hooks.
