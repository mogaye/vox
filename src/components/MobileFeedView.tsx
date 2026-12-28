import React from 'react';
import {
  FileText,
  Image as ImageIcon,
  Mic,
  Plus,
  Sparkles,
} from 'lucide-react';
import type {
  VoxCollection,
  VoxConversation,
  VoxPost,
  VoxPostKind,
  VoxStoryGroup,
  VoxUser,
} from '../types/vox';
import { VoxAvatar, VoxEmptyIllustration } from './VoxGraphics';
import { VoxPostCard } from './VoxPostCard';

interface MobileFeedViewProps {
  posts: VoxPost[];
  drafts: VoxPost[];
  storyGroups: VoxStoryGroup[];
  knownUsers: VoxUser[];
  loading: boolean;
  activeTab: 'for_you' | 'following' | 'trending' | 'world';
  showDrafts: boolean;
  currentUser: VoxUser | null;
  token: string | null;
  webUrl: string | null;
  socialAudioActiveId: string | null;
  socialAudioPlaying: boolean;
  socialAudioTime: number;
  socialAudioDuration: number;
  collections: VoxCollection[];
  conversations: VoxConversation[];
  onChangeTab: (tab: 'for_you' | 'following' | 'trending' | 'world') => void;
  onToggleDrafts: () => void;
  onOpenComposer: (kind: VoxPostKind, draft?: VoxPost | null) => void;
  onOpenStoryCreator: () => void;
  onOpenStoryViewer: (groupIndex: number) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onToggleSocialAudio: (post: VoxPost) => void;
  onOpenAuthor: (userId: string) => void;
  onOpenHandle: (handle: string) => void;
  onOpenTag: (tag: string) => void;
  onOpenPost: (postId: string) => void;
  onOpenDiscover: () => void;
  onPostMutated: () => void;
  onToast: (msg: string) => void;
}

export const MobileFeedView: React.FC<MobileFeedViewProps> = ({
  posts,
  drafts,
  storyGroups,
  knownUsers,
  loading,
  activeTab,
  showDrafts,
  currentUser,
  token,
  webUrl,
  socialAudioActiveId,
  socialAudioPlaying,
  socialAudioTime,
  socialAudioDuration,
  collections,
  conversations,
  onToggleDrafts,
  onOpenComposer,
  onOpenStoryCreator,
  onOpenStoryViewer,
  onOpenAuth,
  onToggleSocialAudio,
  onOpenAuthor,
  onOpenHandle,
  onOpenTag,
  onOpenPost,
  onOpenDiscover,
  onPostMutated,
  onToast,
}) => {
  const displayedList = showDrafts ? drafts : posts;

  return (
    <div className="vox-m-feed vox-page-enter">
      {/* Ligne 2 : Bouton Créer (rond avec +) suivi des stories des amis uniquement en rang horizontal */}
      <section className="vox-m-stories-strip" aria-label="Créer et stories de vos amis">
        <button
          type="button"
          className="vox-m-story-item"
          onClick={() => (currentUser ? onOpenStoryCreator() : onOpenAuth('register'))}
          aria-label="Créer une story"
        >
          <span className="vox-m-story-ring vox-m-story-self">
            <span className="vox-m-story-inner">
              {currentUser ? (
                <VoxAvatar name={currentUser.displayName} avatarPath={currentUser.avatarPath} size={50} />
              ) : (
                <span className="vox-m-story-icon-bg">
                  <Plus size={22} strokeWidth={2.4} />
                </span>
              )}
            </span>
            <span className="vox-m-story-plus" aria-hidden="true">
              <Plus size={12} strokeWidth={3} />
            </span>
          </span>
          <span className="vox-m-story-label">Créer</span>
        </button>

        {storyGroups.map((group, idx) => {
          const isMe = currentUser?.id === group.author.id;
          return (
            <button
              key={group.author.id}
              type="button"
              className="vox-m-story-item"
              onClick={() => onOpenStoryViewer(idx)}
              aria-label={`Story de ${group.author.displayName}`}
            >
              <span
                className={`vox-m-story-ring ${group.hasUnviewed ? 'vox-m-story-ring-unviewed' : 'vox-m-story-ring-viewed'}`}
              >
                <span className="vox-m-story-inner">
                  <VoxAvatar name={group.author.displayName} avatarPath={group.author.avatarPath} size={50} />
                </span>
              </span>
              <span className="vox-m-story-label">
                {isMe ? 'Ma story' : group.author.displayName.split(' ')[0]}
              </span>
            </button>
          );
        })}

        {currentUser && drafts.length > 0 && (
          <button
            type="button"
            className={`vox-m-tab-pill ${showDrafts ? 'active' : ''}`}
            onClick={onToggleDrafts}
            style={{ marginLeft: 'auto', alignSelf: 'center', flexShrink: 0 }}
          >
            <FileText size={12} /> Brouillons ({drafts.length})
          </button>
        )}
      </section>

      {/* Barre de publication rapide compacte */}
      <div className="vox-m-quick-bar">
        <button
          type="button"
          className="vox-m-quick-trigger"
          onClick={() => (currentUser ? onOpenComposer('text') : onOpenAuth('login'))}
        >
          <VoxAvatar
            name={currentUser?.displayName ?? 'R'}
            avatarPath={currentUser?.avatarPath}
            size={28}
          />
          <span className="vox-m-quick-placeholder">
            {currentUser ? 'Quoi de neuf sur RESONO ?' : 'Publier sur RESONO…'}
          </span>
        </button>

        <div className="vox-m-quick-icons">
          <button
            type="button"
            className="vox-m-quick-icon-btn"
            onClick={() => (currentUser ? onOpenComposer('audio') : onOpenAuth('login'))}
            aria-label="Publier un audio"
          >
            <Mic size={15} color="#2B6FFF" />
          </button>
          <button
            type="button"
            className="vox-m-quick-icon-btn"
            onClick={() => (currentUser ? onOpenComposer('photo') : onOpenAuth('login'))}
            aria-label="Publier une photo"
          >
            <ImageIcon size={15} color="#0F7B5F" />
          </button>
          <button
            type="button"
            className="vox-m-quick-icon-btn"
            onClick={() => (currentUser ? onOpenComposer('poster') : onOpenAuth('login'))}
            aria-label="Créer un poster"
          >
            <Sparkles size={15} color="#4B3BFF" />
          </button>
        </div>
      </div>

      {/* Liste directe des publications (plus de grand carré "Connecté/Connexion") */}
      <div className="vox-m-posts-stack">
        {loading && posts.length === 0 ? (
          <>
            <div className="vox-skeleton" style={{ height: 130, borderRadius: 16 }} />
            <div className="vox-skeleton" style={{ height: 160, borderRadius: 16 }} />
          </>
        ) : displayedList.length === 0 ? (
          <div className="vox-m-empty-card">
            <VoxEmptyIllustration
              label={
                showDrafts
                  ? 'Aucun brouillon enregistré.'
                  : activeTab === 'following' && currentUser
                    ? 'Ajoutez des amis pour suivre leurs publications ici.'
                    : 'Aucune publication pour le moment. Lancez le fil RESONO !'
              }
            />
            <button
              type="button"
              className="vox-m-cta-primary"
              style={{ marginTop: 10 }}
              onClick={() => (currentUser ? onOpenComposer('text') : onOpenDiscover())}
            >
              {currentUser ? 'Publier maintenant' : 'Explorer RESONO'}
            </button>
          </div>
        ) : (
          displayedList.map((post, idx) =>
            showDrafts ? (
              <div key={post.id} className="vox-m-draft-card">
                <div style={{ minWidth: 0 }}>
                  <div className="vox-m-draft-title">{post.title || 'Brouillon sans titre'}</div>
                  <div className="vox-m-draft-sub">
                    {post.body.slice(0, 90) || 'Contenu multimédia'}
                  </div>
                </div>
                <button
                  type="button"
                  className="vox-m-cta-primary vox-m-cta-sm"
                  onClick={() => onOpenComposer(post.kind, post)}
                >
                  Reprendre
                </button>
              </div>
            ) : (
              <VoxPostCard
                key={post.id}
                post={post}
                pastelIndex={idx}
                knownUsers={knownUsers}
                currentUser={currentUser}
                token={token}
                webUrl={webUrl}
                socialAudioActiveId={socialAudioActiveId}
                socialAudioPlaying={socialAudioPlaying}
                socialAudioTime={socialAudioTime}
                socialAudioDuration={socialAudioDuration}
                collections={collections}
                conversations={conversations}
                onToggleSocialAudio={onToggleSocialAudio}
                onOpenAuthor={onOpenAuthor}
                onOpenHandle={onOpenHandle}
                onOpenTag={onOpenTag}
                onOpenPost={onOpenPost}
                onEditPost={(p) => onOpenComposer(p.kind, p)}
                onRequireAuth={() => onOpenAuth('login')}
                onPostMutated={onPostMutated}
                onToast={onToast}
              />
            )
          )
        )}
      </div>
    </div>
  );
};
