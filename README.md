# RepoPulse

**Turn your GitHub repository traffic into beautiful, embeddable README components.**

[![License: MIT](https://img.shields.io/badge/license-MIT-6ea8ff.svg)](#license)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000.svg)](https://nextjs.org)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](tsconfig.json)
[![Tests: Vitest + Playwright](https://img.shields.io/badge/tests-161%20unit%2Fintegration%20%C2%B7%2013%20e2e-34d399.svg)](#testing)

RepoPulse is an open-source, SaaS-style GitHub README analytics platform. Public cards work instantly in **guest mode** with real GitHub data — no login, no token, no deployment. Connect the read-only **GitHub App** and RepoPulse preserves repository views, clones, unique counts, referrers and popular content beyond GitHub's rolling 14-day window, then renders them as live SVG cards and a private analytics dashboard.

> **Killer feature:** Add one link to your GitHub README and display beautiful, automatically updated repository analytics — with lifetime traffic history after connecting your account.

![RepoPulse landing page](docs/screenshots/landing.png)

## What's inside

| Area                     | Highlights                                                                                                                                                                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Guest mode**           | Real public stats from the GitHub REST/GraphQL APIs: followers, stars, forks, languages, top repositories, Developer Impact Score, minimal profile, badges                                                                                                                           |
| **Connected mode**       | Read-only GitHub App (Administration: Read, Metadata: Read) collects traffic, clones, referrers and popular paths; lifetime history via idempotent daily upserts                                                                                                                     |
| **28 SVG components**    | The original 20 cards plus trending, most cloned, hidden gems, year in review, activity streak, discovery score, QR code and portfolio cards; all support 12 locales including RTL Arabic                                                                                            |
| **Organizations & RBAC** | Owner/admin/viewer roles per installation, member management, organization dashboards, read-only viewers, owner-only ownership changes and an audit trail                                                                                                                            |
| **Sync queue & archive** | Per-repository sync tasks with exponential backoff, dead-letter reporting and manual requeue, optional S3-compatible JSON snapshot archival and opt-in GraphQL discovery with REST fallback                                                                                          |
| **Public JSON API**      | Per-user revocable `rp_live_` bearer API keys (only hashes stored) and read-only `/api/v1` endpoints for account, installations, repositories and analytics                                                                                                                          |
| **15 themes**            | GitHub Dark/Light, Dracula, Cyberpunk, Nord, Monokai, Solarized, Tokyo Night, Catppuccin, Rose Pine, Midnight, Matrix, Neon, Minimal, High Contrast + custom hex overrides                                                                                                           |
| **Generator**            | Live SVG preview, every parameter, color pickers, size/radius, locales, number formatting, copy Markdown / HTML / direct URL, save presets to dashboard                                                                                                                              |
| **Dashboard**            | Range filters, KPI cards with period comparisons, Recharts traffic chart, top repos, traffic sources, popular content, repo detail pages, sync health/queue, organization dashboards, members, CSV export, privacy toggles, API keys, theme preference, disconnect, account deletion |
| **Accuracy**             | Exact lifetime views/clones; summed daily uniques always labeled **“Daily uniques (sum)”** — never presented as deduplicated lifetime people; history starts when collection starts                                                                                                  |
| **Security**             | Server-only credentials, strict Zod validation, XML escaping, SVG CSP, no scripts/external assets, webhook HMAC verification, ownership checks, same-origin mutations, rate limits, ETags, private repos never public                                                                |
| **Operations**           | Standalone collector + protected cron endpoint + GitHub Actions, overlap locks, bounded concurrency, persistent queue retries/backoff + dead letters, incremental batching, optional S3 archive, partial failure logs, health endpoint                                               |

## Screenshots

| Live component generator                     | Documentation (MDX)                |
| -------------------------------------------- | ---------------------------------- |
| ![Generator](docs/screenshots/generator.png) | ![Docs](docs/screenshots/docs.png) |

Connected cards rendered from the seeded demo database (every seeded card is clearly labeled **Demo data**):

| Overall analytics + lifetime traffic                | Traffic graph                                       | Repository card                                   |
| --------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------- |
| ![Stats demo card](docs/screenshots/card-stats.png) | ![Graph demo card](docs/screenshots/card-graph.png) | ![Repo demo card](docs/screenshots/card-repo.png) |

| Traffic overview                                        | Traffic sources                                             | Mobile landing                         |
| ------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------- |
| ![Traffic demo card](docs/screenshots/card-traffic.png) | ![Referrers demo card](docs/screenshots/card-referrers.png) | ![Mobile](docs/screenshots/mobile.png) |

## Quick start

### Try guest mode locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. No environment variables and no database are needed for guest cards, themes, badges, docs or the generator.

```markdown
[![RepoPulse](http://localhost:3000/api/stats?username=octocat&theme=github-dark&layout=detailed)](http://localhost:3000)
```

### Full stack with Docker (PostgreSQL + app)

```bash
cp .env.example .env.local     # optional for the app container; fill GitHub credentials when needed
docker compose up -d db        # PostgreSQL only, for `npm run dev`
# or
docker compose up -d --build   # database + production image (runs migrations on start)
```

### Enable connected analytics + dashboard

```bash
cp .env.example .env.local
docker compose up -d db
npm run db:deploy              # apply prisma/migrations
npm run db:seed                # optional: labeled demo data for `repopulse-demo`
npm run dev
```

1. Create a **GitHub OAuth App** for sign-in and set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `AUTH_SECRET`.
2. Create the **GitHub App** with read-only `Administration` + `Metadata` permissions, setup URL `/api/github/setup`, webhook URL `/api/webhooks/github`; set `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET`.
3. Sign in at `/signin`, install the App, press **Sync now** (or run `npm run sync`), then opt public repositories in from their detail page.

Full walkthroughs: [`docs/github-app.mdx`](content/docs/github-app.mdx) and [`docs/self-hosting.mdx`](content/docs/self-hosting.mdx), also rendered at `/docs`.

### Demo data

`npm run db:seed` creates the synthetic fixture login **`repopulse-demo`** with four demo repositories (one private) and 90 days of deterministic traffic. Every seeded snapshot is stored with `isDemo: true`; all cards for it render a visible **Demo data** pill/footer and never claim to be real analytics.

```text
/api/stats?username=repopulse-demo&layout=detailed&theme=github-dark
/api/graph?username=repopulse-demo&repo=pulse-ui&period=30
/api/repo?username=repopulse-demo&repo=pulse-ui&theme=dracula
/api/traffic?username=repopulse-demo&theme=tokyo-night
/api/referrers?username=repopulse-demo&repo=pulse-ui
/api/heatmap?username=repopulse-demo&period=30&theme=nord
```

The private demo repo (`internal-notes`) is visible only through private dashboard queries; public endpoints return the same neutral notice as for any non-opted-in repository.

## Environment variables

Guest mode works with zero configuration. Secrets are only read server-side.

| Variable                                                                                                                                         | Required for              | Description                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- | ----------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_APP_URL`                                                                                                                            | Links                     | Public origin used in generated Markdown/HTML. Unset → request host is used               |
| `DATABASE_URL`                                                                                                                                   | Connected mode, dashboard | PostgreSQL connection string                                                              |
| `AUTH_SECRET`                                                                                                                                    | Dashboard sign-in         | Random 32+ byte secret (`npx auth secret` / `openssl rand -base64 32`)                    |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`                                                                                                       | Dashboard sign-in         | GitHub OAuth App credentials (callback `/api/auth/callback/github`)                       |
| `GITHUB_TOKEN`                                                                                                                                   | Optional                  | Server-side token for public GitHub API (higher rate limit; GraphQL language byte counts) |
| `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_PRIVATE_KEY`                                                                                     | Connected traffic         | GitHub App credentials (literal `\n` escapes accepted in the PEM)                         |
| `GITHUB_WEBHOOK_SECRET`                                                                                                                          | Webhooks                  | Verifies `X-Hub-Signature-256`                                                            |
| `CRON_SECRET`                                                                                                                                    | Scheduler endpoint        | Bearer / `x-cron-secret` for `/api/cron/sync`                                             |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`                                                                                             | Optional                  | Shared cache + rate limits across serverless instances                                    |
| `SYNC_MAX_REPOS_PER_RUN` (50), `SYNC_CONCURRENCY` (3), `SYNC_MAX_ATTEMPTS` (3), `SYNC_QUEUE_BATCH` (25), `GITHUB_REQUEST_TIMEOUT_MS` (10000)     | Optional                  | Collector and queue tuning                                                                |
| `GITHUB_GRAPHQL_DISCOVERY`                                                                                                                       | Optional                  | Set to `true` to opt in to GraphQL org repository discovery (REST fallback)               |
| `ARCHIVE_S3_ENDPOINT`, `ARCHIVE_S3_BUCKET`, `ARCHIVE_S3_ACCESS_KEY_ID`, `ARCHIVE_S3_SECRET_ACCESS_KEY`, `ARCHIVE_S3_REGION`, `ARCHIVE_S3_PREFIX` | Optional                  | S3-compatible snapshot archive (daily JSON per repository)                                |

See [`.env.example`](.env.example) for the complete commented template. Never commit real secrets.

## GitHub App configuration

| Permission         | Access    | Why                                                                                   |
| ------------------ | --------- | ------------------------------------------------------------------------------------- |
| **Administration** | Read-only | Required by GitHub's `/traffic/*` endpoints (views, clones, referrers, popular paths) |
| **Metadata**       | Read-only | Mandatory for every GitHub App                                                        |

No contents, write, issues, PR or actions permissions are requested. Setup callback verifies installation ownership with the signed-in user's GitHub OAuth token (`GET /user/installations/{id}/repositories`) and refuses to steal an installation already linked to another account. Installation tokens are minted on demand from a short-lived RS256 App JWT and cached only in memory. Webhooks are HMAC-verified on the raw body before JSON parsing.

## Deployment

### Vercel

1. Import the repository into Vercel (Next.js 16, Node 20.9+ / 22+).
2. Provision PostgreSQL (Neon, Supabase, Vercel Postgres) and set the environment variables above.
3. Apply migrations once: `DATABASE_URL="…" npm run db:deploy`.
4. Point the GitHub OAuth App callback, GitHub App setup URL and webhook URL at the production domain.
5. Schedule collection:
   - **GitHub Actions** (recommended, included): `.github/workflows/sync-traffic.yml` runs `npm run sync` every 6 hours. Add secrets `DATABASE_URL`, `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_PRIVATE_KEY`.
   - **Vercel Cron** (`vercel.json`): daily `GET /api/cron/sync`; Vercel sends `Authorization: Bearer $CRON_SECRET`. Note Hobby plan cron/function limits (the route exports `maxDuration = 60`); use the standalone collector for larger or more frequent syncs.
6. Verify with `curl "https://your-domain/api/health"` and embed a card in a real GitHub README (GitHub's Camo proxy may cache images).

### Docker / self-hosting

`Dockerfile` builds a multi-stage Node 22 Alpine image; `docker-compose.yml` runs PostgreSQL 16 with a health check, waits for it, applies `prisma migrate deploy` and starts Next.js with a container health check on `/api/health`. Everything in the stack is open source and self-hostable.

## Architecture

```text
app/
  page.tsx, generator/, docs/[slug]/, signin/, dashboard/…
  api/
    stats/ traffic/ repo/ graph/ growth/ weekly/ heatmap/ badge/ top-repos/
    referrers/ popular/ compare/ languages/ stars/ impact/ profile/   ← public SVG cards
    themes/ health/                                                ← JSON
    github/setup/  webhooks/github/  cron/sync/                    ← operational
    installations/[id]/members/  installations/[id]/queue/  api-keys/  v1/  export/← authenticated dashboard APIs
    card-configs/  preferences/  account/  auth/[...nextauth]/
components/   landing/, generator/, dashboard/, docs/, site/, ui/, motion/
lib/
  github/     rest.ts (retries/backoff/rate limits), graphql.ts, app.ts (App JWT + installation tokens), discovery.ts (GraphQL + REST fallback), public.ts
  analytics/  aggregate.ts, sync.ts (collector + queue worker), snapshot.ts, queries.ts, organizations.ts, queue.ts, extras.ts, types.ts
  svg/        core.ts (themes + RTL mirroring), stats.ts, traffic.ts, lists.ts, badges.ts, extras.ts, errors.ts, http.ts (ETag/cache), route.ts
  archive/    s3.ts (optional SigV4 snapshot archive)
  access.ts (installation RBAC), api-keys.ts, public-api.ts (v1 helpers)
  security/   rate-limit.ts, webhook.ts, http.ts (same-origin/JSON guards), hash.ts
  themes.ts, params.ts (Zod), i18n.ts, format.ts, cache/, auth.ts, db.ts, env.ts
prisma/       schema.prisma, migrations/, seed.ts (explicitly labeled demo data)
scripts/      sync-traffic.ts (standalone collector)
content/docs/ 11 MDX documentation guides
tests/        unit/ (Vitest), integration/ (mocked GitHub + routes), e2e/ (Playwright)
```

### How rendering stays fast and safe

- **Collector and renderer are independent.** Image requests never trigger GitHub traffic calls. Connected cards read only pre-computed `PublicMetricSnapshot` rows; guest cards read a 10-minute cached public profile (optional Upstash Redis, in-flight coalescing).
- **Caching:** `public, max-age=600/900, s-maxage=3600, stale-while-revalidate=86400` plus weak ETags and `304 Not Modified`. Errors/notices use `no-store`.
- **SVG safety:** all text XML-escaped, hex colors strictly validated, numeric params clamped, no raw HTML/SVG accepted, no scripts/fonts/images/`foreignObject`, CSP header on SVG responses.
- **Privacy:** private repositories can never be opted in; disabling public analytics deletes the snapshot immediately; snapshot rendering only selects `isPublic && !isPrivate` repositories. Disconnect and account deletion remove stored history.
- **Sync correctness:** `DailyTraffic` unique key `(repositoryId, date)` with upserts; overlapping runs prevented by unique `lockKey` in `SyncJob`; stale locks recovered after 30 minutes; per-repo failures logged with partial status; referrers/paths replace one dated snapshot and are never summed across dates.

More detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Embeddable endpoints

All return `image/svg+xml; charset=utf-8` and share one validated parameter set.

| Endpoint                                                                      | Component                                                                                                                     |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `/api/stats`                                                                  | Overall stats (`layout=default\|compact\|detailed\|minimal`)                                                                  |
| `/api/traffic`                                                                | Lifetime traffic overview for all opted-in public repos                                                                       |
| `/api/repo?repo=NAME`                                                         | Repository card (connected traffic, public fallback)                                                                          |
| `/api/graph?chart=line\|bar&period=30`                                        | Traffic line / bar chart                                                                                                      |
| `/api/growth?period=30`                                                       | Period-over-period growth card                                                                                                |
| `/api/weekly`                                                                 | 7-day recap vs previous 7 days                                                                                                |
| `/api/heatmap?period=30&mode=auto\|calendar\|repos`                           | Calendar / per-repo intensity heatmap                                                                                         |
| `/api/badge?type=…`                                                           | `views`, `visitors`, `unique-views`, `clones`, `unique-clones`, `growth`, `milestone`, `stars`, `forks`, `followers`, `repos` |
| `/api/top-repos?metric=views\|clones\|stars\|forks`                           | Top repositories                                                                                                              |
| `/api/referrers`                                                              | Referring sites (latest 14-day snapshot)                                                                                      |
| `/api/popular`                                                                | Popular content paths (latest 14-day snapshot)                                                                                |
| `/api/compare?repos=a,b&metric=…`                                             | Repository comparison (2–6 repos)                                                                                             |
| `/api/heatmap`, `/api/languages`, `/api/stars`, `/api/impact`, `/api/profile` | Remaining components                                                                                                          |
| `/api/trending`                                                               | Trending repositories with 14-day sparklines (traffic or public fallback)                                                     |
| `/api/most-cloned`                                                            | Most cloned repositories with 30-day share                                                                                    |
| `/api/hidden-gems`                                                            | Low-star repositories with outsized traffic                                                                                   |
| `/api/year-review?year=2026`                                                  | Twelve-month review with best month, streak and top repository                                                                |
| `/api/streak`                                                                 | Current/longest traffic streaks and 14-day activity strip                                                                     |
| `/api/discovery?repo=NAME`                                                    | Transparent 0-100 repository discovery score and signal breakdown                                                             |
| `/api/qr?url=...`                                                             | Offline-generated QR code card for a profile, repository or custom HTTPS URL                                                  |
| `/api/portfolio`                                                              | Portfolio card with top projects, language mix and traffic                                                                    |
| `/api/themes`, `/api/health`                                                  | Theme registry, health/config status                                                                                          |

Query parameters: `username`, `repo`, `repos`, `theme`, `layout`, `period`, `year`, `url`, `title`, `label`, `show`, `hide`, `hide_border`, `bg_color`, `title_color`, `text_color`, `border_color`, `border_radius`, `locale` (`en es fr de pt hi ja zh ar ru ko tr`), `animation`, `icon`, `width`, `height`, `rank`, `format`, `chart`, `limit`, `metric`, `type`, `style`, `mode`. Full reference: [`content/docs/components.mdx`](content/docs/components.mdx).

Authenticated JSON APIs: `/api/installations`, `/api/installations/:id` (DELETE), `/api/installations/:id/sync`, `/api/installations/:id/members` (+ `/:memberId`), `/api/installations/:id/queue`, `/api/repositories/:id/privacy`, `/api/api-keys` (+ `/:id`), `/api/export`, `/api/card-configs` (+ `/:id`), `/api/preferences`, `/api/account` (DELETE). Operational: `/api/cron/sync`, `/api/webhooks/github`, `/api/github/setup`.

Public JSON API v1 (Authorization: `Bearer rp_live_...`): `GET /api/v1/me`, `GET /api/v1/installations`, `GET /api/v1/repositories`, `GET /api/v1/analytics?repo=owner/name&days=30`. Keys inherit your installation read access, are rate limited to 120 requests/minute and can be revoked from Settings.

## Testing

```bash
npm run typecheck     # tsc --noEmit, strict + noUncheckedIndexedAccess
npm run lint          # ESLint 9 flat config (eslint-config-next 16)
npm run test          # Vitest: unit + mocked integration tests
npm run build         # prisma generate && next build
npm run test:e2e      # Playwright end-to-end (see below)
```

Results from the completed implementation:

- **Vitest:** 15 test files, **161 tests passing** — themes, Zod param validation, aggregation math (growth, streaks, impact, milestones, buckets), formatting/localization, XML/SVG escaping & injection attempts, all 28 renderers across locales, themes and layouts, webhook HMAC verification, JWT signing, rate limiting, same-origin guards, sync merge/dedupe/concurrency helpers, queue retry/backoff and dead-letter transitions, S3 SigV4 archive signing and failure handling, GraphQL organization discovery with REST fallback, public route cache/ETag/error behavior, connected snapshot rendering, cron/webhook/auth guards.
- **Playwright:** **13 tests passing** — landing hero, real generator preview load/update, theme + component switching, clipboard copy, guest connected-state messaging, mobile menu & overflow, docs navigation/404, SVG API headers/ETag/304/errors/notices, health/themes JSON, operational endpoint protection.
- **Database verification:** initial Prisma migration and seed were applied to a live PostgreSQL 17 instance; dashboard queries (`getDashboardData`, `getRepositoryDetail`), CSV export, sanitized public snapshots, private-repo exclusion and connected/demo SVG endpoints were exercised against it.

Playwright browsers: run `npx playwright install chromium` once. Locally the tests can reuse an existing server with `E2E_BASE_URL=http://localhost:3000`; set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to use a specific Chromium binary.

Visual regression matrix: with a server running, `npm run visual:matrix` renders all 28 component endpoints for `MATRIX_THEMES` (default `github-dark,github-light,dracula`) into a contact sheet PNG plus a SHA-256 manifest under `docs/screenshots/matrix/`. Tune with `MATRIX_BASE_URL`, `MATRIX_USERNAME`, `MATRIX_THEMES`, `MATRIX_LOCALE`, `MATRIX_REPOS` and `MATRIX_OUT_DIR`.

CI: `.github/workflows/ci.yml` runs install, Prisma generate, typecheck, lint, unit/integration tests, production build and Playwright E2E.

## Known limitations

- **Lifetime uniques are not exact.** GitHub exposes per-day and rolling aggregate unique counts, not visitor identities. Summed daily uniques can double-count returning visitors and are always labeled “Daily uniques (sum)”.
- **History cannot be backfilled.** GitHub only returns the last 14 days; RepoPulse starts collecting when the first sync runs. Missed days beyond that window are unrecoverable.
- **Referrers/paths are rolling 14-day aggregates** from GitHub; the latest snapshot is shown and snapshots are never added together.
- **GitHub Camo caching** may delay README image updates regardless of `Cache-Control`; add a cache-busting query parameter or wait for Camo to refresh.
- **Public GitHub repo list is bounded** to 300 recently updated public repositories per username for guest aggregates (stars, forks, top repos, language fallback) to respect rate limits; GraphQL byte counts use the top 100 non-fork repositories by stars when a token is configured.
- **Rate limiting defaults to per-instance memory** unless Upstash Redis is configured. Public SVG bypass protection is intentionally generous because GitHub's Camo proxy shares egress IPs; rely on CDN caching and ETags for high-traffic READMEs.
- **Vercel Hobby limits:** cron frequency and the 60-second function duration cap large syncs; use the standalone collector in GitHub Actions (included) or split batches with `SYNC_MAX_REPOS_PER_RUN` / `SYNC_CONCURRENCY`.
- **Dashboard requires real GitHub OAuth and a GitHub App** for live installation flows; those external flows cannot be fully exercised in an offline test suite. Setup ownership verification, webhook signatures, locks and sync behavior are covered by mocked/unit tests and DB checks.
- **Demo seed data is synthetic** and is always rendered with a visible “Demo data” label; it must not be presented as real analytics.
- **Animations in README SVGs** are progressive enhancement only; test any renderer changes inside a real GitHub README.

## Recommended next improvements

- Visual regression snapshots for all 28 cards × 15 themes in CI.
- OpenAPI schema and SDKs for the `/api/v1` JSON API.
- Scoped API key permissions and write endpoints (currently read-only).
- Native GitHub OAuth organization/team role mapping.
- Traffic archival exports to Parquet or data-warehouse destinations.

## Documentation

All guides live in [`content/docs`](content/docs) and are rendered at `/docs`:

[Quick start](content/docs/quick-start.mdx) · [Components & endpoints](content/docs/components.mdx) · [Themes](content/docs/themes.mdx) · [API reference](content/docs/api.mdx) · [GitHub App setup](content/docs/github-app.mdx) · [Traffic collection & accuracy](content/docs/connected-analytics.mdx) · [Dashboard](content/docs/dashboard.mdx) · [Privacy & data](content/docs/privacy.mdx) · [Self-hosting & deployment](content/docs/self-hosting.mdx) · [Troubleshooting](content/docs/troubleshooting.mdx) · [Contributing](content/docs/contributing.mdx)

## Contributing

Contributions are welcome — see [`CONTRIBUTING.md`](CONTRIBUTING.md) and the [contributing guide](content/docs/contributing.mdx). Please report security issues privately.

## License

[MIT](LICENSE) © RepoPulse contributors. Not affiliated with GitHub, Inc.
