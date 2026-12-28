import type { AetherAPI } from '../types/global';
import type { FilterState, SortState } from '../types/audio';
import type { VoxPost, VoxUser } from '../types/vox';
import {
  clearAndroidPlayHistory,
  getAndroidFolders,
  getAndroidPlayHistory,
  getAndroidStorageStats,
  getAndroidTracks,
  isAndroidNativeAudioAvailable,
  queryAndroidTracks,
  recordAndroidPlayStart,
  scanAndroidMediaStore,
  toggleAndroidFavorite,
  toggleAndroidListenLater,
  updateAndroidPlaybackProgress,
} from '../native/androidAudioBridge';

const TOKEN_STORAGE_KEY = 'vox_session_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

const LOCAL_PROFILE_STORAGE_KEY = 'resono_local_profile';

export function getStoredLocalProfile(): VoxUser | null {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VoxUser>;
    if (!parsed || typeof parsed.id !== 'string' || !parsed.id.startsWith('local_') || typeof parsed.displayName !== 'string') {
      return null;
    }
    return {
      id: parsed.id,
      handle: typeof parsed.handle === 'string' && parsed.handle ? parsed.handle : 'membre',
      displayName: parsed.displayName,
      email: '',
      role: 'user',
      bio: typeof parsed.bio === 'string' ? parsed.bio : '',
      country: typeof parsed.country === 'string' ? parsed.country : '',
      language: typeof parsed.language === 'string' ? parsed.language : 'fr',
      avatarPath: typeof parsed.avatarPath === 'string' ? parsed.avatarPath : null,
      coverPath: typeof parsed.coverPath === 'string' ? parsed.coverPath : null,
      isSuspended: false,
      createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
      followersCount: 0,
      followingCount: 0,
      postsCount: 0,
      isFollowing: false,
    };
  } catch {
    return null;
  }
}

export function setStoredLocalProfile(user: VoxUser | null): void {
  try {
    if (user && user.id.startsWith('local_')) {
      const safeProfile: VoxUser = {
        ...user,
        email: '',
        role: 'user',
      };
      localStorage.setItem(LOCAL_PROFILE_STORAGE_KEY, JSON.stringify(safeProfile));
    } else {
      localStorage.removeItem(LOCAL_PROFILE_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function createLocalProfile(firstName: string, lastName: string): VoxUser {
  const cleanFirst = firstName.trim();
  const cleanLast = lastName.trim();
  const displayName = `${cleanFirst} ${cleanLast}`.trim();
  const asciiSlug = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 18);
  const h1 = asciiSlug(cleanFirst);
  const h2 = asciiSlug(cleanLast);
  const baseHandle = [h1, h2].filter(Boolean).join('.') || 'membre';
  const suffix = Math.random().toString(36).slice(2, 6);
  return {
    id: `local_${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)}`,
    handle: baseHandle.length >= 2 ? baseHandle : `${baseHandle}_${suffix}`,
    displayName,
    email: '',
    role: 'user',
    bio: '',
    country: '',
    language: 'fr',
    avatarPath: null,
    coverPath: null,
    isSuspended: false,
    createdAt: Date.now(),
    followersCount: 0,
    followingCount: 0,
    postsCount: 0,
    isFollowing: false,
  };
}

async function httpJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null,
  omitAuth = false
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (!omitAuth) {
    const activeToken = token !== undefined ? token : getStoredToken();
    if (activeToken) {
      headers.Authorization = `Bearer ${activeToken}`;
    }
  }
  const resp = await fetch(url, { ...options, headers });
  const data = (await resp.json().catch(() => ({}))) as T & { error?: string };
  if (!resp.ok) {
    if (resp.status === 404 && !data?.error) {
      throw new Error(
        'Service API introuvable (HTTP 404). Vérifiez que le serveur RESONO est démarré sur cette adresse.'
      );
    }
    throw new Error(data?.error || `HTTP ${resp.status}`);
  }
  return data;
}

const webFallbackAPI: AetherAPI = {
  pickFolders: async () => [],
  listFolders: async () => (isAndroidNativeAudioAvailable() ? getAndroidFolders() : []),
  addFolders: async () => ({ added: [], errors: ['La sélection de dossiers système locaux requiert l’application bureau VOX Desktop.'] }),
  removeFolder: async () => {},
  setFolderEnabled: async () => {},
  startScan: async () =>
    isAndroidNativeAudioAvailable()
      ? scanAndroidMediaStore(true)
      : {
          status: 'idle',
          detectedCount: 0,
          analyzedCount: 0,
          classifiedCount: 0,
          newCount: 0,
          updatedCount: 0,
          duplicateCount: 0,
          missingCount: 0,
          errorCount: 0,
          currentFile: null,
          errors: [],
          startedAt: null,
          finishedAt: null,
        },
  pauseScan: async () => {},
  cancelScan: async () => {},
  getScanProgress: async () => ({
    status: 'idle',
    detectedCount: 0,
    analyzedCount: 0,
    classifiedCount: 0,
    newCount: 0,
    updatedCount: 0,
    duplicateCount: 0,
    missingCount: 0,
    errorCount: 0,
    currentFile: null,
    errors: [],
    startedAt: null,
    finishedAt: null,
  }),
  hasPendingScan: async () => false,
  onScanProgress: () => () => {},

  getAllTracks: async () =>
    isAndroidNativeAudioAvailable() ? getAndroidTracks() : httpJson('/api/library/tracks'),
  queryLibrary: async (filters: FilterState, sort: SortState) =>
    isAndroidNativeAudioAvailable()
      ? queryAndroidTracks(filters, sort)
      : httpJson('/api/library/query', { method: 'POST', body: JSON.stringify({ filters, sort }) }),
  updateClassification: async () => null,
  toggleFavorite: async (trackId) =>
    isAndroidNativeAudioAvailable() ? toggleAndroidFavorite(trackId) : false,
  toggleListenLater: async (trackId) =>
    isAndroidNativeAudioAvailable() ? toggleAndroidListenLater(trackId) : false,
  recordPlayStart: async (trackId) => {
    if (isAndroidNativeAudioAvailable()) recordAndroidPlayStart(trackId);
  },
  updatePlaybackProgress: async (trackId, positionSec) => {
    if (isAndroidNativeAudioAvailable()) updateAndroidPlaybackProgress(trackId, positionSec);
  },
  getPlayHistory: async (limit) =>
    isAndroidNativeAudioAvailable() ? getAndroidPlayHistory(limit) : [],
  clearPlayHistory: async () => {
    if (isAndroidNativeAudioAvailable()) clearAndroidPlayHistory();
  },
  removeTrackFromLibrary: async () => {},
  revealInFolder: async () => ({ ok: false, error: 'Disponible uniquement sur l’application bureau.' }),
  renameTrack: async () => ({ ok: false, error: 'Disponible uniquement sur l’application bureau.' }),
  getDuplicateGroups: async () => [],

  listPlaylists: async () => httpJson('/api/library/playlists'),
  getPlaylistTracks: async (id) => httpJson(`/api/library/playlists/${encodeURIComponent(id)}`),
  createPlaylist: async () => '',
  renamePlaylist: async () => {},
  deletePlaylist: async () => {},
  togglePlaylistFavorite: async () => false,
  addTracksToPlaylist: async () => {},
  removeTrackFromPlaylist: async () => {},
  reorderPlaylistTracks: async () => {},

  getTranscriptSegments: async () => [],
  transcribeTrack: async () => ({ status: 'error', segments: [], language: null, message: 'Disponible sur VOX Desktop' }),
  updateTranscriptSegment: async () => {},
  exportTranscript: async () => ({ ok: false }),
  getTranscriptionModelStatus: async () => ({
    modelId: 'Xenova/whisper-tiny',
    downloaded: false,
    downloading: false,
    progress: 0,
    message: 'Disponible sur VOX Desktop',
    localCacheDir: '',
  }),
  downloadTranscriptionModel: async () => ({ ok: false }),
  onTranscriptionProgress: () => () => {},

  getSettings: async () => httpJson('/api/settings'),
  updateSettings: async (partial) => httpJson('/api/settings', { method: 'PATCH', body: JSON.stringify(partial) }),
  getStorageStats: async () =>
    isAndroidNativeAudioAvailable()
      ? getAndroidStorageStats()
      : {
          totalFiles: 0,
          missingFiles: 0,
          totalSizeBytes: 0,
          totalDurationSec: 0,
          cacheSizeBytes: 0,
          whisperModelSizeBytes: 0,
          duplicateGroupCount: 0,
          duplicateWastedBytes: 0,
          formatBreakdown: [],
          categoryBreakdown: [],
        },
  clearTranscodeCache: async () => {},

  // VOX Social REST
  voxWebInfo: async () => ({ port: Number(window.location.port) || 80, url: window.location.origin }),
  voxOpenExternalUrl: async (url) => {
    window.open(url, '_blank', 'noopener');
  },
  voxPickSocialMedia: async () => [],
  voxUploadBase64: async (token, dataUrl, ext, subfolder) => {
    const res = await httpJson<{ path: string }>(
      '/api/media/upload',
      { method: 'POST', body: JSON.stringify({ dataUrl, ext, subfolder }) },
      token
    );
    return res.path;
  },
  voxImportFileToSocial: async () => {
    throw new Error('Utilisez la sélection navigateur sur la version web.');
  },

  voxAuthStatus: async (token) => httpJson('/api/auth/status', {}, token),
  voxRegister: async (input) =>
    httpJson('/api/auth/register', { method: 'POST', body: JSON.stringify(input) }, null, true),
  voxLogin: async (identifier, password) =>
    httpJson('/api/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password }) }, null, true),
  voxLogout: async (token) => httpJson('/api/auth/logout', { method: 'POST' }, token),

  voxListUsers: async (token, query = '') =>
    httpJson(`/api/users?q=${encodeURIComponent(query)}`, {}, token),
  voxGetUser: async (token, userId) => httpJson(`/api/users/${encodeURIComponent(userId)}`, {}, token),
  voxGetUserByHandle: async (token, handle) =>
    httpJson<VoxUser>(`/api/users/by-handle/${encodeURIComponent(handle)}`, {}, token).catch(() => null),
  voxListFollowers: async (token, userId) =>
    httpJson(`/api/users/${encodeURIComponent(userId)}/followers`, {}, token),
  voxListFollowing: async (token, userId) =>
    httpJson(`/api/users/${encodeURIComponent(userId)}/following`, {}, token),
  voxListBlockedUsers: async (token) => httpJson('/api/users/blocked', {}, token),
  voxGetPost: async (token, postId) =>
    httpJson<VoxPost>(`/api/posts/${encodeURIComponent(postId)}`, {}, token).catch(() => null),
  voxGetPersonalStats: async (token) => httpJson('/api/stats/me', {}, token),
  voxUpdateProfile: async (token, patch) =>
    httpJson('/api/users/me', { method: 'PATCH', body: JSON.stringify(patch) }, token),
  voxToggleFollow: async (token, targetUserId) => {
    const r = await httpJson<{ following: boolean }>(
      `/api/users/${encodeURIComponent(targetUserId)}/follow`,
      { method: 'POST' },
      token
    );
    return r.following;
  },

  voxListFeed: async (token, params) => {
    const qs = new URLSearchParams();
    qs.set('tab', params.tab);
    if (params.kind) qs.set('kind', params.kind);
    if (params.category) qs.set('category', params.category);
    if (params.language) qs.set('language', params.language);
    if (params.authorId) qs.set('authorId', params.authorId);
    if (params.query) qs.set('q', params.query);
    if (params.status) qs.set('status', params.status);
    return httpJson(`/api/posts?${qs.toString()}`, {}, token);
  },
  voxCreatePost: async (token, input) =>
    httpJson('/api/posts', { method: 'POST', body: JSON.stringify(input) }, token),
  voxDeletePost: async (token, postId) => {
    await httpJson(`/api/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' }, token);
  },
  voxToggleLike: async (token, postId) => {
    const r = await httpJson<{ liked: boolean }>(
      `/api/posts/${encodeURIComponent(postId)}/like`,
      { method: 'POST' },
      token
    );
    return r.liked;
  },
  voxListComments: async (token, postId) =>
    httpJson(`/api/posts/${encodeURIComponent(postId)}/comments`, {}, token),
  voxAddComment: async (token, postId, body, parentId) =>
    httpJson(
      `/api/posts/${encodeURIComponent(postId)}/comments`,
      { method: 'POST', body: JSON.stringify({ body, parentId }) },
      token
    ),
  voxDeleteComment: async (token, commentId) => {
    await httpJson(`/api/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE' }, token);
  },
  voxToggleCommentLike: async (token, commentId) => {
    const r = await httpJson<{ liked: boolean }>(
      `/api/comments/${encodeURIComponent(commentId)}/like`,
      { method: 'POST' },
      token
    );
    return r.liked;
  },

  voxListCollections: async (token) => httpJson('/api/collections', {}, token),
  voxCreateCollection: async (token, name) =>
    httpJson('/api/collections', { method: 'POST', body: JSON.stringify({ name }) }, token),
  voxToggleSavePost: async (token, postId, collectionId) => {
    const r = await httpJson<{ saved: boolean }>(
      `/api/posts/${encodeURIComponent(postId)}/save`,
      { method: 'POST', body: JSON.stringify({ collectionId }) },
      token
    );
    return r.saved;
  },
  voxGetCollectionPosts: async (token, collectionId) =>
    httpJson(
      `/api/collections/posts${collectionId ? `?collectionId=${encodeURIComponent(collectionId)}` : ''}`,
      {},
      token
    ),

  voxListConversations: async (token, includeArchived = false) =>
    httpJson(`/api/conversations?archived=${includeArchived ? '1' : '0'}`, {}, token),
  voxGetOrCreateDirectConversation: async (token, otherUserId) =>
    httpJson('/api/conversations/direct', { method: 'POST', body: JSON.stringify({ otherUserId }) }, token),
  voxListMessages: async (token, conversationId) =>
    httpJson(`/api/conversations/${encodeURIComponent(conversationId)}/messages`, {}, token),
  voxSendMessage: async (token, conversationId, input) =>
    httpJson(
      `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
      { method: 'POST', body: JSON.stringify(input) },
      token
    ),
  voxToggleArchiveConversation: async (token, conversationId) => {
    const r = await httpJson<{ archived: boolean }>(
      `/api/conversations/${encodeURIComponent(conversationId)}/archive`,
      { method: 'POST' },
      token
    );
    return r.archived;
  },
  voxToggleBlockUser: async (token, targetUserId) => {
    const r = await httpJson<{ blocked: boolean }>(
      `/api/users/${encodeURIComponent(targetUserId)}/block`,
      { method: 'POST' },
      token
    );
    return r.blocked;
  },

  voxListNotifications: async (token) => httpJson('/api/notifications', {}, token),
  voxMarkNotificationRead: async (token, notifId) => {
    await httpJson('/api/notifications/read', { method: 'POST', body: JSON.stringify({ notifId }) }, token);
  },

  voxCreateReport: async (token, targetType, targetId, reason) =>
    httpJson('/api/reports', { method: 'POST', body: JSON.stringify({ targetType, targetId, reason }) }, token),
  voxAdminStats: async (token) => httpJson('/api/admin/stats', {}, token),
  voxAdminUsers: async (token) => httpJson('/api/admin/users', {}, token),
  voxAdminToggleSuspend: async (token, targetUserId) => {
    const r = await httpJson<{ suspended: boolean }>(
      `/api/admin/users/${encodeURIComponent(targetUserId)}/suspend`,
      { method: 'POST' },
      token
    );
    return r.suspended;
  },
  voxAdminReports: async (token) => httpJson('/api/admin/reports', {}, token),
  voxAdminResolveReport: async (token, reportId, action, note = '') => {
    await httpJson(
      `/api/admin/reports/${encodeURIComponent(reportId)}/resolve`,
      { method: 'POST', body: JSON.stringify({ action, note }) },
      token
    );
  },

  voxListStories: async (token) => httpJson('/api/stories', {}, token),
  voxCreateStory: async (token, input) =>
    httpJson('/api/stories', { method: 'POST', body: JSON.stringify(input) }, token),
  voxMarkStoryViewed: async (token, storyId) => {
    await httpJson(`/api/stories/${encodeURIComponent(storyId)}/view`, { method: 'POST' }, token);
  },
  voxDeleteStory: async (token, storyId) => {
    await httpJson(`/api/stories/${encodeURIComponent(storyId)}`, { method: 'DELETE' }, token);
  },
};

export function getVoxClient(): AetherAPI {
  if (typeof window !== 'undefined' && window.aetherAPI) {
    return window.aetherAPI;
  }
  return webFallbackAPI;
}
