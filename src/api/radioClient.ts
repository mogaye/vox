import type {
  RadioAdminStats,
  RadioAdminUserPlan,
  RadioAlarmConfig,
  RadioDuplicateGroup,
  RadioFacets,
  RadioFilterState,
  RadioHighlights,
  RadioHistoryEntry,
  RadioHistoryStats,
  RadioImportResult,
  RadioListResponse,
  RadioPlanInfo,
  RadioPlanTier,
  RadioPlaylist,
  RadioStation,
  RadioStationInput,
  RadioStatus,
  RadioSubmission,
  RadioVerifyResult,
} from '../types/radio';
import type { VoxUser } from '../types/vox';
import { getStoredToken } from './client';
import { localRadioFallback } from './localRadioFallback';

const GUEST_KEY_STORAGE = 'resono_radio_guest_id';

class RadioApiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RadioApiUnavailableError';
  }
}

let fallbackUntilTs = 0;

function shouldUseLocalDirectly(): boolean {
  return Date.now() < fallbackUntilTs;
}

function markApiUnavailable(): void {
  fallbackUntilTs = Date.now() + 30_000;
}

function getOrCreateGuestKey(): string {
  try {
    let key = localStorage.getItem(GUEST_KEY_STORAGE);
    if (!key) {
      key = `g_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      localStorage.setItem(GUEST_KEY_STORAGE, key);
    }
    return key;
  } catch {
    return 'guest';
  }
}

async function radioFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-radio-client': getOrCreateGuestKey(),
    ...((options.headers as Record<string, string>) ?? {}),
  };
  const token = getStoredToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let resp: Response;
  try {
    resp = await fetch(url, { ...options, headers });
  } catch {
    throw new RadioApiUnavailableError('Serveur radio inaccessible.');
  }
  const data = (await resp.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!resp.ok) {
    if ((resp.status === 404 && !data?.error) || resp.status === 502 || resp.status === 503 || resp.status === 504) {
      throw new RadioApiUnavailableError(`API radio indisponible (HTTP ${resp.status}).`);
    }
    throw new Error(data?.error || `HTTP ${resp.status}`);
  }
  if (data === null) {
    throw new RadioApiUnavailableError('Réponse API radio invalide.');
  }
  fallbackUntilTs = 0;
  return data;
}

async function withRadioFallback<T>(remote: () => Promise<T>, local: () => T): Promise<T> {
  if (shouldUseLocalDirectly()) return local();
  try {
    return await remote();
  } catch (err) {
    if (err instanceof RadioApiUnavailableError) {
      markApiUnavailable();
      return local();
    }
    throw err;
  }
}

export const radioClient = {
  getFacets: () =>
    withRadioFallback(
      () => radioFetch<RadioFacets>('/api/radio/facets'),
      () => localRadioFallback.getFacets()
    ),
  getHighlights: () =>
    withRadioFallback(
      () => radioFetch<RadioHighlights>('/api/radio/highlights'),
      () => localRadioFallback.getHighlights()
    ),

  listStations: (filters: RadioFilterState = {}) => {
    const qs = new URLSearchParams();
    if (filters.query) qs.set('q', filters.query);
    if (filters.continent && filters.continent !== 'all') qs.set('continent', filters.continent);
    if (filters.country && filters.country !== 'all') qs.set('country', filters.country);
    if (filters.city) qs.set('city', filters.city);
    if (filters.language && filters.language !== 'all') qs.set('language', filters.language);
    if (filters.category && filters.category !== 'all') qs.set('category', filters.category);
    if (filters.genre && filters.genre !== 'all') qs.set('genre', filters.genre);
    if (filters.sort) qs.set('sort', filters.sort);
    if (filters.limit) qs.set('limit', String(filters.limit));
    if (filters.offset) qs.set('offset', String(filters.offset));
    return withRadioFallback(
      () => radioFetch<RadioListResponse>(`/api/radio/stations?${qs.toString()}`),
      () => localRadioFallback.listStations(filters)
    );
  },

  getStation: (stationId: string) =>
    withRadioFallback(
      () => radioFetch<RadioStation>(`/api/radio/stations/${encodeURIComponent(stationId)}`),
      () => localRadioFallback.getStation(stationId)
    ),

  recordPlay: (stationId: string, listenedSec = 0) =>
    withRadioFallback(
      () =>
        radioFetch<{ ok: boolean; historyId: string }>(
          `/api/radio/stations/${encodeURIComponent(stationId)}/play`,
          { method: 'POST', body: JSON.stringify({ listenedSec }) }
        ),
      () => localRadioFallback.recordPlay(stationId, listenedSec)
    ),

  listFavorites: () =>
    withRadioFallback(
      () => radioFetch<RadioStation[]>('/api/radio/favorites'),
      () => localRadioFallback.listFavorites()
    ),
  toggleFavorite: (stationId: string) =>
    withRadioFallback(
      () =>
        radioFetch<{ favorite: boolean; count: number }>(
          `/api/radio/favorites/${encodeURIComponent(stationId)}/toggle`,
          { method: 'POST' }
        ),
      () => localRadioFallback.toggleFavorite(stationId)
    ),

  getHistory: () =>
    withRadioFallback(
      () =>
        radioFetch<{ entries: RadioHistoryEntry[]; stats: RadioHistoryStats | null; advanced: boolean }>(
          '/api/radio/history'
        ),
      () => localRadioFallback.getHistory()
    ),
  clearHistory: () =>
    withRadioFallback(
      () => radioFetch<{ ok: boolean }>('/api/radio/history', { method: 'DELETE' }),
      () => localRadioFallback.clearHistory()
    ),

  listPlaylists: () => radioFetch<RadioPlaylist[]>('/api/radio/playlists'),
  createPlaylist: (name: string, description = '') =>
    radioFetch<RadioPlaylist>('/api/radio/playlists', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    }),
  deletePlaylist: (playlistId: string) =>
    radioFetch<{ ok: boolean }>(`/api/radio/playlists/${encodeURIComponent(playlistId)}`, {
      method: 'DELETE',
    }),
  getPlaylistStations: (playlistId: string) =>
    radioFetch<RadioStation[]>(`/api/radio/playlists/${encodeURIComponent(playlistId)}`),
  addStationToPlaylist: (playlistId: string, stationId: string) =>
    radioFetch<{ ok: boolean }>(`/api/radio/playlists/${encodeURIComponent(playlistId)}/items`, {
      method: 'POST',
      body: JSON.stringify({ stationId }),
    }),
  removeStationFromPlaylist: (playlistId: string, stationId: string) =>
    radioFetch<{ ok: boolean }>(
      `/api/radio/playlists/${encodeURIComponent(playlistId)}/items/${encodeURIComponent(stationId)}`,
      { method: 'DELETE' }
    ),

  getPlan: () =>
    withRadioFallback(
      () => radioFetch<RadioPlanInfo>('/api/radio/plan'),
      () => localRadioFallback.getPlan()
    ),
  saveAlarm: (config: Partial<RadioAlarmConfig>) =>
    radioFetch<RadioAlarmConfig>('/api/radio/plan/alarm', {
      method: 'POST',
      body: JSON.stringify(config),
    }),

  submitStation: (input: RadioStationInput) =>
    radioFetch<RadioSubmission>('/api/radio/submissions', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  // Admin
  adminGetStats: () => radioFetch<RadioAdminStats>('/api/radio/admin/stats'),
  adminListStations: (filters: RadioFilterState = {}) => {
    const qs = new URLSearchParams();
    if (filters.query) qs.set('q', filters.query);
    if (filters.continent && filters.continent !== 'all') qs.set('continent', filters.continent);
    if (filters.country && filters.country !== 'all') qs.set('country', filters.country);
    if (filters.category && filters.category !== 'all') qs.set('category', filters.category);
    if (filters.status && filters.status !== 'all') qs.set('status', filters.status);
    if (filters.sort) qs.set('sort', filters.sort);
    if (filters.limit) qs.set('limit', String(filters.limit));
    if (filters.offset) qs.set('offset', String(filters.offset));
    return radioFetch<RadioListResponse>(`/api/radio/admin/stations?${qs.toString()}`);
  },
  adminCreateStation: (input: RadioStationInput) =>
    radioFetch<RadioStation>('/api/radio/admin/stations', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  adminUpdateStation: (id: string, patch: Partial<RadioStationInput>) =>
    radioFetch<RadioStation>(`/api/radio/admin/stations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  adminDeleteStation: (id: string) =>
    radioFetch<{ ok: boolean }>(`/api/radio/admin/stations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  adminImport: (format: 'csv' | 'json', content: string, defaultStatus: RadioStatus = 'to_verify') =>
    radioFetch<RadioImportResult>('/api/radio/admin/import', {
      method: 'POST',
      body: JSON.stringify({ format, content, defaultStatus }),
    }),
  adminDetectDuplicates: () => radioFetch<RadioDuplicateGroup[]>('/api/radio/admin/duplicates'),
  adminVerifyStation: (stationId: string) =>
    radioFetch<RadioVerifyResult>(`/api/radio/admin/verify/${encodeURIComponent(stationId)}`, {
      method: 'POST',
    }),
  adminVerifyBatch: (stationIds: string[]) =>
    radioFetch<{ results: RadioVerifyResult[] }>('/api/radio/admin/verify-batch', {
      method: 'POST',
      body: JSON.stringify({ stationIds }),
    }),
  adminListSubmissions: (status: 'pending' | 'approved' | 'rejected' | 'all' = 'all') =>
    radioFetch<RadioSubmission[]>(`/api/radio/admin/submissions?status=${status}`),
  adminApproveSubmission: (id: string, note = '') =>
    radioFetch<RadioStation>(`/api/radio/admin/submissions/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
  adminRejectSubmission: (id: string, note = '') =>
    radioFetch<{ ok: boolean }>(`/api/radio/admin/submissions/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
  adminListUserPlans: () =>
    radioFetch<{ users: VoxUser[]; plans: RadioAdminUserPlan[] }>('/api/radio/admin/plans'),
  adminSetUserPlan: (userId: string, plan: RadioPlanTier) =>
    radioFetch<RadioAdminUserPlan>(`/api/radio/admin/users/${encodeURIComponent(userId)}/plan`, {
      method: 'POST',
      body: JSON.stringify({ plan }),
    }),
};
