import type { VoxGroup, VoxGroupPost, VoxPageEntity, VoxPagePost } from '../types/vox';
import { getStoredToken } from './client';

async function communityFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  const token = getStoredToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const resp = await fetch(url, { ...options, headers });
  const data = (await resp.json().catch(() => ({}))) as T & { error?: string };
  if (!resp.ok) {
    throw new Error(data?.error || `HTTP ${resp.status}`);
  }
  return data;
}

export const communityClient = {
  listGroups: (query = '') =>
    communityFetch<VoxGroup[]>(`/api/groups${query ? `?q=${encodeURIComponent(query)}` : ''}`),
  createGroup: (input: { name: string; description?: string; category?: string; privacy?: 'public' | 'private' }) =>
    communityFetch<VoxGroup>('/api/groups', { method: 'POST', body: JSON.stringify(input) }),
  toggleGroupMembership: (groupId: string) =>
    communityFetch<{ isMember: boolean; membersCount: number }>(
      `/api/groups/${encodeURIComponent(groupId)}/join`,
      { method: 'POST' }
    ),
  listGroupPosts: (groupId: string) =>
    communityFetch<VoxGroupPost[]>(`/api/groups/${encodeURIComponent(groupId)}/posts`),
  createGroupPost: (groupId: string, body: string) =>
    communityFetch<VoxGroupPost>(`/api/groups/${encodeURIComponent(groupId)}/posts`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),

  listPages: (query = '', onlyFollowed = false) => {
    const qs = new URLSearchParams();
    if (query) qs.set('q', query);
    if (onlyFollowed) qs.set('followed', '1');
    const s = qs.toString();
    return communityFetch<VoxPageEntity[]>(`/api/pages${s ? `?${s}` : ''}`);
  },
  createPage: (input: { name: string; category?: string; description?: string }) =>
    communityFetch<VoxPageEntity>('/api/pages', { method: 'POST', body: JSON.stringify(input) }),
  togglePageFollow: (pageId: string) =>
    communityFetch<{ isFollowing: boolean; followersCount: number }>(
      `/api/pages/${encodeURIComponent(pageId)}/follow`,
      { method: 'POST' }
    ),
  listPagePosts: (pageId: string) =>
    communityFetch<VoxPagePost[]>(`/api/pages/${encodeURIComponent(pageId)}/posts`),
  createPagePost: (pageId: string, body: string) =>
    communityFetch<VoxPagePost>(`/api/pages/${encodeURIComponent(pageId)}/posts`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
};
