# RepoPulse Architecture

RepoPulse is a single Next.js (App Router) TypeScript application that renders embeddable
GitHub analytics cards as static SVG images and, for repository owners who connect a GitHub
App, preserves repository traffic history beyond GitHub's rolling 14-day window.

## 1. Product modes

| Capability                                   | Guest mode                   | Connected mode                             |
| -------------------------------------------- | ---------------------------- | ------------------------------------------ |
| Generate and copy README links               | Yes                          | Yes                                        |
| Followers, stars, forks, public repos        | Yes — live public GitHub API | Yes                                        |
| Languages, top repositories, impact score    | Yes — live public GitHub API | Yes                                        |
| Badges for public metrics                    | Yes                          | Yes                                        |
| Views, clones, unique counts                 | No — never fabricated        | Yes, for opted-in public repositories only |
| Historical traffic, graphs, growth, streaks  | No                           | Yes                                        |
| Referring sites and popular content          | No                           | Yes (latest 14-day window from GitHub)     |
| Private repository analytics in public cards | Never                        | Never                                      |

**Guest mode** reads the GitHub REST API (and the GraphQL API when `GITHUB_TOKEN` is set) on
demand. Results are cached in-process (and optionally in Upstash Redis) and served with
CDN-friendly cache headers.

**Connected mode** requires a GitHub App installation with read-only **Administration** access
(GitHub's traffic endpoints require it). A background collector fetches GitHub's rolling
14-day data on a schedule and **upserts by repository and calendar date**, so the same day is
never double counted. Public cards read only sanitized, pre-computed rows from
`PublicMetricSnapshot` — never tokens and never raw GitHub responses.

## 2. System overview

```
Developer README ──► GitHub Camo proxy ──► GET /api/<component>  (public, no auth)
                                                │
                     ┌──────────────────────────┴───────────────────────────┐
                     │                                                      │
             Public GitHub data                                  PublicMetricSnapshot
          (guest stats, badges, lists)                       (opted-in connected repositories)
                     │                                                      │
             GitHub REST / GraphQL                      PostgreSQL ◄── Sync collector
                                                              ▲              │
                                                              │       GitHub App (JWT →
                              Dashboard (Auth.js session) ────┘        installation token)
                                                                             │
                                                                    GitHub Traffic API
```

The **collector and renderer are independent**. An image request never triggers traffic
collection. GitHub can cache proxied images and traffic endpoints need installation
credentials, so collection happens only in:

1. `npm run sync` (`scripts/sync-traffic.ts`) — standalone collector for GitHub Actions, cron
   jobs, or containers.
2. `POST|GET /api/cron/sync` — Vercel Cron / external scheduler endpoint protected by
   `CRON_SECRET`.
3. A manual "Sync now" action in the dashboard (authorized per installation).

## 3. Data accuracy rules

- `DailyTraffic` has a unique constraint on `(repositoryId, date)`. Every sync performs
  idempotent upserts keyed on that pair. Re-running sync any number of times is safe.
- Lifetime views and clones are **exact totals of collected daily values**.
- GitHub returns aggregate unique counts, not visitor identities. Summing daily unique counts
  therefore over-counts people who visit on multiple days. RepoPulse always labels these
  values as **"Daily uniques (sum)"** and never presents them as exact lifetime unique
  visitors. Where a single reporting window's unique count is needed, use daily values within
  that window.
- Referrers and popular paths are 14-day rolling aggregates from GitHub. Snapshots are stored
  per sync date and the latest snapshot is shown; snapshots are never summed across dates.
- History begins when collection is enabled. No earlier data is implied.
- Seed data is explicitly tagged `isDemo: true` and renders a "Demo data" label.

## 4. Module map

```
app/                         Next.js App Router pages and route handlers
  api/<component>/route.ts   Public SVG endpoints (stats, traffic, repo, graph, badge, …)
  api/cron/sync/route.ts     Protected scheduled synchronization
  api/webhooks/github/route.ts  HMAC-verified GitHub App webhook
  api/github/setup/route.ts  Installation callback (ownership verified against GitHub)
  api/installations/…        Authenticated dashboard APIs
  dashboard/                 Authenticated analytics dashboard
  docs/[slug]/               MDX documentation rendered with next-mdx-remote
components/
  landing/                   Landing page sections
  generator/                 Interactive component generator + live SVG preview
  dashboard/                 Charts (Recharts), tables, privacy and sync controls
  ui/                        shadcn/ui-style primitives on Radix
lib/
  github/                    REST client, GraphQL client, GitHub App auth, public data
  analytics/                 Aggregation, snapshots, sync service, dashboard queries, CSV
  svg/                       XML escaping, themes, RTL mirroring support, 28 SVG renderers, error cards
  cache/                     In-memory LRU/TTL cache + optional Upstash Redis REST cache
  security/                  Rate limiting, webhook verification, CSRF/origin checks
  params.ts                  Zod validation for every card query parameter
  auth.ts                    Auth.js (GitHub OAuth, JWT sessions)
prisma/                      Schema, initial migration, explicitly labeled seed data
scripts/sync-traffic.ts      Standalone collector
content/docs/*.mdx           Documentation source
tests/                       Unit, integration (mocked GitHub), and Playwright E2E tests
```

## 5. API surface

### Public SVG endpoints

All return `image/svg+xml; charset=utf-8` with an ETag, `X-Content-Type-Options: nosniff`,
a restrictive CSP, and cache headers. Invalid input yields a `400` SVG error card; unknown
GitHub users/repos yield `404`; unavailable connected metrics yield a `200` informational
card (so READMEs show a helpful state instead of a broken image). Internal errors are logged
server-side and rendered as generic cards — stack traces and provider messages never leave
the server.

| Endpoint         | Component(s)                                                                              |
| ---------------- | ----------------------------------------------------------------------------------------- |
| `/api/stats`     | Overall stats, minimal profile (`layout=minimal`), detailed analytics (`layout=detailed`) |
| `/api/traffic`   | Lifetime traffic overview (connected, opt-in)                                             |
| `/api/repo`      | Repository card: public repo stats + traffic when opted in                                |
| `/api/graph`     | Line chart (default) or bar chart (`chart=bar`)                                           |
| `/api/growth`    | Period-over-period traffic growth                                                         |
| `/api/badge`     | Views, visitors, clones, growth, milestone, stars, forks, followers, repos                |
| `/api/top-repos` | Top repositories by views/clones (connected) or stars/forks (public)                      |
| `/api/referrers` | Referring sites (connected, latest 14-day window)                                         |
| `/api/popular`   | Popular content (connected, latest 14-day window)                                         |
| `/api/compare`   | Repository comparison                                                                     |
| `/api/heatmap`   | Repository traffic heatmap (calendar or per-repo grid)                                    |
| `/api/languages` | Language distribution                                                                     |
| `/api/stars`     | Stars and forks card                                                                      |
| `/api/weekly`    | Weekly recap card                                                                         |
| `/api/impact`    | Developer impact score card                                                               |
| `/api/profile`   | Minimal profile card                                                                      |
| `/api/themes`    | JSON theme registry                                                                       |
| `/api/health`    | Dependency/configuration health (no secrets)                                              |

### Authenticated APIs

`/api/installations` (list, delete), `/api/installations/[id]/sync` (manual sync),
`/api/repositories/[id]/privacy` (public analytics opt-in), `/api/export` (CSV),
`/api/card-configs` (saved generator presets), `/api/preferences` (default theme),
`/api/account` (account + data deletion). Every route checks the Auth.js session, verifies
resource ownership, enforces same-origin on mutations, and applies rate limits.

### Operational endpoints

- `POST /api/cron/sync` and `GET /api/cron/sync` (Vercel Cron sends `GET`): requires
  `Authorization: Bearer $CRON_SECRET` or `x-cron-secret`.
- `POST /api/webhooks/github`: verifies `X-Hub-Signature-256` HMAC-SHA256 against the raw
  request body using `GITHUB_WEBHOOK_SECRET` and a constant-time comparison.

## 6. GitHub App permissions

| Permission     | Access | Why                                                   |
| -------------- | ------ | ----------------------------------------------------- |
| Administration | Read   | Required by GitHub's repository traffic endpoints     |
| Metadata       | Read   | Mandatory for every GitHub App; basic repository info |

No write permissions, no contents access, no code push, no issues/PR access. Installation
tokens are minted on demand from a short-lived RS256 App JWT and cached only in memory until
shortly before expiry. Private keys and tokens never leave the server and never appear in
URLs, logs, or client bundles.

The OAuth flow for dashboard sign-in is a separate GitHub OAuth App (`GITHUB_CLIENT_ID` /
`GITHUB_CLIENT_SECRET`). The setup callback verifies that the signed-in user can actually
access the installation (`GET /user/installations/{id}/repositories` with the user's OAuth
token) before linking it. An installation already linked to another account cannot be
claimed.

## 7. Security model

- All card text is XML-escaped; colors are strictly validated six-digit hex; numeric
  parameters are clamped; usernames, repository names, locales, themes, and enums are
  validated with Zod. No raw SVG or HTML is accepted from query parameters.
- SVGs contain no scripts and no external resources. Animation is optional, CSS-only, and
  wrapped in `prefers-reduced-motion` handling.
- No arbitrary remote URLs: the only outbound requests target `api.github.com` and
  `graphql.github.com` (plus optional Upstash Redis REST endpoint configured by the operator).
- Public endpoints are read-only; mutations require session + ownership + same-origin.
- Webhooks are signature-verified before JSON parsing.
- Private repositories can never be opted into public analytics; disabling public analytics
  deletes the snapshot row.
- Disconnecting removes the installation and all cascaded repository data. Deleting an
  account removes the user, installations, repositories, traffic history, presets, and audit
  events.
- Rate limits: token-bucket limits per IP on public routes and per user on dashboard APIs.
  When Redis is configured, cache entries are shared across instances; otherwise a bounded
  in-memory cache is used.

## 8. Caching

| Layer               | Behavior                                                               |
| ------------------- | ---------------------------------------------------------------------- |
| HTTP (SVG)          | `public, s-maxage=3600, stale-while-revalidate=86400`; weak ETag + 304 |
| Public GitHub data  | 10-minute TTL in memory / optional Redis; in-flight request coalescing |
| Installation tokens | In-memory until 60 s before GitHub's expiry                            |
| Connected cards     | Read pre-computed `PublicMetricSnapshot` rows; refreshed during sync   |
| Dashboard           | `force-dynamic`; always reflects the latest database state             |

GitHub's Camo image proxy may cache images independently of our headers; the app treats
cache directives as guidance and documents that README images can lag behind syncs.

## 9. Failure handling

- GitHub REST calls use timeouts, bounded retries with exponential backoff, and abort waiting
  when a rate-limit reset is too far in the future.
- Sync runs use bounded concurrency, record per-repository failures in `SyncLog`, continue
  with remaining repositories, and finish as `SUCCESS`, `PARTIAL`, or `FAILED`.
- Overlapping syncs are prevented atomically: a running job owns a unique `lockKey`; stale
  locks older than 30 minutes are recovered.
- Public endpoints degrade gracefully: database unavailability is treated as "no public
  analytics" and renders the informational card; rate limits render a friendly retry card.
