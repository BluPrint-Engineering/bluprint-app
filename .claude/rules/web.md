---
paths:
  - "apps/web/**"
---

# `apps/web` conventions

- **`routeTree.gen.ts` is generated — regenerate it, don't hand-edit.** It comes from the TanStack Router plugin; CI fails if the committed file is stale (`git diff --exit-code` after a fresh build).
- **`components/ui/` is shadcn output, but not read-only.** Add a component with `bunx shadcn add <name>`, then edit it to match the design system's tokens (`apps/web/src/styles/globals.css`) — sizes, radii and colors are expected to change. To pull an upstream update later, use `bunx shadcn diff <name>` and merge by hand; never `--overwrite`, it discards those edits.
- **An API failure is an `ApiError`; branch and translate on `error.problem?.code`**, never on `message` or `detail`, which are English developer text ([0047](../../docs/adr/0047-errors-are-rfc-9457-problem-details.md)).
- **`features/<x>/<Page>/` → `features/<x>/<subject>/` → `components/`.** A file lives in its page's folder until a **second** page needs it, and in its feature until a **second** feature does — only then does it climb a level. A subject with two or more files gets its own subfolder, and sharing is by subject first (`docs/ARCHITECTURE.md`, section 1).
- **A route is a folder**: `routes/<segment>/route.tsx` beside its tests, named after the subject (`route.<subject>.test.tsx`; `route.test.tsx` when it has one subject), never `routes/<segment>.tsx`; `index.tsx` is only an index route.
- **A form with fields keeps a submission that met an expired session and reopens it by the same entry; an action without fields never comes back.** Every new entry adds its row to the restoration table in `test/sessionRestore.ts`, run by `routes/_authenticated/sessionRestore/` ([0089](../../docs/adr/0089-a-submission-kept-across-a-session-expiry-reopens-by-the-entry-that-sent-it.md), [0093](../../docs/adr/0093-the-restoration-table-runs-the-full-sequence-once-per-kind.md)): an entry row for each entry, and a kind row with the full sequence when it is the first entry of a new kind. A form that sends a password keeps nothing, declares no `meta.sessionDraft` and adds no row: a password never stays on the device, and `containsPassword` in `features/auth/sessionDraft.ts` drops a draft with a `password` field.
- **Four constraints apply to any UI work**, checked on every PR: interface text in pt-BR; large touch targets reachable one-handed; status and discipline never signalled by colour alone (a label, icon or legend alongside); colours legible over a light floor plan in direct sun.

## An interface change carries its captures

Steps 1 and 2 are the author's check before pushing ([0075](../../docs/adr/0075-pr-captures-from-the-verify-skill.md)). The pipeline attaches captures of the journeys it writes ([0098](../../docs/adr/0098-an-adr-only-when-three-criteria-hold.md)).

1. **List the changed states** from `git diff main...HEAD -- apps/web`, each a route plus a state: `/projects` page 1, `/projects` empty, `/login` wrong password. A changed interaction is a flow, captured as one state per step, in order. Done when every changed page, component and route maps to a state, or is named as having no visible effect.
2. **Capture each state with the `verify` skill's driver** (`.claude/skills/verify`), signed in as Ana from `apps/api/src/db/seed/fixture.ts` (`--as admin`, the default; `--as none` for a signed-out state such as `/login`): start an instance with `bun .claude/skills/verify/scripts/instance.ts up`, which serves the built app on the E2E ports, write a throwaway journey outside the repo that reaches the state and calls `shot(name)`, then `bun .claude/skills/verify/scripts/drive.ts <journey.ts> --device both --as <as> --out <dir>`. It drives that instance at 390×664 (phone) and 1280×720 (desktop) and writes `<journey>-<as>-<device>-NN-<name>.png` full-page into `<dir>`, outside the repo. A state the seed lacks is built through the UI. Done when every state has both images and you have opened each one and seen the change in it, not a login screen, a spinner or an error. Stop the instance (`bun .claude/skills/verify/scripts/instance.ts down`).
