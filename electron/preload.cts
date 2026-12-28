import { contextBridge, ipcRenderer } from 'electron';
import type {
  AppSettings,
  AudioCategory,
  AudioSubcategory,
  FilterState,
  ScanProgress,
  SortState,
} from '../src/types/audio.js';
import type { VoxPostKind, VoxPostMedia, VoxPostStatus, VoxVisibility } from '../src/types/vox.js';

const api = {
  pickFolders: (): Promise<string[]> => ipcRenderer.invoke('folders:pick'),
  listFolders: () => ipcRenderer.invoke('folders:list'),
  addFolders: (paths: string[]) => ipcRenderer.invoke('folders:add', paths),
  removeFolder: (folderId: string) => ipcRenderer.invoke('folders:remove', folderId),
  setFolderEnabled: (folderId: string, enabled: boolean) =>
    ipcRenderer.invoke('folders:setEnabled', folderId, enabled),

  startScan: (options?: { resume?: boolean; analyzeAcoustics?: boolean }) =>
    ipcRenderer.invoke('scan:start', options),
  pauseScan: () => ipcRenderer.invoke('scan:pause'),
  cancelScan: () => ipcRenderer.invoke('scan:cancel'),
  getScanProgress: () => ipcRenderer.invoke('scan:progress'),
  hasPendingScan: () => ipcRenderer.invoke('scan:hasPending'),
  onScanProgress: (cb: (p: ScanProgress) => void) => {
    const handler = (_e: Electron.IpcRendererEvent, p: ScanProgress) => cb(p);
    ipcRenderer.on('scan:progress', handler);
    return () => ipcRenderer.removeListener('scan:progress', handler);
  },

  getAllTracks: (includeMissing = false) =>
    ipcRenderer.invoke('library:getAllTracks', includeMissing),
  queryLibrary: (filters: FilterState, sort: SortState) =>
    ipcRenderer.invoke('library:query', filters, sort),
  updateClassification: (
    trackId: string,
    category: AudioCategory,
    subcategory: AudioSubcategory
  ) => ipcRenderer.invoke('library:updateClassification', trackId, category, subcategory),
  toggleFavorite: (trackId: string) => ipcRenderer.invoke('library:toggleFavorite', trackId),
  toggleListenLater: (trackId: string) =>
    ipcRenderer.invoke('library:toggleListenLater', trackId),
  recordPlayStart: (trackId: string) => ipcRenderer.invoke('library:recordPlayStart', trackId),
  updatePlaybackProgress: (
    trackId: string,
    positionSec: number,
    durationSec: number | null,
    markComplete = false
  ) =>
    ipcRenderer.invoke(
      'library:updatePlaybackProgress',
      trackId,
      positionSec,
      durationSec,
      markComplete
    ),
  getPlayHistory: (limit = 120) => ipcRenderer.invoke('library:getHistory', limit),
  clearPlayHistory: () => ipcRenderer.invoke('library:clearHistory'),
  removeTrackFromLibrary: (trackId: string) =>
    ipcRenderer.invoke('library:removeTrack', trackId),
  revealInFolder: (trackId: string) => ipcRenderer.invoke('library:revealInFolder', trackId),
  renameTrack: (trackId: string, newBaseName: string) =>
    ipcRenderer.invoke('library:renameTrack', trackId, newBaseName),
  getDuplicateGroups: () => ipcRenderer.invoke('library:getDuplicates'),

  listPlaylists: () => ipcRenderer.invoke('playlists:list'),
  getPlaylistTracks: (playlistId: string) =>
    ipcRenderer.invoke('playlists:getTracks', playlistId),
  createPlaylist: (
    name: string,
    description: string | null,
    kind: 'custom' | 'filtered',
    filterRule?: FilterState | null,
    initialTrackIds?: string[]
  ) =>
    ipcRenderer.invoke(
      'playlists:create',
      name,
      description,
      kind,
      filterRule,
      initialTrackIds
    ),
  renamePlaylist: (playlistId: string, newName: string) =>
    ipcRenderer.invoke('playlists:rename', playlistId, newName),
  deletePlaylist: (playlistId: string) => ipcRenderer.invoke('playlists:delete', playlistId),
  togglePlaylistFavorite: (playlistId: string) =>
    ipcRenderer.invoke('playlists:toggleFavorite', playlistId),
  addTracksToPlaylist: (playlistId: string, trackIds: string[]) =>
    ipcRenderer.invoke('playlists:addTracks', playlistId, trackIds),
  removeTrackFromPlaylist: (playlistId: string, trackId: string) =>
    ipcRenderer.invoke('playlists:removeTrack', playlistId, trackId),
  reorderPlaylistTracks: (playlistId: string, orderedIds: string[]) =>
    ipcRenderer.invoke('playlists:reorder', playlistId, orderedIds),

  getTranscriptSegments: (trackId: string) =>
    ipcRenderer.invoke('transcript:getSegments', trackId),
  transcribeTrack: (
    trackId: string,
    options?: { language?: string; force?: boolean; useExternal?: boolean }
  ) => ipcRenderer.invoke('transcript:run', trackId, options),
  updateTranscriptSegment: (segmentId: string, newText: string) =>
    ipcRenderer.invoke('transcript:updateSegment', segmentId, newText),
  exportTranscript: (trackId: string, format: 'txt' | 'srt' | 'vtt') =>
    ipcRenderer.invoke('transcript:export', trackId, format),
  getTranscriptionModelStatus: () => ipcRenderer.invoke('transcript:modelStatus'),
  downloadTranscriptionModel: (modelId: string) =>
    ipcRenderer.invoke('transcript:downloadModel', modelId),
  onTranscriptionProgress: (
    cb: (ev: { trackId: string; stage: string; progress: number; message: string }) => void
  ) => {
    const handler = (
      _e: Electron.IpcRendererEvent,
      ev: { trackId: string; stage: string; progress: number; message: string }
    ) => cb(ev);
    ipcRenderer.on('transcript:progress', handler);
    return () => ipcRenderer.removeListener('transcript:progress', handler);
  },

  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (partial: Partial<AppSettings>) =>
    ipcRenderer.invoke('settings:update', partial),
  getStorageStats: () => ipcRenderer.invoke('storage:stats'),
  clearTranscodeCache: () => ipcRenderer.invoke('storage:clearTranscodeCache'),

  // ---- VOX Social ----
  voxWebInfo: () => ipcRenderer.invoke('vox:webInfo'),
  voxOpenExternalUrl: (url: string) => ipcRenderer.invoke('vox:openExternalUrl', url),
  voxPickSocialMedia: (kind: 'image' | 'audio') => ipcRenderer.invoke('vox:pickSocialMedia', kind),
  voxUploadBase64: (token: string, dataUrl: string, ext: string, subfolder: string) =>
    ipcRenderer.invoke('vox:uploadBase64', token, dataUrl, ext, subfolder),
  voxImportFileToSocial: (token: string, filePath: string, subfolder: string) =>
    ipcRenderer.invoke('vox:importFileToSocial', token, filePath, subfolder),

  voxAuthStatus: (token: string | null) => ipcRenderer.invoke('vox:authStatus', token),
  voxRegister: (input: {
    handle: string;
    displayName: string;
    email?: string;
    password: string;
    country?: string;
    language?: string;
    bio?: string;
  }) => ipcRenderer.invoke('vox:register', input),
  voxLogin: (identifier: string, password: string) =>
    ipcRenderer.invoke('vox:login', identifier, password),
  voxLogout: (token: string) => ipcRenderer.invoke('vox:logout', token),

  voxListUsers: (token: string | null, query = '') =>
    ipcRenderer.invoke('vox:listUsers', token, query),
  voxGetUser: (token: string | null, userId: string) =>
    ipcRenderer.invoke('vox:getUser', token, userId),
  voxGetUserByHandle: (token: string | null, handle: string) =>
    ipcRenderer.invoke('vox:getUserByHandle', token, handle),
  voxListFollowers: (token: string | null, userId: string) =>
    ipcRenderer.invoke('vox:listFollowers', token, userId),
  voxListFollowing: (token: string | null, userId: string) =>
    ipcRenderer.invoke('vox:listFollowing', token, userId),
  voxListBlockedUsers: (token: string) =>
    ipcRenderer.invoke('vox:listBlockedUsers', token),
  voxGetPost: (token: string | null, postId: string) =>
    ipcRenderer.invoke('vox:getPost', token, postId),
  voxGetPersonalStats: (token: string) =>
    ipcRenderer.invoke('vox:getPersonalStats', token),
  voxUpdateProfile: (
    token: string,
    patch: {
      displayName?: string;
      bio?: string;
      country?: string;
      language?: string;
      avatarBase64?: string | null;
      coverBase64?: string | null;
    }
  ) => ipcRenderer.invoke('vox:updateProfile', token, patch),
  voxToggleFollow: (token: string, targetUserId: string) =>
    ipcRenderer.invoke('vox:toggleFollow', token, targetUserId),

  voxListFeed: (
    token: string | null,
    params: {
      tab: 'for_you' | 'following' | 'trending' | 'world';
      kind?: VoxPostKind | 'all';
      category?: string;
      language?: string;
      authorId?: string;
      query?: string;
      status?: 'published' | 'draft';
    }
  ) => ipcRenderer.invoke('vox:listFeed', token, params),
  voxCreatePost: (
    token: string,
    input: {
      id?: string;
      kind: VoxPostKind;
      status: VoxPostStatus;
      visibility: VoxVisibility;
      title?: string | null;
      body: string;
      category?: string;
      hashtags?: string[];
      mentions?: string[];
      allowComments?: boolean;
      repostOfId?: string | null;
      language?: string;
      country?: string;
      media: VoxPostMedia;
    }
  ) => ipcRenderer.invoke('vox:createPost', token, input),
  voxDeletePost: (token: string, postId: string) =>
    ipcRenderer.invoke('vox:deletePost', token, postId),
  voxToggleLike: (token: string, postId: string) =>
    ipcRenderer.invoke('vox:toggleLike', token, postId),
  voxListComments: (token: string | null, postId: string) =>
    ipcRenderer.invoke('vox:listComments', token, postId),
  voxAddComment: (token: string, postId: string, body: string, parentId?: string | null) =>
    ipcRenderer.invoke('vox:addComment', token, postId, body, parentId),
  voxDeleteComment: (token: string, commentId: string) =>
    ipcRenderer.invoke('vox:deleteComment', token, commentId),
  voxToggleCommentLike: (token: string, commentId: string) =>
    ipcRenderer.invoke('vox:toggleCommentLike', token, commentId),

  voxListCollections: (token: string) => ipcRenderer.invoke('vox:listCollections', token),
  voxCreateCollection: (token: string, name: string) =>
    ipcRenderer.invoke('vox:createCollection', token, name),
  voxToggleSavePost: (token: string, postId: string, collectionId?: string) =>
    ipcRenderer.invoke('vox:toggleSavePost', token, postId, collectionId),
  voxGetCollectionPosts: (token: string, collectionId?: string) =>
    ipcRenderer.invoke('vox:getCollectionPosts', token, collectionId),

  voxListConversations: (token: string, includeArchived = false) =>
    ipcRenderer.invoke('vox:listConversations', token, includeArchived),
  voxGetOrCreateDirectConversation: (token: string, otherUserId: string) =>
    ipcRenderer.invoke('vox:getOrCreateDirectConversation', token, otherUserId),
  voxListMessages: (token: string, conversationId: string) =>
    ipcRenderer.invoke('vox:listMessages', token, conversationId),
  voxSendMessage: (
    token: string,
    conversationId: string,
    input: {
      body: string;
      attachmentType?: 'none' | 'image' | 'poster' | 'post' | 'audio';
      attachmentPath?: string | null;
      sharedPostId?: string | null;
    }
  ) => ipcRenderer.invoke('vox:sendMessage', token, conversationId, input),
  voxToggleArchiveConversation: (token: string, conversationId: string) =>
    ipcRenderer.invoke('vox:toggleArchiveConversation', token, conversationId),
  voxToggleBlockUser: (token: string, targetUserId: string) =>
    ipcRenderer.invoke('vox:toggleBlockUser', token, targetUserId),

  voxListNotifications: (token: string) => ipcRenderer.invoke('vox:listNotifications', token),
  voxMarkNotificationRead: (token: string, notifId?: string) =>
    ipcRenderer.invoke('vox:markNotificationRead', token, notifId),

  voxCreateReport: (
    token: string,
    targetType: 'post' | 'comment' | 'user',
    targetId: string,
    reason: string
  ) => ipcRenderer.invoke('vox:createReport', token, targetType, targetId, reason),
  voxAdminStats: (token: string) => ipcRenderer.invoke('vox:adminStats', token),
  voxAdminUsers: (token: string) => ipcRenderer.invoke('vox:adminUsers', token),
  voxAdminToggleSuspend: (token: string, targetUserId: string) =>
    ipcRenderer.invoke('vox:adminToggleSuspend', token, targetUserId),
  voxAdminReports: (token: string) => ipcRenderer.invoke('vox:adminReports', token),
  voxAdminResolveReport: (
    token: string,
    reportId: string,
    action: 'remove_target' | 'dismiss',
    note = ''
  ) => ipcRenderer.invoke('vox:adminResolveReport', token, reportId, action, note),
};

contextBridge.exposeInMainWorld('aetherAPI', api);
