export const PRODUCT_NAME = "RepoPulse";
export const PRODUCT_TAGLINE = "Know who's discovering your code.";
export const GITHUB_REPO_URL = "https://github.com/repopulse/repopulse";
export const GITHUB_ISSUES_URL = `${GITHUB_REPO_URL}/issues`;
export const GITHUB_APP_PERMISSIONS = [
  {
    name: "Administration",
    access: "Read-only",
    reason:
      "Required by GitHub to read repository traffic (views, clones, referrers, popular paths).",
  },
  {
    name: "Metadata",
    access: "Read-only",
    reason: "Mandatory for every GitHub App; provides basic repository names and visibility.",
  },
] as const;
