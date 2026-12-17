# No new account gets an organization; sign-up seeding was a compensated saga

No new account gets an organization, a membership or a license. Accounts are created on the server: by the seed, which writes the fixture's organizations, memberships and licenses itself, and later by the invitation (#520), which adds the person to an organization that already exists. The hook that seeded every new user left with self-signup ([0011](0011-self-signup-is-scaffolding.md)), so an invited person no longer collides with the one membership a person may have ([0054](0054-one-organization-per-person.md)).

## Consequences

- The first admin of a new organization is out of this decision: the platform admin registers the organization by hand ([0020](0020-organizations-are-registered-by-hand.md), #12).
- The API tests keep the old shape where they need it: `signUp` in `test/auth-support.ts` creates the account through the server call, then inserts an organization, an `admin` membership and a license of 500 units. `createAccount` gives the account alone.

## What it replaced

While self-signup was open, the sign-up request also created that person's organization, an `admin` membership and one license of 500 units ([0074](0074-a-license-is-units-and-each-project-reserves-its-own.md)), on the server in the same request. Better Auth does not let a hook write inside the transaction that creates the user: every `create.after` hook is queued by `queueAfterTransactionHook` and drained after commit, without the transaction, though before the response exists. So the three tables were written in a transaction of ours and, if it failed, the new user was deleted (`session` and `account` cascade) and a plain `Error` was rethrown, never an `APIError`, so the 500 carried no session cookie. A hook that writes for a new user meets the same limit again.
