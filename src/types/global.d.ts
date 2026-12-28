import type {
  AppSettings,
  AudioCategory,
  AudioSubcategory,
  AudioTrack,
  AuthorizedFolder,
  DuplicateGroup,
  FilterState,
  PlayHistoryEntry,
  Playlist,
  ScanProgress,
  SearchResult,
  SortState,
  StorageStats,
  TranscriptSegment,
  TranscriptionModelStatus,
} from './audio';
import type {
  VoxAdminStats,
  VoxCollection,
  VoxComment,
  VoxConversation,
  VoxMessage,
  VoxNotification,
  VoxPersonalStats,
  VoxPost,
  VoxPostKind,
  VoxPostMedia,
  VoxPostStatus,
  VoxReport,
  VoxStory,
  VoxStoryGroup,
  VoxStoryKind,
  VoxUser,
  VoxVisibility,
} from './vox';

export interface AetherAPI {
  pickFolders: () => Promise<string[]>;
  listFolders: () => Promise<AuthorizedFolder[]>;
  addFolders: (paths: string[]) => Promise<{ added: AuthorizedFolder[]; errors: string[] }>;
  removeFolder: (folderId: string) => Promise<void>;
  setFolderEnabled: (folderId: string, enabled: boolean) => Promise<void>;

  startScan: (options?: { resume?: boolean; analyzeAcoustics?: boolean }) => Promise<ScanProgress>;
  pauseScan: () => Promise<void>;
  cancelScan: () => Promise<void>;
  getScanProgress: () => Promise<ScanProgress>;
  hasPendingScan: () => Promise<boolean>;
  onScanProgress: (cb: (p: ScanProgress) => void) => () => void;

  getAllTracks: (includeMissing?: boolean) => Promise<AudioTrack[]>;
  queryLibrary: (filters: FilterState, sort: SortState) => Promise<SearchResult>;
  updateClassification: (
    trackId: string,
    category: AudioCategory,
    subcategory: AudioSubcategory
  ) => Promise<AudioTrack | null>;
  toggleFavorite: (trackId: string) => Promise<boolean>;
  toggleListenLater: (trackId: string) => Promise<boolean>;
  recordPlayStart: (trackId: string) => Promise<void>;
  updatePlaybackProgress: (
    trackId: string,
    positionSec: number,
    durationSec: number | null,
    markComplete?: boolean
  ) => Promise<void>;
  getPlayHistory: (limit?: number) => Promise<PlayHistoryEntry[]>;
  clearPlayHistory: () => Promise<void>;
  removeTrackFromLibrary: (trackId: string) => Promise<void>;
  revealInFolder: (trackId: string) => Promise<{ ok: boolean; error?: string }>;
  renameTrack: (
    trackId: string,
    newBaseName: string
  ) => Promise<{ ok: boolean; track?: AudioTrack; error?: string }>;
  getDuplicateGroups: () => Promise<DuplicateGroup[]>;

  listPlaylists: () => Promise<Playlist[]>;
  getPlaylistTracks: (playlistId: string) => Promise<AudioTrack[]>;
  createPlaylist: (
    name: string,
    description: string | null,
    kind: 'custom' | 'filtered',
    filterRule?: FilterState | null,
    initialTrackIds?: string[]
  ) => Promise<string>;
  renamePlaylist: (playlistId: string, newName: string) => Promise<void>;
  deletePlaylist: (playlistId: string) => Promise<void>;
  togglePlaylistFavorite: (playlistId: string) => Promise<boolean>;
  addTracksToPlaylist: (playlistId: string, trackIds: string[]) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  reorderPlaylistTracks: (playlistId: string, orderedIds: string[]) => Promise<void>;

  getTranscriptSegments: (trackId: string) => Promise<TranscriptSegment[]>;
  transcribeTrack: (
    trackId: string,
    options?: { language?: string; force?: boolean; useExternal?: boolean }
  ) => Promise<{
    status: string;
    segments: TranscriptSegment[];
    language: string | null;
    message: string;
  }>;
  updateTranscriptSegment: (segmentId: string, newText: string) => Promise<void>;
  exportTranscript: (
    trackId: string,
    format: 'txt' | 'srt' | 'vtt'
  ) => Promise<{ ok: boolean; savedPath?: string; error?: string }>;
  getTranscriptionModelStatus: () => Promise<TranscriptionModelStatus>;
  downloadTranscriptionModel: (modelId: string) => Promise<{ ok: boolean; error?: string }>;
  onTranscriptionProgress: (
    cb: (ev: { trackId: string; stage: string; progress: number; message: string }) => void
  ) => () => void;

  getSettings: () => Promise<AppSettings>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<AppSettings>;
  getStorageStats: () => Promise<StorageStats>;
  clearTranscodeCache: () => Promise<void>;

  // VOX Social
  voxWebInfo: () => Promise<{ port: number | null; url: string | null }>;
  voxOpenExternalUrl: (url: string) => Promise<void>;
  voxPickSocialMedia: (kind: 'image' | 'audio') => Promise<string[]>;
  voxUploadBase64: (token: string, dataUrl: string, ext: string, subfolder: string) => Promise<string>;
  voxImportFileToSocial: (token: string, filePath: string, subfolder: string) => Promise<string>;

  voxAuthStatus: (token: string | null) => Promise<{ user: VoxUser | null; usersCount: number }>;
  voxRegister: (input: {
    handle: string;
    displayName: string;
    email?: string;
    password: string;
    country?: string;
    language?: string;
    bio?: string;
  }) => Promise<{ user: VoxUser; token: string }>;
  voxLogin: (identifier: string, password: string) => Promise<{ user: VoxUser; token: string }>;
  voxLogout: (token: string) => Promise<{ ok: boolean }>;

  voxListUsers: (token: string | null, query?: string) => Promise<VoxUser[]>;
  voxGetUser: (token: string | null, userId: string) => Promise<VoxUser | null>;
  voxGetUserByHandle: (token: string | null, handle: string) => Promise<VoxUser | null>;
  voxListFollowers: (token: string | null, userId: string) => Promise<VoxUser[]>;
  voxListFollowing: (token: string | null, userId: string) => Promise<VoxUser[]>;
  voxListBlockedUsers: (token: string) => Promise<VoxUser[]>;
  voxGetPost: (token: string | null, postId: string) => Promise<VoxPost | null>;
  voxGetPersonalStats: (token: string) => Promise<VoxPersonalStats>;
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
  ) => Promise<VoxUser>;
  voxToggleFollow: (token: string, targetUserId: string) => Promise<boolean>;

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
  ) => Promise<VoxPost[]>;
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
  ) => Promise<VoxPost>;
  voxDeletePost: (token: string, postId: string) => Promise<void>;
  voxToggleLike: (token: string, postId: string) => Promise<boolean>;
  voxListComments: (token: string | null, postId: string) => Promise<VoxComment[]>;
  voxAddComment: (token: string, postId: string, body: string, parentId?: string | null) => Promise<VoxComment>;
  voxDeleteComment: (token: string, commentId: string) => Promise<void>;
  voxToggleCommentLike: (token: string, commentId: string) => Promise<boolean>;

  voxListCollections: (token: string) => Promise<VoxCollection[]>;
  voxCreateCollection: (token: string, name: string) => Promise<VoxCollection>;
  voxToggleSavePost: (token: string, postId: string, collectionId?: string) => Promise<boolean>;
  voxGetCollectionPosts: (token: string, collectionId?: string) => Promise<VoxPost[]>;

  voxListConversations: (token: string, includeArchived?: boolean) => Promise<VoxConversation[]>;
  voxGetOrCreateDirectConversation: (token: string, otherUserId: string) => Promise<VoxConversation>;
  voxListMessages: (token: string, conversationId: string) => Promise<VoxMessage[]>;
  voxSendMessage: (
    token: string,
    conversationId: string,
    input: {
      body: string;
      attachmentType?: 'none' | 'image' | 'poster' | 'post' | 'audio';
      attachmentPath?: string | null;
      sharedPostId?: string | null;
    }
  ) => Promise<VoxMessage>;
  voxToggleArchiveConversation: (token: string, conversationId: string) => Promise<boolean>;
  voxToggleBlockUser: (token: string, targetUserId: string) => Promise<boolean>;

  voxListNotifications: (token: string) => Promise<VoxNotification[]>;
  voxMarkNotificationRead: (token: string, notifId?: string) => Promise<void>;

  voxCreateReport: (
    token: string,
    targetType: 'post' | 'comment' | 'user',
    targetId: string,
    reason: string
  ) => Promise<VoxReport>;
  voxAdminStats: (token: string) => Promise<VoxAdminStats>;
  voxAdminUsers: (token: string) => Promise<VoxUser[]>;
  voxAdminToggleSuspend: (token: string, targetUserId: string) => Promise<boolean>;
  voxAdminReports: (token: string) => Promise<VoxReport[]>;
  voxAdminResolveReport: (
    token: string,
    reportId: string,
    action: 'remove_target' | 'dismiss',
    note?: string
  ) => Promise<void>;

  voxListStories?: (token: string | null) => Promise<VoxStoryGroup[]>;
  voxCreateStory?: (
    token: string,
    input: {
      kind: VoxStoryKind;
      mediaPath?: string | null;
      caption?: string;
      bgGradient?: string;
      durationSec?: number | null;
    }
  ) => Promise<VoxStory>;
  voxMarkStoryViewed?: (token: string, storyId: string) => Promise<void>;
  voxDeleteStory?: (token: string, storyId: string) => Promise<void>;
}

declare global {
  interface Window {
    aetherAPI?: AetherAPI;
  }
}
