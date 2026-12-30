export interface GitHubUser {
  login: string;
  id: number;
  avatar_url: string;
  html_url: string;
  name: string | null;
  company: string | null;
  blog: string | null;
  location: string | null;
  bio: string | null;
  twitter_username?: string | null;
  public_repos: number;
  public_gists: number;
  followers: number;
  following: number;
  created_at: string;
  updated_at: string;
}

export interface GitHubRepoOwner {
  login: string;
  id: number;
  avatar_url?: string;
  type?: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  owner: GitHubRepoOwner;
  html_url: string;
  description: string | null;
  fork: boolean;
  created_at: string;
  updated_at: string;
  pushed_at: string | null;
  homepage: string | null;
  size: number;
  stargazers_count: number;
  watchers_count: number;
  language: string | null;
  forks_count: number;
  open_issues_count: number;
  default_branch: string;
  subscribers_count?: number;
  archived?: boolean;
}

export interface GitHubInstallationPayload {
  id: number;
  account: {
    id: number;
    login: string;
    type: string;
    avatar_url?: string;
  };
  app_id: number;
  target_type: string;
  permissions?: Record<string, string>;
  events?: string[];
  repository_selection?: "all" | "selected";
  suspended_at?: string | null;
  created_at?: string;
}

export interface InstallationRepositoriesResponse {
  total_count: number;
  repositories: GitHubRepo[];
}

export interface TrafficViewsResponse {
  count: number;
  uniques: number;
  views: Array<{ timestamp: string; count: number; uniques: number }>;
}

export interface TrafficClonesResponse {
  count: number;
  uniques: number;
  clones: Array<{ timestamp: string; count: number; uniques: number }>;
}

export interface TrafficReferrer {
  referrer: string;
  count: number;
  uniques: number;
}

export interface TrafficPath {
  path: string;
  title: string;
  count: number;
  uniques: number;
}

export interface InstallationTokenResponse {
  token: string;
  expires_at: string;
  permissions?: Record<string, string>;
  repository_selection?: string;
}

export interface GitHubGraphQLLanguagesResponse {
  data?: {
    user?: {
      repositories?: {
        nodes?: Array<{
          name?: string;
          languages?: {
            edges?: Array<{
              size?: number;
              node?: { name?: string; color?: string | null };
            }>;
          };
        } | null>;
      };
    } | null;
  };
  errors?: Array<{ message?: string; type?: string }>;
}
