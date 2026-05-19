// ═══════════════════════════════════════════════════════════════════════════
// AURA — GitHub API Connector
// ═══════════════════════════════════════════════════════════════════════════

import { getEnv } from '../../config/env.js';

let OctokitSDK: any = null;
try {
  OctokitSDK = await import('@octokit/rest');
} catch {
  // SDK not available — will use HTTP fallback
}

const GITHUB_API_BASE = 'https://api.github.com';

export interface GitHubUser {
  login: string;
  name: string | null;
  avatarUrl: string;
  publicRepos: number;
  followers: number;
  following: number;
}

export interface GitHubRepo {
  name: string;
  fullName: string;
  description: string | null;
  url: string;
  stars: number;
  forks: number;
  language: string | null;
  topics: string[];
  updatedAt: string;
}

export interface GitHubPullRequest {
  number: number;
  title: string;
  state: string;
  body: string | null;
  createdAt: string;
  updatedAt: string;
  user: { login: string };
}

export interface GitHubSearchResult {
  items: GitHubRepo[];
  totalCount: number;
}

// ─── Core API Functions ───────────────────────────────────────

export async function getUser(username?: string): Promise<GitHubUser> {
  const env = getEnv();
  if (!env.github.available) {
    throw new Error('GitHub token not configured. Set GITHUB_TOKEN in .env');
  }

  const target = username || (await getAuthenticatedUser());
  const data = await githubRequest(`/users/${target}`);
  return {
    login: data.login,
    name: data.name,
    avatarUrl: data.avatar_url,
    publicRepos: data.public_repos,
    followers: data.followers,
    following: data.following,
  };
}

export async function listRepos(username?: string, perPage = 10): Promise<GitHubRepo[]> {
  const env = getEnv();
  if (!env.github.available) {
    throw new Error('GitHub token not configured. Set GITHUB_TOKEN in .env');
  }

  const target = username || (await getAuthenticatedUser());
  const data = await githubRequest(`/users/${target}/repos?per_page=${perPage}&sort=updated`);
  return data.map((r: any) => ({
    name: r.name,
    fullName: r.full_name,
    description: r.description,
    url: r.html_url,
    stars: r.stargazers_count,
    forks: r.forks_count,
    language: r.language,
    topics: r.topics || [],
    updatedAt: r.updated_at,
  }));
}

export async function searchRepos(query: string, perPage = 10): Promise<GitHubSearchResult> {
  const env = getEnv();
  if (!env.github.available) {
    throw new Error('GitHub token not configured. Set GITHUB_TOKEN in .env');
  }

  const data = await githubRequest(`/search/repositories?q=${encodeURIComponent(query)}&per_page=${perPage}`);
  return {
    items: data.items.map((r: any) => ({
      name: r.name,
      fullName: r.full_name,
      description: r.description,
      url: r.html_url,
      stars: r.stargazers_count,
      forks: r.forks_count,
      language: r.language,
      topics: r.topics || [],
      updatedAt: r.updated_at,
    })),
    totalCount: data.total_count,
  };
}

export async function getRepo(owner: string, repo: string): Promise<GitHubRepo> {
  const data = await githubRequest(`/repos/${owner}/${repo}`);
  return {
    name: data.name,
    fullName: data.full_name,
    description: data.description,
    url: data.html_url,
    stars: data.stargazers_count,
    forks: data.forks_count,
    language: data.language,
    topics: data.topics || [],
    updatedAt: data.updated_at,
  };
}

export async function listPRs(owner: string, repo: string, state = 'open'): Promise<GitHubPullRequest[]> {
  const data = await githubRequest(`/repos/${owner}/${repo}/pulls?state=${state}`);
  return data.map((pr: any) => ({
    number: pr.number,
    title: pr.title,
    state: pr.state,
    body: pr.body,
    createdAt: pr.created_at,
    updatedAt: pr.updated_at,
    user: { login: pr.user.login },
  }));
}

export async function createRepo(name: string, description: string, isPrivate = false): Promise<GitHubRepo> {
  const env = getEnv();
  if (!env.github.available) {
    throw new Error('GitHub token not configured. Set GITHUB_TOKEN in .env');
  }

  const token = env.github.token;

  if (OctokitSDK) {
    const octokit = new OctokitSDK.Octokit({ auth: token });
    const { data } = await octokit.repos.createForAuthenticatedUser({
      name,
      description,
      private: isPrivate,
      auto_init: true,
    });
    return {
      name: data.name,
      fullName: data.full_name,
      description: data.description,
      url: data.html_url,
      stars: data.stargazers_count,
      forks: data.forks_count,
      language: data.language,
      topics: data.topics || [],
      updatedAt: data.updated_at,
    };
  }

  // HTTP fallback
  const response = await fetch(`${GITHUB_API_BASE}/user/repos`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Accept': 'application/vnd.github.v3+json',
    },
    body: JSON.stringify({
      name,
      description: description || '',
      private: isPrivate,
      auto_init: true,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`GitHub API error (${response.status}): ${errBody}`);
  }

  const r = await response.json() as any;
  return {
    name: r.name,
    fullName: r.full_name,
    description: r.description,
    url: r.html_url,
    stars: r.stargazers_count,
    forks: r.forks_count,
    language: r.language,
    topics: r.topics || [],
    updatedAt: r.updated_at,
  };
}

export async function testConnection(): Promise<{ ok: boolean; user: string; error?: string }> {
  const env = getEnv();
  if (!env.github.available) {
    return { ok: false, user: '', error: 'GitHub token not configured' };
  }

  try {
    const user = await getAuthenticatedUser();
    return { ok: true, user };
  } catch (err) {
    return { ok: false, user: '', error: (err as Error).message };
  }
}

// ─── Helpers ──────────────────────────────────────────────────

async function getAuthenticatedUser(): Promise<string> {
  const data = await githubRequest('/user');
  return data.login;
}

async function githubRequest(path: string): Promise<any> {
  const env = getEnv();
  const token = env.github.token;

  if (OctokitSDK) {
    const octokit = new OctokitSDK.Octokit({ auth: token });
    const { data } = await octokit.request(`GET ${path}`);
    return data;
  }

  // HTTP fallback
  const response = await fetch(`${GITHUB_API_BASE}${path}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github.v3+json',
    },
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`GitHub API error (${response.status}): ${errBody}`);
  }

  return await response.json();
}
