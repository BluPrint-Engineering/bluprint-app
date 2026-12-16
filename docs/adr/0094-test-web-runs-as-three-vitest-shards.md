# `test-web` runs as three Vitest shards

Amends [0091](0091-test-splits-into-test-api-and-test-web.md): `test-web` is one matrix job with three shards; the rest stands.

`test-web` was the slowest job of the workflow and the critical path of every run. With two shards its slowest shard took a 3m54 median on `main`. `.github/workflows/ci.yml` now runs it as `shard: [1, 2, 3]` with `fail-fast: false`, each shard building `@bluprint/shared` and calling `bun run --filter @bluprint/web test --shard=<n>/3`. The jobs show as `test-web (1/3)`, `test-web (2/3)` and `test-web (3/3)`. The fan-in `ci` is unchanged: `needs: [static, test-api, test-web, e2e]` sees the matrix as one result, which is not `success` when any shard failed, was cancelled or was skipped.

## Consequences

- **The shards are not balanced**: Vitest splits by file count, not duration, so one shard is consistently slower, and a new slow file can shift the split.
- **Three jobs use more runner time than two**: each shard pays the workspace setup again.
- **`test-web` no longer calls the root `test:web` script**: the shard flag must reach Vitest, so the job runs the workspace script directly, still building `@bluprint/shared` first.

## Considered Options

- **Two shards**: the previous decision, slowest shard at a 3m54 median.
- **Sharding `e2e`**: the web suite stays the bottleneck, so the workflow gets no faster.
