# Architecture Overview

A map of the codebase: where things live and how they connect. The reasoning behind each choice lives in [`docs/adr/`](adr/), and each section links the decisions it rests on. A change to any of these changes by pull request, in the same PR as the code.

## 1. Project Structure

```
/
├── apps/
│   ├── web/              React SPA (Vite)
│   ├── api/              NestJS API on Node; openapi.ts + auth/openapi/auth.openapi.ts serve /api/docs, drizzle/ the migrations
│   └── e2e/              Playwright, run through the root `e2e` script
├── packages/shared/      Zod schemas and types both apps agree on; built to dist/ before anything else
├── docs/                 ARCHITECTURE.md, data-model.md, requisitos.md (pt-BR product spec), adr/, agents/
├── .github/              CI and deploy workflows, PR template
├── scripts/              repo tooling: worktree setup, git hook install, r2-production/ (the wizard that provisions production storage)
├── CONTEXT.md            domain glossary
├── docker-compose.yml    local Postgres, S3 emulator and Mailpit, shared by every worktree; creates the test database
├── Dockerfile            API image (.dockerignore keeps the web app out)
└── fly.toml              Fly config for the API
```

A Bun workspaces monorepo; Bun runs scripts, the API runs on Node ([0001](adr/0001-bun-workspaces-node-runtime.md)).

A screen's parent GitHub issue holds its full spec and handoff; its prototypes live in versioned folders of [bluprint-prototypes](https://github.com/BluPrint-Engineering/bluprint-prototypes), linked from the screen epic and from each ticket ([0088](adr/0088-prototypes-live-in-a-versioned-prototypes-repository.md)); implementation sub-issues hold only their slice ([0076](adr/0076-screen-specs-live-as-issue-artifacts.md)). These are high-fidelity references to rebuild in `apps/web`, never production code to import. `.claude/skills/bluprint-design/` holds the design system and the bundle/publish script; screen sources and generated output stay in temporary directories. Reading and versioning artifacts: [`agents/issue-tracker.md`](agents/issue-tracker.md).

### `apps/web/functions`

The Cloudflare Pages Function that answers `/api/*` in production: `api/[[path]].ts` is the Pages entry, `proxyToApi.ts` the handler beside its test, with a `tsconfig.json` of its own for the Workers types ([0066](adr/0066-api-only-answers-the-pages-proxy.md)).

### `apps/web/src`

```
routes/          TanStack Router file-based route tree, one folder per route: <segment>/route.tsx + route.<subject>.test.tsx per subject
features/<x>/    everything that belongs to ONE feature: api.ts (api/<subject>.ts once large), what its pages share in a folder per subject; barrel at the root
features/<x>/<Page>/  one page: <Page>.tsx, its test, and what only that page uses
components/ui/   shadcn/ui, added by the CLI then adjusted to the design system's tokens
components/      reusable components used by 2+ features
lib/             stateful or talks to the world: HTTP client, the app factory (QueryClient + router), cn()
utils/           pure functions, no state or I/O
styles/          globals.css: Tailwind and theme tokens
```

- **A route file is thin**: `validateSearch`, `loader`, `beforeLoad` (auth guard) and `errorComponent` live there; rendering is imported from `features/`. `routes/` includes `__root.tsx` and layout routes, whose UI, when they have one, comes from `features/` too. A route with children keeps its `route.tsx` in the same folder as them; `index.tsx` is only ever an index route ([0053](adr/0053-folder-per-page-and-per-route.md)).
- **No product route lives at `/`**: it redirects to `/projects` and stays free for a future landing page. Every screen after login sits under the `_authenticated` layout, which draws the header with the account menu.
- **A file climbs one level only when a second consumer needs it**: from `features/<x>/<Page>/` to the feature when a second page does, and from there to `components/` when a second feature does, never before; that is what keeps everything in `components/` reusable by definition. Within a feature, sharing is by subject first: what two pages share about one subject goes in that subject's folder (`features/<x>/typologies/`), and `features/<x>/components/` keeps only generic pieces no subject owns.
- **A folder holds one subject**: inside `features/<x>/` and inside a page folder, a subject with two or more files gets its own subfolder, code and its tests together (`features/structure/typologies/`, `StructureWizard/steps/`). A lone file stays where its one consumer is. A component with distinct responsibilities, or a function above the size limits, splits into files of its own, one component per file.
- **API calls and TanStack Query hooks** live in `features/<x>/api.ts`, using `queryOptions` and `apiFetch` from `src/lib/api.ts`. Once `api.ts` outgrows the size limit it becomes `api/<subject>.ts`, one file per subject and no barrel; importers name the subject file. A route's tests are named after the subject they cover (`route.typologies.test.tsx`), one file per subject; a route with a single subject keeps `route.test.tsx`.
- **A type or schema moves to `packages/shared` when the web app and the API must agree on it** (a request/response contract, a domain enum). A form's validation schema stays in its feature.
- `index.html` is the entry point Vite processes, not a static asset.

### `apps/api/src`

```
main.ts          creates the Nest app, applies configureApp, opens the port
app.ts           configureApp(app) + nestApplicationOptions: prefix, helmet, CORS, validation pipe,
                 serializer, error filter; tests use both, so no contract only holds in production
app.module.ts    root module: ConfigModule (env validated at boot), ClsModule (transactions) and domain modules
openapi.ts       builds and serves the OpenAPI document at /api/docs, merging auth/openapi/auth.openapi.ts by hand
auth/            Better Auth instance, the module that mounts it, its hand-written OpenAPI paths in openapi/, its generated tables;
                 password-policy/, password-reset/ (the reset link's Better Auth options and its email) and change-password/ (the Better Auth options for changing the password) beside them
<domain>/        one module per domain: controller, service, repository, module, entity, dto/
common/          cross-cutting filters, pipes, guards, interceptors; problems/ holds the error contract
proxy-gate/      the Express middleware that refuses anything not sent by the Pages proxy ([0066](adr/0066-api-only-answers-the-pages-proxy.md))
people/          the organization's people under /organization/people: the list, a person's page, default role, make admin, remove;
                 writes the organization membership through members/, which owns that table
team-additions/  Adicionar pessoas for people already in the organization, under /organization/team-additions: the search by name
                 or exact e-mail, the projects the caller may mark, and the batch that puts people on project teams as added by the caller
projects/new-projects/  what the batch makes new to the person until they open it: `isNew` and its place first in the default
                 order (new-since.ts), and the notice under /me/new-projects
files/           a project's stored files: upload link, confirm, read redirect, and what plans and pins require of them;
                 storage/ is the one piece that talks to object storage (S3 API): signed links, size, first bytes, copy, delete ([0100](adr/0100-object-storage-r2-direct-upload-and-seaweedfs-emulator.md))
mail/            the one piece that sends email: MailService, and in transports/ Resend (production), Mailpit (development)
                 and memory (tests), picked by MAIL_TRANSPORT ([0102](adr/0102-mail-through-resend-over-http-mailpit-outside-production.md));
                 mail-test.ts is the mail:test command, which sends a sample through it
db/              DatabaseModule: pool, Drizzle instance, the entity barrel, shared columns, boot connection check
lib/             stateful or talks to the world: env schema, clients
utils/           pure functions, no state or I/O
```

- **The module is the unit of organization, not the layer**: `controllers/` and `services/` at the root spread one domain over three places.
- **A responsibility inside a domain gets a subfolder once it has two or more files**, code and its tests together (`auth/password-policy/`); a lone file stays at the domain root. The domain's controller, service, repository and module stay at the root. A helper one domain uses belongs in that domain, not in `utils/`. A domain that serves several subjects with their own controller, service and repository (`structure/`, `disciplines/`) moves each secondary subject, with its `dto/`, into a subfolder (`structure/rooms/`, `structure/typologies/`), and the module lists them; the primary controller stays at the root.
- **Controller** declares the route, validates input through a DTO and calls the service. **Service** holds business logic and never touches Express. **Repository** holds all database access as an injectable class reading the current transaction from CLS, so a `@Transactional()` service method puts every repository call in one transaction ([0051](adr/0051-transaction-aware-repositories-via-cls.md)). `DatabaseModule` is `@Global()`, exports Drizzle under the `DATABASE` token and checks the connection at boot ([0006](adr/0006-database-check-at-boot.md)).
- **Contracts**: request DTOs wrap shared schemas ([0003](adr/0003-shared-zod-via-nestjs-zod.md)); every route declares a response DTO ([0004](adr/0004-response-dto-on-every-route.md)); every error is RFC 9457 problem details with a stable `code`, thrown as `ProblemException` ([0047](adr/0047-errors-are-rfc-9457-problem-details.md)). Conventions and gotchas: `.claude/rules/api.md`.
- **`lib/` vs `utils/`**: `lib/` *is* something (state or I/O), `utils/` is pure and testable without mocks. Only what another module injects becomes `@Injectable()`.

### `packages/shared/src`

One folder per domain with its `index.ts` (`health/`, `projects/`) and one file per contract, named after the DTO that consumes it minus `.dto` (`health/health-query.ts` backs `apps/api/src/health/dto/health-query.dto.ts`). What crosses domains sits at the root (`roles.ts`). Never a folder per kind (`requests/`, `responses/`). Every consumer imports from `@bluprint/shared`, so moving a file inside the package changes no import outside it.

**Size limits** (Biome for web, shared and e2e; ESLint for the API), as errors: code 300 lines per file and 80 per function; tests, test helpers and e2e 500 lines per file with no per-function limit; blank lines skipped. A file that grows past them splits by subject, never by arbitrary halves.

## 2. High-Level System Diagram

```mermaid
flowchart LR
  user[Phone or desktop browser] -->|":5173, one origin"| web[Web app]
  web -->|"relative /api/*, Vite proxy in dev, Pages Function in production"| api[NestJS API]
  api --> auth[Better Auth module]
  api --> pg[(PostgreSQL)]
  auth --> pg
  api -->|signed links| s3[(Object storage: R2, SeaweedFS locally)]
```

The browser only ever sees one origin, so the session cookie is first-party ([0009](adr/0009-single-origin-api-prefix-and-proxy.md)). The API mounts everything under `/api`; `apiFetch` adds the prefix, so its callers pass `/health`, while the OpenAPI document and integration tests use `/api/health`.

## 3. Core Components

### 3.1 Web (`apps/web`)

The interface for engineers in the field (phone) and in the office (desktop), mobile-first ([0037](adr/0037-mobile-first-web-app.md)).

| Concern | Choice |
| --- | --- |
| Framework | React + Vite + Tailwind v4 (`@tailwindcss/vite`) |
| Routing / data | TanStack Router · TanStack Query v5 |
| Forms | React Hook Form + Zod v4 |
| UI | shadcn/ui over Radix (vaul for the drawer) · lucide-react |
| PDF plans | pdf.js legacy build, loaded only by the plan upload route: the chosen page becomes a PNG of up to 4096 px on the long side in the browser, and the PDF never leaves the device. Its wasm image decoders (JBIG2 and CCITT fax, JPEG 2000) and the Symbol and Dingbats fonts ship as assets of that route, so a scanned page draws too. It needs Safari 18, so an iPhone or iPad on iOS 17 or older, or a Mac on Safari 17 or older, picks images only |

### 3.2 API (`apps/api`)

Serves the web app's contracts, enforces authentication and per-project authorization, and owns the database.

| Concern | Choice |
| --- | --- |
| Framework | NestJS, Express adapter ([0002](adr/0002-nestjs-over-hono.md)) |
| Validation | Zod v4 from `packages/shared` via `nestjs-zod` ([0003](adr/0003-shared-zod-via-nestjs-zod.md)) |
| ORM | Drizzle with `node-postgres`; transactions via `@nestjs-cls/transactional` ([0051](adr/0051-transaction-aware-repositories-via-cls.md)) |
| Auth | Better Auth, self-hosted ([0010](adr/0010-self-hosted-better-auth.md)) |
| API docs | OpenAPI via `@nestjs/swagger`, served at `/api/docs` ([0046](adr/0046-openapi-via-nestjs-swagger.md)) |

### 3.3 Shared (`packages/shared`)

The Zod schemas and types both apps validate against. TypeScript everywhere, strict base `tsconfig` (`apps/api` leaves it for decorators). React/Vite/Tailwind, TanStack, React Hook Form, shadcn/ui and Drizzle have no rejected alternative worth recording: they are the ecosystem default for their role.

## 4. Data Stores

### 4.1 PostgreSQL

Primary database, each table a `<name>.entity.ts` in the feature that owns it, listed for Drizzle and `drizzle-kit` by the barrel `apps/api/src/db/schema.ts`; migrations in `apps/api/drizzle/`. Migrated tables: Better Auth's `user`, `session`, `account`, `verification` ([0013](adr/0013-better-auth-tables-are-generated.md)) plus `organization`, `member`, `license`, `project`, `project_member`, `project_use`, `location`, `discipline`, `location_discipline`, `typology`, `typology_room`, `room`, `dropped_room`, `contractor`, `contractor_discipline`, `spent_location`, `tutorial_seen`, `stored_file`, `invitation`, `invitation_project`, `plan`. The designed model and its reasoning: [`data-model.md`](data-model.md). Production on Neon, AWS São Paulo, over the direct connection string; local container in development ([0059](adr/0059-first-deploy-neon-fly-pages.md)).

### 4.2 Object storage

Plan images and pin photos, behind the S3 API: Cloudflare R2 (EU) in production, SeaweedFS in the compose file, CI and the integration tests ([0100](adr/0100-object-storage-r2-direct-upload-and-seaweedfs-emulator.md)). The browser uploads and reads through signed links; `apps/api/src/files/storage/` is the only runtime code that talks to the store (the operator tools in `scripts/r2-production/` also reach production's bucket), and `bun run files:check` proves a store works. Each file is a `stored_file` row, `pending` until the API checks what arrived and `ready` after ([`data-model.md` §7](data-model.md#7-files)). Without `S3_*` the API boots and the piece fails naming them. The profile photo is not a `stored_file`: see [0104](adr/0104-the-profile-photo-lives-on-the-account-outside-stored-file.md).

Production's bucket is `bluprint`, in the EU jurisdiction, reached at `https://<ACCOUNT_ID>.eu.r2.cloudflarestorage.com`. Its CORS rule, `scripts/r2-production/cors.json`, lets only the app's origin, `https://bluprint.app.br`, GET and PUT; its key reaches that bucket alone and lives only in Fly's `S3_*` secrets. The Cloudflare account owner provisions all of it with `bash scripts/r2-production/wizard.sh`, which ends by running `files:check`, `cors-check.ts` (the preflights) and `size-probe.ts` (whether R2 refuses an upload larger than its signed size) against production; it validates the key with `files:check` before Fly gets it, and replaces the bucket's CORS rules only when they differ from `cors.json` and the owner agrees. A new app origin goes into `cors.json`, then `apps/web/node_modules/.bin/wrangler r2 bucket cors set bluprint --file scripts/r2-production/cors.json --jurisdiction eu` applies it and `cors-check.ts`, with `S3_ENDPOINT` and `S3_BUCKET` set, proves it.

## 5. External Integrations / APIs

Email goes out through Resend: in production `apps/api/src/mail/` calls its API over HTTP with an idempotency key the caller builds, from `mail.bluprint.app.br`; development sends to Mailpit and tests keep messages in memory ([0102](adr/0102-mail-through-resend-over-http-mailpit-outside-production.md)). Without `RESEND_API_KEY` the API boots and each send fails as not configured. Better Auth is a library inside the API, not a service. The hosting providers are in §6.

## 6. Deployment & Infrastructure

- **Hosts** ([0059](adr/0059-first-deploy-neon-fly-pages.md)): the API on Fly.io (`bluprint-api`, region `gru`), the web app on Cloudflare Pages (`bluprint`, at `https://bluprint.app.br`), whose Function proxies `/api/*` to the API so the browser sees one origin ([0009](adr/0009-single-origin-api-prefix-and-proxy.md)) and only that proxy gets through ([0066](adr/0066-api-only-answers-the-pages-proxy.md)); Postgres on Neon (§4.1); files on Cloudflare R2, whose key Fly holds as the four `S3_*` secrets (§4.2). Fly's `CORS_ORIGIN`, `BETTER_AUTH_URL` and `APP_URL` all hold the app's address. `https://bluprint.pages.dev`, the project's first address, still serves the same build without redirecting, and signing in there fails because the API accepts only `https://bluprint.app.br`. Accounts are on the company email.
- **Domain and DNS**: `bluprint.app.br` is registered at Registro.br, which only delegates it; its DNS is a Cloudflare zone on the free plan, in the same account as the Pages project, because Pages attaches an apex domain only when its zone is in that account. The zone keeps the three records Registro.br's DNS served, a null MX, SPF `-all` and DMARC `p=reject`, which say the domain neither sends nor receives email; the apex is a proxied CNAME to `bluprint.pages.dev`, which Pages created when the domain was attached to the project, and the sending records under `mail.bluprint.app.br` sit beside them (Email, below). Cloudflare signs the zone with DNSSEC and its DS record is registered at Registro.br, which replaced the automatic key Registro.br's DNS had.
- **API image**: a multi-stage `Dockerfile` (Bun builds, Node 24 alpine runs `node dist/main`); `node dist/db/migrate` applies the migrations with Drizzle's programmatic migrator, so `drizzle-kit` stays a dev dependency; it retries only its first database connection, up to five attempts with growing backoff (about 105 s at worst, under Fly's 5 min `release_command` timeout), and fails at once on any error the server answers, such as a wrong password, a missing database or a failing migration. `fly.toml` is the Fly config: `release_command` runs the migrations before each release, the health check hits `GET /api/health`, and the machine scales to zero as a temporary exception to [0016](adr/0016-api-is-a-long-lived-process.md), until the first outside user ([0059](adr/0059-first-deploy-neon-fly-pages.md)). Secrets are set on the host, never in the file.
- **CI**: GitHub Actions running the root scripts ([0018](adr/0018-ci-runs-root-scripts.md)) in parallel `static`, `test-api`, `test-web` and `e2e` jobs, behind a fan-in `ci` job that is the required check ([0061](adr/0061-ci-runs-as-parallel-jobs-behind-a-fan-in-ci.md), [0091](adr/0091-test-splits-into-test-api-and-test-web.md)). `test-api` and `e2e` each get their own Postgres, SeaweedFS and Mailpit service containers, pulled from Docker Hub signed in with the `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` secrets (a Repo Public Read-only token), because Docker Hub rate-limits anonymous pulls per IP and hosted runners share IPs; a service image added from Docker Hub takes the same `credentials`. `test-web` needs none and runs as three Vitest shards ([0094](adr/0094-test-web-runs-as-three-vitest-shards.md)). `e2e` runs as Playwright shards (`bun run e2e --shard=<n>/<total>`), each with its own services and its own run of the `setup` project. The `e2e-shards` job sizes that matrix first: it reads the test count from `playwright test --list` and opens one shard per 60 tests, up to 8 (`TESTS_PER_SHARD` and `MAX_SHARDS` in `ci.yml`), so new tests add shards without an edit to the workflow; past 480 tests it warns and each shard takes more than 60. That keeps the test count per shard near 60, not its duration: Playwright splits the tests by count, so a shard's time still moves with how long its tests take and with the runner's speed. `ci` needs `e2e-shards` too, so a failed count turns it red. A push to `main` runs the same jobs as a pull request ([0090](adr/0090-ci-runs-every-job-on-a-push-to-main-and-deploy-waits-for-all.md)); `e2e` runs in the Playwright container image ([0065](adr/0065-e2e-runs-in-the-playwright-container-image.md)).
- **Deploy**: `deploy.yml` runs on `workflow_run` after CI finishes on a push to `main`, on the commit CI approved, one deploy at a time. One `deploy` job first checks that commit is still the tip of `main` and otherwise deploys nothing, so a re-run of an older run never deploys over a newer one and a rollback is a revert commit ([0090](adr/0090-ci-runs-every-job-on-a-push-to-main-and-deploy-waits-for-all.md)); then it builds the web app, runs `flyctl deploy` (migrations as the release command) and, if that succeeded, `wrangler pages deploy`. Secrets sit on the host that reads them; for the deploy, GitHub only holds `FLY_API_TOKEN`, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` ([0059](adr/0059-first-deploy-neon-fly-pages.md)).
- **Email**: Resend is production's email provider (§5), on the company email's account; the first real send is the `mail:test` script (#510). Resend sends from `mail.bluprint.app.br` in São Paulo (`sa-east-1`), the only domain it verified, and the root domain keeps its no-email records. The sending records sit in the `bluprint.app.br` Cloudflare zone, copied from Resend's domain page: a DKIM TXT at `resend._domainkey.mail`; two CNAMEs that point at Resend's servers and must stay DNS only, never proxied, `send.mail` (the return path, whose target publishes its MX and SPF) and `rsend.mail`; and a DMARC TXT at `_dmarc.mail` with `p=none`, which takes precedence over the root's `p=reject` for this subdomain and only observes until real sends show SPF, DKIM and DMARC passing. The key lives only in Fly's `RESEND_API_KEY`, written by the account owner with `bash scripts/resend-production/wizard.sh`: Resend confirms the key can only send, the owner confirms that key, under a name new to each run, is restricted to `mail.bluprint.app.br`, and the wizard checks, just before writing, that Fly has no other secret waiting to deploy (a check, not an atomic guarantee), then checks that Fly saved and applied it to the API's machine. The free plan sends 100 emails a day and 3,000 a month.
- **Runtime floor**: Node 24.9+ for the API ([0014](adr/0014-node-24-9-floor.md)).
- **Monitoring & logging**: not yet.

## 7. Security Considerations

- **Authentication**: email and password through Better Auth; `httpOnly`, `SameSite=Lax` session cookie that ends after 8 hours without use ([0077](adr/0077-sessions-end-after-8-hours-without-use.md), mounted as in [0010](adr/0010-self-hosted-better-auth.md)). Nobody signs up alone: the sign-up route answers 404, and accounts are created on the server ([0011](adr/0011-self-signup-is-scaffolding.md)).
- **Authorization**: a global `AuthGuard` protects every route; `@AllowAnonymous()` opts one out, and only `health` and the invitation link's `POST /invitations/lookup` and `POST /invitations/sign-up` do. Roles are read from the project membership ([0022](adr/0022-roles-live-on-project-membership.md)); response DTOs strip fields outside the contract ([0004](adr/0004-response-dto-on-every-route.md)).
- **Defenses**: `helmet`; `trustedOrigins` against CSRF on Better Auth's routes, and `SameOriginGuard` on `POST /invitations/sign-up`, which signs a person in outside them; Better Auth's rate limit written out as 5 sign-in attempts per minute per IP, keyed on the `X-Client-IP` the Pages proxy sets, behind the `PROXY_SECRET` gate that only lets that proxy through ([0066](adr/0066-api-only-answers-the-pages-proxy.md)); `BETTER_AUTH_SECRET` required by `envSchema`, so the API refuses to boot without it, and `PROXY_SECRET` too when `NODE_ENV=production`.
- **Platform admin** never sees project content ([0021](adr/0021-platform-admin-sees-only-metadata.md)).
- **API docs** (`/api/docs`) are on by default in development and off in production, via `API_DOCS_ENABLED` ([0046](adr/0046-openapi-via-nestjs-swagger.md)).

## 8. Development & Testing Environment

- **Setup**: `docker compose up -d --wait` (Postgres, the SeaweedFS emulator and Mailpit, whose inbox is at `http://localhost:8025`), then `bun run --filter @bluprint/api db:migrate` and, optionally, `db:seed` for a database with sample data. Then `bun run dev` (web :5173, API :3000). One `.env` at the root serves both apps.
- **Worktrees** ([0049](adr/0049-per-worktree-isolation.md)): a `SessionStart` hook runs `bun run worktree:setup` the first time a session opens in a linked worktree outside `~/.no-mistakes/worktrees/` (pipeline checkouts have no `.env` to copy), giving it its own ports and `bluprint_wt_*` databases in a git-ignored `.env.local`; `bun run worktree:prune` drops the databases of a worktree that's gone. Cookies aren't port-scoped, so testing more than one worktree by hand needs a separate browser profile per worktree.
- **Tests**: Vitest + Testing Library in web; Jest + Supertest in the API ([0007](adr/0007-jest-for-api-vitest-for-web.md)). In the API, `*.spec.ts` is unit-only (no database, no HTTP; mock the injected dependency, never Drizzle's query-builder chain) and `*.int-spec.ts` boots the real `AppModule` against Postgres (the int-specs under `files/` also need the S3 emulator, and `mail/mailpit.int-spec.ts` needs Mailpit). `test:unit` never needs the containers.
- **End-to-end**: `apps/e2e`, Playwright against the built app on `iPhone 13` (WebKit) and `Desktop Chrome`, its own `bluprint_e2e` database and ports ([0050](adr/0050-playwright-for-end-to-end.md)). Its API sends through Mailpit, and `apps/e2e/mailbox.ts` reads what arrived: `waitForMessage(address)`, `linkIn(message)` and `clearMailbox(address)`. Every worktree shares one inbox, so each test sends to an address of its own, with a UUID, and never empties the whole inbox; Mailpit keeps the newest 500 messages. `bun run e2e` builds first, prepares the database (`prepare-database.ts`, since Playwright starts its servers before its own `globalSetup` would run), then runs Playwright; running `playwright test` directly skips that preparation. CI publishes the HTML report, with screenshots of failures only, as one `playwright-report-<n>` artifact per shard, and a test that passes only on retry fails the run ([0092](adr/0092-e2e-screenshots-only-on-failure-and-a-flaky-test-fails-ci.md)); `E2E_VIDEO=1` records every test. A PR's screenshots come from the `verify` skill's driver instead ([0075](adr/0075-pr-captures-from-the-verify-skill.md)).
- **What each layer proves** (#274): an `*.int-spec.ts` owns what the API stores and refuses; every refusal checks the status and the problem `code`, and a validation refusal checks which input it names. A web route test owns each state of a screen and the message for each error code. An e2e test owns one user flow end to end against the real API, plus what jsdom cannot do: session cookies and redirects, scroll loading, hash scrolling, real tabs and storage, and focus after a menu closes. An e2e test never repeats a case that a route test and an int-spec already prove together. Pixel positions belong to the `verify` captures, response time to observability (#184), and no test builds data only to be large.
- **Migrations**: `drizzle-kit migrate` only reads `DATABASE_URL`. After pulling a new migration, run it against `DATABASE_URL_TEST` too, or `test:int` fails with `relation ... does not exist` while CI is green.
- **Lint/format**: Biome in web and shared; ESLint + Prettier in the API ([0008](adr/0008-eslint-in-api-biome-elsewhere.md)).
- **Naming**: PascalCase for React component files, named after their export (`StatCard.tsx`); camelCase for everything else, feature folders included (`features/adminDashboard/`). Three tool-imposed exceptions: `components/ui/` is kebab-case (shadcn CLI), `functions/api/[[path]].ts` follows Cloudflare Pages routing syntax, and `routes/` follows TanStack Router syntax (a folder per segment, `$projectId/` for a parameter, `route.tsx` for the route itself and `index.tsx` for an index route).
- **Commits**: Conventional Commits in the imperative, `type(scope): subject`. Scope is the workspace (`api`, `web`, `shared`), omitted for repo-wide changes. Types in use: `feat`, `fix`, `docs`, `refactor`, `chore`, `test`, `ci`. The body explains why, not what. A `commit-msg` git hook enforces the type list ([0045](adr/0045-local-git-hooks-with-lefthook.md)); adding a type means updating both this line and `lefthook.yml`'s `COMMIT_TYPES`.
- **Branches**: `type/[issue-]slug`, same types as commits (`feat/66-agent-guardrails`, `chore/worktree-cleanup`). `main` is exempt, and `inf/slug` is reserved for the branches Infinitary creates for its tasks ([0096](adr/0096-infinitary-task-branches-pass-the-branch-name-check.md)). A `pre-push` hook enforces the pattern ([0048](adr/0048-hooks-enforce-agent-guardrails.md)), sharing `lefthook.yml`'s `COMMIT_TYPES` with the commit-msg check above.
- **Local git hooks**: Lefthook ([0045](adr/0045-local-git-hooks-with-lefthook.md)), installed by `bun install`. Each checkout runs the lefthook in its own `node_modules`, so a worktree needs `bun install` before its first commit ([0097](adr/0097-git-hooks-run-the-lefthook-of-the-checkout-that-triggers-them.md)). Lint on commit (staged files only), branch name + typecheck on push; tests run in the no-mistakes pipeline and CI ([0062](adr/0062-pre-push-runs-typecheck-only.md)). CI ([0018](adr/0018-ci-runs-root-scripts.md)) is still the real gate; a Claude Code hook blocks agents from `--no-verify`/`LEFTHOOK=0` ([0048](adr/0048-hooks-enforce-agent-guardrails.md)), a human still can.
- **Errors in the UI**: the API answers problem details in English; `apiFetch` throws an `ApiError` carrying them, and a screen maps `problem.code` to pt-BR, never `detail` ([0047](adr/0047-errors-are-rfc-9457-problem-details.md)).

## 9. Future Considerations / Roadmap

- **Rendering plans with pins**: decided in the plan epic (#7/#8), with real plans and volume in hand; expect ~100–300 pins per plan, not thousands.
- **Plan upload**: direct to storage or through the API. Same epic; a PDF already becomes a PNG on the device (§3.1).

## 10. Project Identification

- **Project**: BluPrint
- **Repository**: https://github.com/BluPrint-Engineering/bluprint-app

## 11. Glossary

See [`CONTEXT.md`](../CONTEXT.md).
