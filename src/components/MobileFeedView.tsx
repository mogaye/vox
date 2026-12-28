import React from 'react';
import {
  FileText,
  Image as ImageIcon,
  Mic,
  Plus,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import type {
  VoxCollection,
  VoxConversation,
  VoxPost,
  VoxPostKind,
  VoxUser,
} from '../types/vox';
import { VoxAvatar, VoxEmptyIllustration } from './VoxGraphics';
import { VoxPostCard } from './VoxPostCard';

interface MobileFeedViewProps {
  posts: VoxPost[];
  drafts: VoxPost[];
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
  onChangeTab,
  onToggleDrafts,
  onOpenComposer,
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
      {/* Rangée compacte : uniquement Créer (+ vrais créateurs s'il y en a) */}
      <section className="vox-m-stories-strip" aria-label="Créer et créateurs">
        <button
          type="button"
          className="vox-m-story-item"
          onClick={() => (currentUser ? onOpenComposer('text') : onOpenAuth('register'))}
        >
          <span className="vox-m-story-ring vox-m-story-self">
            <span className="vox-m-story-inner">
              {currentUser ? (
                <VoxAvatar name={currentUser.displayName} avatarPath={currentUser.avatarPath} size={42} />
              ) : (
                <span className="vox-m-story-icon-bg">
                  <Plus size={18} />
                </span>
              )}
            </span>
            <span className="vox-m-story-plus" aria-hidden="true">
              <Plus size={10} strokeWidth={3} />
            </span>
          </span>
          <span className="vox-m-story-label">Créer</span>
        </button>

        {knownUsers.slice(0, 6).map((u) => (
          <button
            key={u.id}
            type="button"
            className="vox-m-story-item"
            onClick={() => onOpenAuthor(u.id)}
          >
            <span className="vox-m-story-ring vox-m-story-ring-user">
              <span className="vox-m-story-inner">
                <VoxAvatar name={u.displayName} avatarPath={u.avatarPath} size={42} />
              </span>
            </span>
            <span className="vox-m-story-label">{u.displayName.split(' ')[0]}</span>
          </button>
        ))}

        {currentUser && drafts.length > 0 && (
          <button
            type="button"
            className={`vox-m-tab-pill ${showDrafts ? 'active' : ''}`}
            onClick={onToggleDrafts}
            style={{ marginLeft: 'auto', alignSelf: 'center' }}
          >
            <FileText size={12} /> Brouillons ({drafts.length})
          </button>
        )}
      </section>

      {/* Carte d'accueil compacte (sans superposition) lorsqu'aucun compte n'est connecté */}
      {!currentUser && (
        <section className="vox-m-welcome-card">
          <div className="vox-m-welcome-glow" aria-hidden="true" />
          <span className="vox-m-eyebrow">VOX — Your Voice. Your World.</span>
          <h2 className="vox-m-welcome-title">
            Partagez vos idées, photos et votre voix
          </h2>
          <p className="vox-m-welcome-desc">
            Explorez les publications publiques ou créez votre profil VOX en quelques secondes.
          </p>
          <div className="vox-m-welcome-actions">
            <button
              type="button"
              className="vox-m-cta-primary"
              onClick={() => onOpenAuth('register')}
            >
              <UserPlus size={14} /> Créer un compte
            </button>
            <button
              type="button"
              className="vox-m-cta-secondary"
              onClick={() => onOpenAuth('login')}
            >
              Connexion
            </button>
          </div>
        </section>
      )}

      {/* Barre de création rapide compacte en flux normal (jamais superposée au contenu) */}
      <div className="vox-m-quick-bar">
        <button
          type="button"
          className="vox-m-quick-trigger"
          onClick={() => (currentUser ? onOpenComposer('text') : onOpenAuth('login'))}
        >
          <VoxAvatar
            name={currentUser?.displayName ?? 'V'}
            avatarPath={currentUser?.avatarPath}
            size={28}
          />
          <span className="vox-m-quick-placeholder">
            {currentUser ? 'Quoi de neuf sur VOX ?' : 'Exprimez-vous sur VOX…'}
          </span>
        </button>

        <div className="vox-m-quick-icons">
          <button
            type="button"
            className="vox-m-quick-icon-btn"
            onClick={() => (currentUser ? onOpenComposer('audio') : onOpenAuth('login'))}
            aria-label="Publier un audio"
          >
            <Mic size={15} color="#315BFF" />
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
            <Sparkles size={15} color="#852BFF" />
          </button>
        </div>
      </div>

      {/* Liste des publications */}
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
                    ? 'Abonnez-vous à des créateurs pour suivre leurs publications ici.'
                    : 'Aucune publication pour le moment. Lancez le fil VOX !'
              }
            />
            <button
              type="button"
              className="vox-m-cta-primary"
              style={{ marginTop: 10 }}
              onClick={() =>
                currentUser ? onOpenComposer('text') : onOpenDiscover()
              }
            >
              {currentUser ? 'Publier maintenant' : 'Explorer VOX'}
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
