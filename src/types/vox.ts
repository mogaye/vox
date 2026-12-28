export type VoxPostKind = 'text' | 'photo' | 'multi_photo' | 'poster' | 'audio' | 'combined';
export type VoxPostStatus = 'published' | 'draft';
export type VoxVisibility = 'public' | 'followers' | 'private';
export type VoxModerationStatus = 'approved' | 'flagged' | 'removed';

export interface VoxUser {
  id: string;
  handle: string;
  displayName: string;
  email: string;
  role: 'admin' | 'user';
  bio: string;
  country: string;
  language: string;
  avatarPath: string | null;
  coverPath: string | null;
  isSuspended: boolean;
  createdAt: number;
  followersCount?: number;
  followingCount?: number;
  postsCount?: number;
  isFollowing?: boolean;
}

export interface VoxImageMedia {
  id: string;
  path: string;
  aspect: 'portrait' | 'square' | 'landscape' | 'original';
  caption?: string;
}

export interface VoxPosterMedia {
  path: string;
  templateId?: string;
  headline?: string;
}

export interface VoxSocialAudioMedia {
  path: string;
  title: string;
  description?: string;
  coverPath?: string | null;
  coverTemplateId?: string | null;
  category: string;
  durationSec: number | null;
}

// Prêt pour intégration vidéo future sans option morte dans l'interface
export interface VoxVideoMedia {
  path: string;
  durationSec: number | null;
  thumbnailPath?: string | null;
}

export interface VoxPostMedia {
  images?: VoxImageMedia[];
  poster?: VoxPosterMedia;
  audio?: VoxSocialAudioMedia;
  video?: VoxVideoMedia;
}

export interface VoxComment {
  id: string;
  postId: string;
  authorId: string;
  parentId: string | null;
  body: string;
  createdAt: number;
  author?: VoxUser;
  likesCount: number;
  likedByMe: boolean;
  replies?: VoxComment[];
}

export interface VoxPost {
  id: string;
  authorId: string;
  kind: VoxPostKind;
  status: VoxPostStatus;
  visibility: VoxVisibility;
  title: string | null;
  body: string;
  category: string;
  hashtags: string[];
  mentions: string[];
  allowComments: boolean;
  repostOfId: string | null;
  language: string;
  country: string;
  media: VoxPostMedia;
  moderationStatus: VoxModerationStatus;
  createdAt: number;
  updatedAt: number;
  author?: VoxUser;
  repostOf?: VoxPost | null;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  likedByMe: boolean;
  savedByMe: boolean;
}

export interface VoxCollection {
  id: string;
  userId: string;
  name: string;
  createdAt: number;
  itemsCount: number;
}

export interface VoxConversation {
  id: string;
  kind: 'direct' | 'group';
  title: string | null;
  archived: boolean;
  updatedAt: number;
  otherUser?: VoxUser | null;
  lastMessage?: VoxMessage | null;
  unreadCount: number;
  isBlocked?: boolean;
}

export interface VoxMessage {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  attachmentType: 'none' | 'image' | 'poster' | 'post' | 'audio';
  attachmentPath: string | null;
  sharedPostId: string | null;
  sharedPost?: VoxPost | null;
  createdAt: number;
  readAt: number | null;
  sender?: VoxUser;
}

export type VoxNotificationType =
  | 'follow'
  | 'like'
  | 'comment'
  | 'reply'
  | 'mention'
  | 'message'
  | 'share'
  | 'new_post';

export interface VoxNotification {
  id: string;
  userId: string;
  actorId: string;
  type: VoxNotificationType;
  postId: string | null;
  conversationId: string | null;
  previewText: string | null;
  isRead: boolean;
  createdAt: number;
  actor?: VoxUser;
}

export interface VoxReport {
  id: string;
  targetType: 'post' | 'comment' | 'user';
  targetId: string;
  reporterId: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolutionNote: string | null;
  createdAt: number;
  reporter?: VoxUser;
}

export interface VoxAdminStats {
  usersCount: number;
  suspendedUsersCount: number;
  postsCount: number;
  photosCount: number;
  postersCount: number;
  audiosCount: number;
  commentsCount: number;
  openReportsCount: number;
  messagesCount: number;
  topHashtags: { tag: string; count: number }[];
  categoryCounts: { category: string; count: number }[];
}

export interface VoxPersonalStats {
  postsCount: number;
  draftsCount: number;
  totalLikesReceived: number;
  totalCommentsReceived: number;
  totalSharesReceived: number;
  followersCount: number;
  followingCount: number;
  kindBreakdown: { kind: VoxPostKind; count: number }[];
  topPosts: { id: string; title: string; likesCount: number; commentsCount: number; sharesCount: number }[];
}

export type VoxStoryKind = 'image' | 'text' | 'audio';

export interface VoxStory {
  id: string;
  authorId: string;
  kind: VoxStoryKind;
  mediaPath: string | null;
  caption: string;
  bgGradient: string;
  durationSec: number | null;
  createdAt: number;
  expiresAt: number;
  viewedByMe: boolean;
  viewsCount: number;
  author?: VoxUser;
}

export interface VoxStoryGroup {
  author: VoxUser;
  stories: VoxStory[];
  hasUnviewed: boolean;
  latestAt: number;
}

export const VOX_CATEGORIES = [
  'Général',
  'Voix & Récits',
  'Musique & Son',
  'Podcasts',
  'Événements & Affiches',
  'Photographie',
  'Culture & Idées',
  'Apprentissage',
  'Art & Design',
  'Actualités',
] as const;

export interface VoxGroup {
  id: string;
  name: string;
  description: string;
  category: string;
  privacy: 'public' | 'private';
  creatorId: string;
  creator?: VoxUser;
  membersCount: number;
  postsCount: number;
  isMember: boolean;
  createdAt: number;
}

export interface VoxGroupPost {
  id: string;
  groupId: string;
  authorId: string;
  author?: VoxUser;
  body: string;
  createdAt: number;
}

export interface VoxPageEntity {
  id: string;
  name: string;
  category: string;
  description: string;
  creatorId: string;
  creator?: VoxUser;
  followersCount: number;
  postsCount: number;
  isFollowing: boolean;
  createdAt: number;
}

export interface VoxPagePost {
  id: string;
  pageId: string;
  authorId: string;
  author?: VoxUser;
  body: string;
  createdAt: number;
}

