import { NextResponse } from "next/server";
import { THEMES } from "@/lib/themes";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(
    {
      themes: THEMES.map((theme) => ({
        id: theme.id,
        name: theme.name,
        dark: theme.dark,
        background: theme.background,
        border: theme.border,
        title: theme.title,
        text: theme.text,
        muted: theme.muted,
        accent: theme.accent,
        accent2: theme.accent2,
        accent3: theme.accent3,
      })),
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    },
  );
}
