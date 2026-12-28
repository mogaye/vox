import React from 'react';
import {
  FileText,
  Flame,
  Globe,
  Image as ImageIcon,
  Mic,
  PenLine,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import type { VoxCollection, VoxConversation, VoxPost, VoxPostKind, VoxUser } from '../types/vox';
import { VoxAvatar, VoxEmptyIllustration, VoxWelcomeIllustration } from '../components/VoxGraphics';
import { VoxPostCard } from '../components/VoxPostCard';

interface VoxFeedPageProps {
  posts: VoxPost[];
  drafts: VoxPost[];
  loading?: boolean;
  activeTab: 'for_you' | 'following' | 'trending' | 'world';
  showDrafts: boolean;
  currentUser: VoxUser | null;
  token: string | null;
  webUrl?: string | null;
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

export const VoxFeedPage: React.FC<VoxFeedPageProps> = ({
  posts,
  drafts,
  loading = false,
  activeTab,
  showDrafts,
  currentUser,
  token,
  webUrl = null,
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
  const tabs: { id: 'for_you' | 'following' | 'trending' | 'world'; label: string; icon: React.ReactNode }[] = [
    { id: 'for_you', label: 'Pour toi', icon: <Sparkles size={14} /> },
    { id: 'following', label: 'Abonnements', icon: <Users size={14} /> },
    { id: 'trending', label: 'Tendances', icon: <Flame size={14} /> },
    { id: 'world', label: 'Monde', icon: <Globe size={14} /> },
  ];

  const displayedList = showDrafts ? drafts : posts;

  return (
    <div className="vox-feed-column vox-page-enter">
      {/* Design Vitrine en 2 colonnes lorsqu'aucun utilisateur n'est connecté */}
      {!currentUser && (
        <div
          className="glass-card"
          style={{
            padding: '22px 24px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            alignItems: 'center',
            gap: 20,
            borderColor: 'rgba(180, 74, 255, 0.34)',
          }}
        >
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.1em', color: '#20D9FF' }}>
              VOX — YOUR VOICE. YOUR WORLD.
            </div>
            <h1 style={{ margin: '6px 0 8px', fontSize: 23, fontWeight: 800, lineHeight: 1.25 }}>
              Partagez vos idées, photos, affiches et votre voix
            </h1>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              Aucun compte par défaut n’est créé automatiquement. Parcourez le fil public, explorez les créateurs ou créez votre profil VOX en 3 étapes.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 9, marginTop: 15 }}>
              <button className="btn btn-primary" onClick={() => onOpenAuth('register')}>
                <UserPlus size={15} /> Créer un compte
              </button>
              <button className="btn" onClick={() => onOpenAuth('login')}>
                Connexion
              </button>
              <button className="btn btn-ghost" style={{ color: '#20D9FF' }} onClick={onOpenDiscover}>
                Explorer VOX →
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <VoxWelcomeIllustration width={230} />
          </div>
        </div>
      )}

      {/* Navigation du fil (Pour toi / Abonnements / Tendances / Monde) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {tabs.map((t) => {
            const active = !showDrafts && activeTab === t.id;
            return (
              <button
                key={t.id}
                className={`btn ${active ? 'btn-primary' : ''}`}
                style={{ padding: '7px 14px', fontSize: 13 }}
                onClick={() => {
                  if (showDrafts) onToggleDrafts();
                  onChangeTab(t.id);
                }}
              >
                {t.icon} {t.label}
              </button>
            );
          })}
        </div>

        {currentUser && drafts.length > 0 && (
          <button
            className={`btn ${showDrafts ? 'btn-primary' : ''}`}
            style={{ padding: '6px 12px', fontSize: 12.5 }}
            onClick={onToggleDrafts}
          >
            <FileText size={14} /> Brouillons ({drafts.length})
          </button>
        )}
      </div>

      {/* Zone de création rapide en haut du fil */}
      <div className="vox-post-card" style={{ padding: '14px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <VoxAvatar
            name={currentUser?.displayName ?? 'Visiteur VOX'}
            avatarPath={currentUser?.avatarPath}
            size={40}
          />
          <button
            className="btn"
            style={{
              flex: 1,
              justifyContent: 'flex-start',
              color: '#A5A5B8',
              background: 'rgba(255,255,255,0.04)',
              padding: '10px 16px',
            }}
            onClick={() => (currentUser ? onOpenComposer('text') : onOpenAuth('login'))}
          >
            Écrire quelque chose sur VOX…
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
          <button
            className="btn"
            style={{ fontSize: 12.5, padding: '6px 12px' }}
            onClick={() => (currentUser ? onOpenComposer('text') : onOpenAuth('login'))}
          >
            <PenLine size={14} color="#B44AFF" /> Texte
          </button>
          <button
            className="btn"
            style={{ fontSize: 12.5, padding: '6px 12px' }}
            onClick={() => (currentUser ? onOpenComposer('photo') : onOpenAuth('login'))}
          >
            <ImageIcon size={14} color="#20D9FF" /> Ajouter une photo
          </button>
          <button
            className="btn"
            style={{ fontSize: 12.5, padding: '6px 12px' }}
            onClick={() => (currentUser ? onOpenComposer('poster') : onOpenAuth('login'))}
          >
            <Sparkles size={14} color="#852BFF" /> Publier un poster
          </button>
          <button
            className="btn"
            style={{ fontSize: 12.5, padding: '6px 12px' }}
            onClick={() => (currentUser ? onOpenComposer('audio') : onOpenAuth('login'))}
          >
            <Mic size={14} color="#315BFF" /> Enregistrer un audio
          </button>
        </div>
      </div>

      {/* Fil des publications */}
      {loading && posts.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="vox-skeleton" style={{ height: 150 }} />
          <div className="vox-skeleton" style={{ height: 220 }} />
        </div>
      ) : displayedList.length === 0 ? (
        <div className="glass-card" style={{ padding: '40px 24px', textAlign: 'center' }}>
          <VoxEmptyIllustration
            label={
              showDrafts
                ? 'Vous n’avez aucun brouillon enregistré.'
                : activeTab === 'following' && currentUser
                  ? 'Abonnez-vous à des créateurs dans Découverte pour voir leurs publications ici.'
                  : 'Aucune publication sur VOX pour le moment. Soyez le premier à partager votre voix !'
            }
          />
          {currentUser && !showDrafts && (
            <button
              className="btn btn-primary"
              style={{ marginTop: 14 }}
              onClick={() => onOpenComposer('text')}
            >
              Créer ma première publication
            </button>
          )}
        </div>
      ) : (
        displayedList.map((post) =>
          showDrafts ? (
            <div
              key={post.id}
              className="vox-post-card"
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <div>
                <div style={{ fontWeight: 700 }}>{post.title || 'Brouillon sans titre'}</div>
                <div style={{ fontSize: 12.5, color: '#A5A5B8' }}>
                  {post.body.slice(0, 100) || 'Contenu multimédia'}
                </div>
              </div>
              <button className="btn btn-primary" onClick={() => onOpenComposer(post.kind, post)}>
                Reprendre
              </button>
            </div>
          ) : (
            <VoxPostCard
              key={post.id}
              post={post}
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
  );
};
