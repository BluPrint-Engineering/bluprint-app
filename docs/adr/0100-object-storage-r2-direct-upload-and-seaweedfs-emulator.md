# Object storage: Cloudflare R2 in the EU, direct upload by signed link, SeaweedFS as the emulator

Closes the open object storage point of [0015](0015-hosting-and-providers-deferred.md) and [0059](0059-first-deploy-neon-fly-pages.md).

Its claim that the API never carries the bytes is superseded for turning a saved pin photo, which reads and writes the files itself (see `docs/data-model.md`, section 7); direct upload stands.

Plans and pin photos live in **Cloudflare R2, EU jurisdiction**. The API never carries the bytes: it hands the browser a **signed upload link** that lasts 5 minutes and signs the content type, and later a **signed read link** that keeps one address until the hour turns, so the browser reuses the image it downloaded, and lasts until 5 minutes past that turn. The upload link writes under `uploads/`, which nothing reads; at confirm the API copies the object inside the store to the key the read link serves, deletes the upload, reads the copy back (size, first bytes) to check it and deletes what is invalid.

Development, the integration tests and CI use **SeaweedFS** (`chrislusf/seaweedfs`, a fixed version, started with `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`) as a container beside Postgres, with a Docker volume. Code reaches both through one piece, `apps/api/src/files/storage/`, built on the AWS SDK with region `auto` and path-style addressing, which is what R2 and the emulator both accept. Configuration is `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` and the optional `S3_PUBLIC_ENDPOINT`, for when the address a browser reaches is not the one the API reaches. A worktree gets its own bucket name in `.env.local` ([0049](0049-per-worktree-isolation.md)); outside production the piece creates a missing bucket.

Without the variables the API boots and the piece fails, naming what is missing, so production keeps running until its bucket exists. `bun run files:check` uploads, reads and deletes a sample file in whatever storage the environment names.

## Consequences

- **Free egress and no São Paulo region.** R2 charges no egress, which keeps photo cost predictable (RNF-15), but its closest jurisdiction is the EU, so the first byte of a plan opens farther away than from a São Paulo bucket. Opening a plan on 4G is measured against RNF-11 when production is wired.
- **A signed link opens the file until it expires.** Anyone holding a read link can fetch the image for up to an hour and 5 minutes, which is why the link is short and handed only to someone with access to the site.
- **An upload after the confirm changes nothing that opens.** The upload link stays valid for its 5 minutes and cannot be revoked; whatever it writes in that time lands under `uploads/`, which nothing reads, so the production bucket needs a lifecycle rule expiring `uploads/` when it is wired. Each confirmed file costs one copy inside the store.
- **The emulator is not R2.** Behaviour both sides share is what the tests cover; anything R2-specific (CORS rules, whether it refuses an upload larger than signed) is checked against the real bucket.
- **The emulator's version is pinned in two places**, `docker-compose.yml` and `.github/workflows/ci.yml`.
- Dev buckets are not removed by `worktree:prune`; they live in the emulator's volume.

## Considered Options

- **S3 in São Paulo**: the closest region, but egress is billed and the cost of photos stops being predictable.
- **Tigris**: S3-compatible with free egress, a smaller operator than Cloudflare, which already hosts the web app.
- **The API relays each image**: simpler to secure, but every photo crosses the API machine twice and the machine is sized for small requests.
- **MinIO as the emulator**: its community repository is archived.
- **A local folder instead of an emulator**: the signed-link flow, the part most likely to break, would go untested until production.
