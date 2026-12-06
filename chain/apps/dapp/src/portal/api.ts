import { PORTAL_BASE } from '../config';

export type ArticleListItem = {
  id: string;
  title: string;
  summary: string;
  companyName: string;
  createdAt: string;
};

export type Article = ArticleListItem & {
  body: string;
  companyId?: string;
  authorLogin?: string;
};

const TOKEN_KEY = 'gcc_proxy_token';

export function getPortalToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setPortalToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function portalFetch(path: string, init?: RequestInit) {
  const res = await fetch(`${PORTAL_BASE}${path}`, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

export async function loginPortal(loginName: string, password: string) {
  const data = await portalFetch('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ loginName, password })
  });
  setPortalToken(data.token);
  return data as { token: string; company: { companyName: string } };
}

export async function fetchArticles(): Promise<ArticleListItem[]> {
  return portalFetch('/articles');
}

export async function fetchArticle(id: string): Promise<Article> {
  return portalFetch(`/articles/${id}`);
}

export async function publishArticle(payload: { title: string; summary?: string; body: string }) {
  const token = getPortalToken();
  if (!token) throw new Error('请先登录代理公司账号');
  return portalFetch('/articles', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(payload)
  }) as Promise<Article>;
}
