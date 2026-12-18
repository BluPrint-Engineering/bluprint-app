# BluPrint

Construction-site management. Engineers map site issues as pins over floor plans, grouped by unit and by discipline, and export reports for the crews.

React SPA + NestJS API in a Bun workspaces monorepo. Mobile-first, because the user is holding a phone inside an unfinished apartment.

## Getting started

Requires Bun and Node 24.9+ (the API runs on Node; Bun only runs the scripts).

```bash
cp .env.example .env   # fill in BETTER_AUTH_SECRET: openssl rand -base64 32
docker compose up -d --wait   # Postgres, the S3 emulator and Mailpit, once per session
bun install
bun run dev   # web on :5173, api on :3000
```

One `.env` at the repo root serves both apps; only `VITE_`-prefixed variables reach the browser.

`bun install` also wires up local git hooks (Lefthook): lint on commit, branch name + typecheck on push. A worktree needs its own `bun install` before its first commit. See [0045](docs/adr/0045-local-git-hooks-with-lefthook.md), [0062](docs/adr/0062-pre-push-runs-typecheck-only.md) and [0097](docs/adr/0097-git-hooks-run-the-lefthook-of-the-checkout-that-triggers-them.md).

## Commands

```bash
bun run test        # api Jest + web Vitest
bun run test:unit   # api only, no database needed
bun run test:int    # api only, boots against Postgres, the S3 emulator and Mailpit
bun run lint        # Biome everywhere except apps/api; ESLint + Prettier there
bun run typecheck   # also: build, lint:fix, format
bun run --filter @bluprint/api <script>              # one workspace; db:generate, db:migrate and db:seed live here
bun run --filter @bluprint/api test -- -t "<name>"   # single test; web uses bunx vitest run -t "<name>"
bun run --filter @bluprint/api mail:test -- --to <address>   # sends a sample email through MAIL_TRANSPORT and prints its messageId
```

Outside production, every email lands in Mailpit, which delivers nothing: its inbox is at http://localhost:8025. In production the image runs the same command as `node dist/mail/mail-test --to <address>`.

Every root script builds `packages/shared` first, because both apps consume it from `dist/`; run `bun run --filter @bluprint/shared build` once before a bare `bunx vitest` or `tsc` inside a workspace, or `@bluprint/shared` fails to resolve.

## Seeding a remote database

Two commands recreate a fixture and **delete every account and organization** first:

- `db:seed` is the local fixture. It is refused against a remote database.
- `db:seed:socios` is the partners' fixture: three test construtoras (Guilherme, Nicola and Luca), each with an admin, six employees with photos and the same four obras with floor plans, pins, comments and photos. It is the only one that runs against a remote database, and it writes its files through the app's storage (`S3_*`). Each run replaces everything the previous one created, files included.

Against a host other than localhost it stops before writing anything unless:

- `SEED_ALLOW_HOST` equals the `DATABASE_URL` hostname;
- each login's password passes the [password policy](docs/adr/0052-password-policy.md): `SEED_PASSWORD_GUILHERME`, `SEED_PASSWORD_NICOLA` and `SEED_PASSWORD_LUCA`, one per admin (`teste.<name>@bluprint.test`);
- `S3_ENDPOINT` is not this computer: the seed refuses it, so the files cannot land in the local emulator;
- the last migration applied to the database is the last one in your checkout, so seed from a clean checkout of the deployed commit, after its release finished.

The seed deletes every account, so run it only on a database that holds nothing else.

Keep the values in 1Password and give the 1Password CLI a file that holds only `op://` references, outside the repository:

```bash
# seed.env
DATABASE_URL=op://<vault>/<item>/<direct connection URL field>
SEED_ALLOW_HOST=op://<vault>/<item>/<hostname field>
SEED_PASSWORD_GUILHERME=op://<vault>/<item>/<password field>
SEED_PASSWORD_NICOLA=op://<vault>/<item>/<password field>
SEED_PASSWORD_LUCA=op://<vault>/<item>/<password field>
S3_ENDPOINT=op://<vault>/<item>/<endpoint field>
S3_BUCKET=op://<vault>/<item>/<bucket field>
S3_ACCESS_KEY_ID=op://<vault>/<item>/<access key field>
S3_SECRET_ACCESS_KEY=op://<vault>/<item>/<secret key field>
```

```bash
bun install
BETTER_AUTH_SECRET="$(openssl rand -base64 32)" op run --env-file=<path>/seed.env -- bun run --filter @bluprint/api db:seed:socios
```

`BETTER_AUTH_SECRET` only has to exist for the seed to boot: a throwaway value is enough, because the seed ends by deleting every session. `op run` hands the values to the seed process alone and masks them in its output.

## Production file storage

The Cloudflare account owner provisions production's R2 bucket, its CORS rule, its key and the API's `S3_*` secrets on Fly by running the wizard, which ends by checking the bucket:

```bash
bash scripts/r2-production/wizard.sh
```

Run it again to replace the key; it keeps what is already right. A change to the app's origins needs no new key: edit `scripts/r2-production/cors.json` and apply only the CORS rule, as [ARCHITECTURE.md, §4.2](docs/ARCHITECTURE.md#42-object-storage) shows, which also says what the wizard sets up.

## Production email

The Resend account owner creates the API's sending key and stores it in Fly as `RESEND_API_KEY` by running the wizard. Resend confirms the key can only send, the owner confirms it is restricted to `mail.bluprint.app.br`, and the wizard checks, just before writing, that Fly has no other secret waiting to deploy (a check, not an atomic guarantee), then checks that Fly saved and applied it to the API's machine:

```bash
bash scripts/resend-production/wizard.sh
```

Run it again to replace the key. The API reads the key when it starts, and writing it restarts the API's machine; the sending domain, its DNS records and its region are in [ARCHITECTURE.md, §6](docs/ARCHITECTURE.md#6-deployment--infrastructure).

## Project structure

```
apps/
├── web/              React SPA (Vite)
└── api/              NestJS API on Node; docs at /api/docs, drizzle/ the migrations
packages/shared/       Zod schemas and types both apps agree on; built to dist/ before anything else
docs/                  ARCHITECTURE.md, data-model.md, requisitos.md (pt-BR product spec), adr/, agents/
docker-compose.yml     local Postgres, S3 emulator (SeaweedFS) and Mailpit, shared by every worktree; creates the test database
CONTEXT.md             domain glossary
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full map and [`docs/adr/`](docs/adr/) for why each decision was made.

## Documentation

| You need | Open |
| --- | --- |
| A domain word (project, unit, discipline, effective role, General) and its pt-BR equivalent | [`CONTEXT.md`](CONTEXT.md) |
| Why something is the way it is, and what lost | [`docs/adr/`](docs/adr/) |
| Where a file belongs, the stack, naming, commits | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) |
| Why a table or column is shaped that way | [`docs/data-model.md`](docs/data-model.md) |
| The product spec (pt-BR, `RF-xxx`/`RNF-xx` ids) | [`docs/requisitos.md`](docs/requisitos.md) |

A decision, the architecture or the spec changes by pull request, in the same PR as the code it governs.

## License

All rights reserved. Public for reading only; no license is granted to use, copy, modify or distribute the code. See [LICENSE](LICENSE).
