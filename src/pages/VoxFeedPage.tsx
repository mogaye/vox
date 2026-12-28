import React, { useState } from 'react';
import {
  FileText,
  Globe,
  Image as ImageIcon,
  Mic,
  Send,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import type {
  VoxCollection,
  VoxConversation,
  VoxPost,
  VoxPostKind,
  VoxUser,
  VoxVisibility,
} from '../types/vox';
import { getVoxClient } from '../api/client';
import { VoxAvatar, VoxEmptyIllustration, VoxWelcomeIllustration } from '../components/VoxGraphics';
import { VoxPostCard } from '../components/VoxPostCard';
import { MobileFeedView } from '../components/MobileFeedView';
import { useIsMobile } from '../hooks/useIsMobile';

interface VoxFeedPageProps {
  posts: VoxPost[];
  drafts: VoxPost[];
  knownUsers?: VoxUser[];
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
  knownUsers = [],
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
  const client = getVoxClient();
  const isMobile = useIsMobile();
  const [quickText, setQuickText] = useState('');
  const [quickVisibility, setQuickVisibility] = useState<VoxVisibility>('public');
  const [sendingQuick, setSendingQuick] = useState(false);

  if (isMobile) {
    return (
      <MobileFeedView
        posts={posts}
        drafts={drafts}
        knownUsers={knownUsers}
        loading={loading}
        activeTab={activeTab}
        showDrafts={showDrafts}
        currentUser={currentUser}
        token={token}
        webUrl={webUrl}
        socialAudioActiveId={socialAudioActiveId}
        socialAudioPlaying={socialAudioPlaying}
        socialAudioTime={socialAudioTime}
        socialAudioDuration={socialAudioDuration}
        collections={collections}
        conversations={conversations}
        onChangeTab={onChangeTab}
        onToggleDrafts={onToggleDrafts}
        onOpenComposer={onOpenComposer}
        onOpenAuth={onOpenAuth}
        onToggleSocialAudio={onToggleSocialAudio}
        onOpenAuthor={onOpenAuthor}
        onOpenHandle={onOpenHandle}
        onOpenTag={onOpenTag}
        onOpenPost={onOpenPost}
        onOpenDiscover={onOpenDiscover}
        onPostMutated={onPostMutated}
        onToast={onToast}
      />
    );
  }

  const tabs: { id: 'for_you' | 'following' | 'trending' | 'world'; label: string }[] = [
    { id: 'for_you', label: 'Pour toi' },
    { id: 'following', label: 'Abonnements' },
    { id: 'trending', label: 'Tendances' },
    { id: 'world', label: 'Monde' },
  ];

  const displayedList = showDrafts ? drafts : posts;

  const handleQuickSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !token) {
      onOpenAuth('login');
      return;
    }
    if (!quickText.trim()) {
      onOpenComposer('text');
      return;
    }
    setSendingQuick(true);
    try {
      await client.voxCreatePost(token, {
        kind: 'text',
        status: 'published',
        visibility: quickVisibility,
        body: quickText.trim(),
        category: 'Général',
        language: currentUser.language || 'fr',
        country: currentUser.country || '',
        media: {},
      });
      setQuickText('');
      onToast('Publication envoyée sur VOX !');
      onPostMutated();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Envoi impossible');
    } finally {
      setSendingQuick(false);
    }
  };

  return (
    <div className="vox-feed-column vox-page-enter" style={{ paddingBottom: 14 }}>
      {/* En-tête épuré façon maquette : Fil VOX à gauche, onglets discrets à droite */}
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, padding: '2px 4px' }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em' }}>
          Fil VOX
        </h1>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          {tabs.map((t) => {
            const active = !showDrafts && activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (showDrafts) onToggleDrafts();
                  onChangeTab(t.id);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '4px 2px',
                  fontSize: 13.5,
                  fontWeight: active ? 700 : 500,
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                  transition: 'color 0.15s ease',
                }}
              >
                {t.label}
              </button>
            );
          })}

          {currentUser && drafts.length > 0 && (
            <button
              type="button"
              onClick={onToggleDrafts}
              style={{
                background: showDrafts ? '#14151A' : 'none',
                color: showDrafts ? '#FFFFFF' : '#315BFF',
                border: '1px solid var(--border-subtle)',
                borderRadius: 999,
                padding: '3px 10px',
                fontSize: 12,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <FileText size={12} /> Brouillons ({drafts.length})
            </button>
          )}
        </div>
      </div>

      {/* Carte d'accueil Vitrine lorsqu'aucun utilisateur n'est connecté */}
      {!currentUser && (
        <div
          className="vox-post-card pastel-0"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            alignItems: 'center',
            gap: 18,
          }}
        >
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.1em', color: '#315BFF' }}>
              VOX — YOUR VOICE. YOUR WORLD.
            </div>
            <h2 style={{ margin: '6px 0 8px', fontSize: 21, fontWeight: 800, lineHeight: 1.25 }}>
              Partagez vos idées, photos, affiches et votre voix
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              Aucun compte par défaut n’est créé automatiquement. Parcourez le fil public, explorez les créateurs ou créez votre profil VOX.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 9, marginTop: 14 }}>
              <button className="btn btn-primary" onClick={() => onOpenAuth('register')}>
                <UserPlus size={15} /> Créer un compte
              </button>
              <button className="btn" onClick={() => onOpenAuth('login')}>
                Connexion
              </button>
              <button className="btn btn-ghost" style={{ color: '#315BFF' }} onClick={onOpenDiscover}>
                Explorer VOX →
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <VoxWelcomeIllustration width={215} />
          </div>
        </div>
      )}

      {/* Fil des publications */}
      {loading && posts.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="vox-skeleton" style={{ height: 170, borderRadius: 22 }} />
          <div className="vox-skeleton" style={{ height: 220, borderRadius: 22 }} />
        </div>
      ) : displayedList.length === 0 ? (
        <div className="glass-card" style={{ padding: '38px 24px', textAlign: 'center' }}>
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
        displayedList.map((post, idx) =>
          showDrafts ? (
            <div
              key={post.id}
              className="vox-post-card pastel-1"
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <div>
                <div style={{ fontWeight: 700 }}>{post.title || 'Brouillon sans titre'}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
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

      {/* Compositeur flottant bas du fil façon maquette */}
      <form className="vox-floating-composer" onSubmit={handleQuickSend}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <VoxAvatar
            name={currentUser?.displayName ?? 'VOX'}
            avatarPath={currentUser?.avatarPath}
            size={34}
          />
          <input
            className="search-pill"
            style={{
              height: 38,
              padding: '0 14px',
              borderRadius: 12,
              flex: 1,
            }}
            placeholder={currentUser ? 'Partager une idée, photo, affiche ou voix…' : 'Connectez-vous pour partager sur VOX…'}
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            onFocus={() => {
              if (!currentUser) onOpenAuth('login');
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '5px 10px', fontSize: 12.5, color: 'var(--text-secondary)' }}
              onClick={() => (currentUser ? onOpenComposer('audio') : onOpenAuth('login'))}
            >
              <Mic size={14} color="#315BFF" /> Audio
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '5px 10px', fontSize: 12.5, color: 'var(--text-secondary)' }}
              onClick={() => (currentUser ? onOpenComposer('photo') : onOpenAuth('login'))}
            >
              <ImageIcon size={14} color="#0F7B5F" /> Image
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '5px 10px', fontSize: 12.5, color: 'var(--text-secondary)' }}
              onClick={() => (currentUser ? onOpenComposer('poster') : onOpenAuth('login'))}
            >
              <Sparkles size={14} color="#852BFF" /> Poster
            </button>

            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 4 }}>
              <Globe size={13} color="var(--text-muted)" />
              <select
                className="select-input"
                style={{ padding: '3px 8px', fontSize: 12, border: 'none', background: 'transparent' }}
                value={quickVisibility}
                onChange={(e) => setQuickVisibility(e.target.value as VoxVisibility)}
              >
                <option value="public">Public</option>
                <option value="followers">Abonnés</option>
                <option value="private">Privé</option>
              </select>
            </span>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={sendingQuick}
            style={{ padding: '7px 20px', fontSize: 13 }}
          >
            <Send size={13} /> {sendingQuick ? 'Envoi…' : 'Publier'}
          </button>
        </div>
      </form>
    </div>
  );
};
