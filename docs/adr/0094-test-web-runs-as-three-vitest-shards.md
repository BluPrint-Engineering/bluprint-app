# `test-web` runs as three Vitest shards

Amends [0091](0091-test-splits-into-test-api-and-test-web.md): `test-web` is one matrix job with three shards; the rest stands.

The fan-in's `needs` and the `e2e` it lists are amended by the e2e shards in [`docs/ARCHITECTURE.md` §6](../ARCHITECTURE.md#6-deployment--infrastructure): `e2e` is a matrix too, after an `e2e-shards` job, and `ci` needs `[static, test-api, test-web, e2e-shards, e2e]`; the rest stands.

`test-web` is one of the longest jobs of the workflow, and in some runs the slowest, so it sets the critical path of those runs. With two shards its slowest shard took a 3m54 median on `main`. `.github/workflows/ci.yml` now runs it as `shard: [1, 2, 3]` with `fail-fast: false`, each shard building `@bluprint/shared` and calling `bun run --filter @bluprint/web test --shard=<n>/3`. The jobs show as `test-web (1/3)`, `test-web (2/3)` and `test-web (3/3)`. The fan-in `ci` is unchanged: `needs: [static, test-api, test-web, e2e]` sees the matrix as one result, which is not `success` when any shard failed, was cancelled or was skipped.

The acceptance ceiling for the slowest shard is 3m39, 15 s below that two-shard median. It is fixed here, not recalculated from later runs.

An earlier measurement put the slowest `test-web` shard 15 to 43 s faster with three shards than with two. That gain is for the `test-web` shard alone. It does not set the gain of the whole CI run: the `e2e` job was the slowest in 4 of 7 runs measured while it used the R2 emulator, so there the total run time is limited by `e2e`, not by `test-web`.

## Consequences

- **The shards are not balanced**: Vitest splits by file count, not duration, so one shard is consistently slower, and a new slow file can shift the split.
- **Three jobs use more runner time than two**: each shard pays the workspace setup again.
- **`test-web` no longer calls the root `test:web` script**: the shard flag must reach Vitest, so the job runs the workspace script directly, still building `@bluprint/shared` first.

## Considered Options

- **Two shards**: the previous decision, slowest shard at a 3m54 median.
- **Sharding `e2e`**: it shortens the total run time only in runs where `e2e` is the slowest job; `test-web` stays the limit in the other runs, so it does not speed up every run on its own.
