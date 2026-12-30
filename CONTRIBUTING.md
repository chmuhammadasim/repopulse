# Contributing to RepoPulse

Thanks for taking the time to improve RepoPulse. The full contributor guide lives in the docs:
**[docs/contributing](content/docs/contributing.mdx)** (also rendered at `/docs/contributing`).

## Quick checklist

```bash
npm install
cp .env.example .env.local
docker compose up -d db
npm run db:deploy
npm run db:seed        # optional, explicitly labeled demo data
npm run dev
```

Before opening a pull request:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npx playwright install chromium && npm run test:e2e
```

## Ground rules

- **Never double count traffic.** Daily rows are upserted by `(repositoryId, date)`. Do not add
  rolling totals together.
- **Be precise about uniques.** Summed daily unique counts are labeled “Daily uniques (sum)” and
  never presented as deduplicated lifetime visitors.
- **Private stays private.** Only opted-in public repositories may appear in public cards and
  snapshots.
- **No secrets in URLs, SVGs, logs or client bundles.**
- **SVGs stay static and self-contained.** No scripts, external fonts, external images or
  `foreignObject`. Escape all dynamic text.
- **Add tests** for behavior changes and bug fixes.
- Run `npm run format` before committing (Prettier defaults, double quotes, 100-column width).

## Commit and PR guidance

- Keep changes focused and describe user-visible behavior, permission/accuracy implications and
  tests run.
- Update documentation when endpoints, parameters, environment variables or permissions change.
- Security issues: report privately to the maintainers instead of opening a public issue.
- Contributions are accepted under the MIT License.
