# An ADR only when three criteria hold

Agents were told that every decision ships with a new ADR, in the same pull request as the code. That produced 95 ADRs, 32 of them amending or replacing another. The domain-modeling skill already required all three of these, and this adopts that bar: hard to reverse, surprising without context, and the result of a real trade-off. Anything else goes in the commit body.

A rule a tool can check becomes that tool. The screen checks leave the pull request checklist and go to the pipeline reviewer. ESLint refuses a type-only import of a `*.dto` file. The pipeline attaches captures of the journeys it writes, so an agent no longer uploads them with `gh --attach`. Steps 1 and 2 in `.claude/rules/web.md` are the author's check before pushing.

Supersedes the upload-by-hand consequence of [0075](0075-pr-captures-from-the-verify-skill.md). Captures still come from the verify driver.

## Consequences

- **Honoured from `main` only.** no-mistakes reads `review.path_instructions` from the default branch, so the screen checks apply to pull requests opened after this merges.
- **`consistent-type-imports` stays off.** A decorated parameter type that is not a DTO is a type import under Bun ([0051](0051-transaction-aware-repositories-via-cls.md)). The narrower refusal is `no-restricted-syntax` on a `*.dto` source.

## Considered Options

- **Keep an ADR for every decision**: the record grew faster than it helped, and later ADRs spent their space amending earlier ones.
- **Turn on `consistent-type-imports`**: it would demand `import type` for every type-only name, including the DTO classes dependency injection needs as values.
