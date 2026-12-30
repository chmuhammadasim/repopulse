import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

const fallbackUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(fallbackUrl),
  title: {
    default: "RepoPulse — GitHub README analytics you can embed",
    template: "%s · RepoPulse",
  },
  description:
    "Turn your GitHub repository traffic into beautiful, embeddable README components. Public stats work instantly; lifetime traffic history unlocks with a read-only GitHub App.",
  keywords: [
    "GitHub README stats",
    "repository traffic",
    "GitHub analytics",
    "README badges",
    "GitHub App",
    "developer analytics",
  ],
  applicationName: "RepoPulse",
  authors: [{ name: "RepoPulse contributors" }],
  openGraph: {
    title: "RepoPulse — Know who's discovering your code.",
    description:
      "Embeddable GitHub analytics cards. Real public stats in guest mode, authorized lifetime repository traffic when connected.",
    type: "website",
    siteName: "RepoPulse",
  },
  twitter: {
    card: "summary_large_image",
    title: "RepoPulse — Know who's discovering your code.",
    description:
      "Embeddable GitHub analytics cards with real public stats and authorized lifetime traffic.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#05070d",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
