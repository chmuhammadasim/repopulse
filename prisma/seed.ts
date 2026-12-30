/**
 * Explicitly labeled demo seed data.
 *
 * Every seeded snapshot is tagged `isDemo: true`, and all public SVG cards
 * render a visible "Demo data" label for it. This data is for local design
 * previews only — it is never mixed with real analytics.
 *
 * Usage: npm run db:seed   (after `npm run db:deploy` or `npm run db:push`)
 */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

import { PrismaClient, type Prisma } from "@prisma/client";
import { addDays, isoDate } from "../lib/format";
import { refreshPublicSnapshot, SNAPSHOT_KIND } from "../lib/analytics/snapshot";

const prisma = new PrismaClient();

const DEMO_LOGIN = "repopulse-demo";

function mulberry32(seed: number) {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEMO_REPOS = [
  {
    githubId: BigInt(900010001),
    name: "pulse-ui",
    description: "Demo repository — embeddable analytics components for GitHub READMEs.",
    language: "TypeScript",
    stars: 1840,
    forks: 142,
    watchers: 64,
    openIssues: 18,
    seed: 11,
    baseViews: 210,
    baseClones: 24,
  },
  {
    githubId: BigInt(900010002),
    name: "pulse-cli",
    description: "Demo repository — command line collector for repository traffic.",
    language: "Go",
    stars: 620,
    forks: 51,
    watchers: 22,
    openIssues: 7,
    seed: 23,
    baseViews: 96,
    baseClones: 14,
  },
  {
    githubId: BigInt(900010003),
    name: "pulse-docs",
    description: "Demo repository — documentation site and guides.",
    language: "MDX",
    stars: 148,
    forks: 19,
    watchers: 9,
    openIssues: 3,
    seed: 37,
    baseViews: 48,
    baseClones: 4,
  },
  {
    githubId: BigInt(900010004),
    name: "internal-notes",
    description: "Demo private repository — never appears in public cards.",
    language: "Markdown",
    stars: 0,
    forks: 0,
    watchers: 2,
    openIssues: 1,
    seed: 41,
    baseViews: 12,
    baseClones: 1,
    isPrivate: true,
  },
];

const REFERRERS = [
  { referrer: "github.com", count: 612, uniques: 388 },
  { referrer: "google.com", count: 284, uniques: 241 },
  { referrer: "news.ycombinator.com", count: 171, uniques: 152 },
  { referrer: "linkedin.com", count: 96, uniques: 81 },
  { referrer: "x.com", count: 54, uniques: 47 },
];

const PATHS = [
  { path: "/", title: "pulse-ui — README", count: 498, uniques: 322 },
  { path: "/README.md", title: "README.md", count: 233, uniques: 184 },
  { path: "/tree/main/examples", title: "Examples", count: 146, uniques: 121 },
  { path: "/blob/main/docs/themes.md", title: "Theme guide", count: 91, uniques: 77 },
  { path: "/issues", title: "Issues", count: 38, uniques: 31 },
];

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to seed the database");
  }
  const now = new Date();
  const today = new Date(`${isoDate(now)}T00:00:00.000Z`);

  const user = await prisma.user.upsert({
    where: { githubId: BigInt(900000001) },
    create: {
      githubId: BigInt(900000001),
      githubLogin: DEMO_LOGIN,
      name: "RepoPulse Demo",
      email: "demo@repopulse.invalid",
    },
    update: { githubLogin: DEMO_LOGIN, name: "RepoPulse Demo" },
  });

  const installation = await prisma.gitHubInstallation.upsert({
    where: { installationId: BigInt(900000001) },
    create: {
      installationId: BigInt(900000001),
      accountId: BigInt(900000001),
      accountLogin: DEMO_LOGIN,
      accountType: "User",
      userId: user.id,
    },
    update: { accountLogin: DEMO_LOGIN, userId: user.id, suspendedAt: null },
  });

  await prisma.installationMember.upsert({
    where: { installationId_userId: { installationId: installation.id, userId: user.id } },
    create: { installationId: installation.id, userId: user.id, role: "OWNER" },
    update: { role: "OWNER" },
  });

  for (const demo of DEMO_REPOS) {
    const isPrivate = Boolean(demo.isPrivate);
    const repo = await prisma.repository.upsert({
      where: { githubId: demo.githubId },
      create: {
        githubId: demo.githubId,
        installationId: installation.id,
        owner: DEMO_LOGIN,
        name: demo.name,
        fullName: `${DEMO_LOGIN}/${demo.name}`,
        description: demo.description,
        htmlUrl: `https://github.com/${DEMO_LOGIN}/${demo.name}`,
        language: demo.language,
        defaultBranch: "main",
        stars: demo.stars,
        forks: demo.forks,
        watchers: demo.watchers,
        openIssues: demo.openIssues,
        isPrivate,
        isPublic: !isPrivate,
        lastSyncedAt: now,
        pushedAt: addDays(now, -2),
        githubCreatedAt: addDays(now, -420),
      },
      update: {
        installationId: installation.id,
        owner: DEMO_LOGIN,
        name: demo.name,
        fullName: `${DEMO_LOGIN}/${demo.name}`,
        description: demo.description,
        language: demo.language,
        stars: demo.stars,
        forks: demo.forks,
        watchers: demo.watchers,
        openIssues: demo.openIssues,
        isPrivate,
        isPublic: !isPrivate,
        lastSyncedAt: now,
      },
    });

    const random = mulberry32(demo.seed);
    const days = 90;
    for (let offset = days - 1; offset >= 0; offset -= 1) {
      const date = addDays(today, -offset);
      // Upward trend plus weekly seasonality and deterministic noise.
      const progress = (days - offset) / days;
      const weekday = date.getUTCDay();
      const weekly = weekday === 0 || weekday === 6 ? 0.72 : 1;
      const trend = 0.7 + progress * 0.75;
      const spike = random() > 0.93 ? 1.8 : 1;
      const views = Math.max(
        1,
        Math.round(demo.baseViews * trend * weekly * spike * (0.82 + random() * 0.36)),
      );
      const uniqueViews = Math.max(1, Math.round(views * (0.58 + random() * 0.16)));
      const clones = Math.max(0, Math.round(demo.baseClones * trend * (0.7 + random() * 0.7)));
      const uniqueClones =
        clones > 0 ? Math.max(1, Math.round(clones * (0.62 + random() * 0.18))) : 0;
      await prisma.dailyTraffic.upsert({
        where: { repositoryId_date: { repositoryId: repo.id, date } },
        create: { repositoryId: repo.id, date, views, uniqueViews, clones, uniqueClones },
        update: { views, uniqueViews, clones, uniqueClones },
      });
    }

    await prisma.referrerSnapshot.deleteMany({
      where: { repositoryId: repo.id, snapshotDate: today },
    });
    await prisma.referrerSnapshot.createMany({
      data: REFERRERS.map((item) => ({
        repositoryId: repo.id,
        snapshotDate: today,
        referrer: item.referrer,
        count: Math.round(item.count * (isPrivate ? 0.1 : 1) * (demo.seed % 5) * 0.4),
        uniques: Math.round(item.uniques * (isPrivate ? 0.1 : 1) * (demo.seed % 5) * 0.4),
      })),
    });
    await prisma.popularPathSnapshot.deleteMany({
      where: { repositoryId: repo.id, snapshotDate: today },
    });
    await prisma.popularPathSnapshot.createMany({
      data: PATHS.map((item) => ({
        repositoryId: repo.id,
        snapshotDate: today,
        path: item.path,
        title: item.title,
        count: Math.round(item.count * (isPrivate ? 0.1 : 1) * (demo.seed % 5) * 0.4),
        uniques: Math.round(item.uniques * (isPrivate ? 0.1 : 1) * (demo.seed % 5) * 0.4),
      })),
    });

    if (!isPrivate) {
      await refreshPublicSnapshot(repo.id, prisma);
      const snapshot = await prisma.publicMetricSnapshot.findUnique({
        where: { repositoryId_kind: { repositoryId: repo.id, kind: SNAPSHOT_KIND } },
      });
      if (snapshot) {
        const payload = snapshot.payload as Record<string, unknown>;
        await prisma.publicMetricSnapshot.update({
          where: { id: snapshot.id },
          data: { payload: { ...payload, isDemo: true } as Prisma.InputJsonValue },
        });
      }
    }
  }

  await prisma.syncJob.create({
    data: {
      jobType: "scheduled-sync",
      status: "SUCCESS",
      lockKey: null,
      startedAt: addDays(now, -1),
      finishedAt: now,
      stats: { demo: true } as Prisma.InputJsonValue,
    },
  });

  console.log(
    `Seeded demo data for "${DEMO_LOGIN}" (explicitly labeled "Demo data" in all cards).`,
  );
  console.log(`Try: /api/stats?username=${DEMO_LOGIN}&theme=github-dark&layout=detailed`);
  console.log(`     /api/graph?username=${DEMO_LOGIN}&period=30`);
  console.log("This is synthetic demo data, not real analytics.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error instanceof Error ? error.message : "unknown error");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
