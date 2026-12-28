import React, { useEffect, useState } from 'react';
import { Compass, Flame, Search, UserCheck, UserPlus } from 'lucide-react';
import type { VoxCollection, VoxConversation, VoxPost, VoxPostKind, VoxUser } from '../types/vox';
import { VOX_CATEGORIES } from '../types/vox';
import { getVoxClient } from '../api/client';
import { VoxAvatar, VoxEmptyIllustration } from '../components/VoxGraphics';
import { VoxPostCard } from '../components/VoxPostCard';

interface VoxDiscoverPageProps {
  initialQuery?: string;
  initialCategory?: string;
  mode?: 'discover' | 'search';
  currentUser: VoxUser | null;
  token: string | null;
  webUrl?: string | null;
  socialAudioActiveId: string | null;
  socialAudioPlaying: boolean;
  socialAudioTime: number;
  socialAudioDuration: number;
  collections: VoxCollection[];
  conversations: VoxConversation[];
  onToggleSocialAudio: (post: VoxPost) => void;
  onOpenAuthor: (userId: string) => void;
  onOpenHandle: (handle: string) => void;
  onOpenTag: (tag: string) => void;
  onOpenPost: (postId: string) => void;
  onEditPost: (post: VoxPost) => void;
  onRequireAuth: () => void;
  onPostMutated: () => void;
  onToast: (msg: string) => void;
}

export const VoxDiscoverPage: React.FC<VoxDiscoverPageProps> = ({
  initialQuery = '',
  initialCategory = 'all',
  mode = 'discover',
  currentUser,
  token,
  webUrl = null,
  socialAudioActiveId,
  socialAudioPlaying,
  socialAudioTime,
  socialAudioDuration,
  collections,
  conversations,
  onToggleSocialAudio,
  onOpenAuthor,
  onOpenHandle,
  onOpenTag,
  onOpenPost,
  onEditPost,
  onRequireAuth,
  onPostMutated,
  onToast,
}) => {
  const client = getVoxClient();
  const [query, setQuery] = useState(initialQuery);
  const [radarTab, setRadarTab] = useState<'all' | 'people' | 'posts' | 'tags'>('all');

  useEffect(() => {
    if (initialQuery !== undefined && initialQuery !== '') {
      setQuery(initialQuery);
    }
  }, [initialQuery]);
  const [kindFilter, setKindFilter] = useState<VoxPostKind | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [langFilter, setLangFilter] = useState('all');

  useEffect(() => {
    setCategoryFilter(initialCategory);
  }, [initialCategory]);

  const [users, setUsers] = useState<VoxUser[]>([]);
  const [posts, setPosts] = useState<VoxPost[]>([]);

  const load = async () => {
    const [uList, pList] = await Promise.all([
      client.voxListUsers(token, query),
      client.voxListFeed(token, {
        tab: 'trending',
        kind: kindFilter,
        category: categoryFilter,
        language: langFilter,
        query,
      }),
    ]);
    setUsers(uList);
    setPosts(pList);
  };

  useEffect(() => {
    load();
  }, [query, kindFilter, categoryFilter, langFilter, token]);

  // Sujets / hashtags populaires extraits des publications réelles
  const tagCounts = new Map<string, number>();
  for (const p of posts) {
    for (const t of p.hashtags) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
  }
  const trendingTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  return (
    <div className="vox-page-enter" style={{ maxWidth: 920, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 22, display: 'flex', alignItems: 'center', gap: 9 }}>
          <Compass size={22} color="#20D9FF" />{' '}
          {mode === 'search' ? 'Recherche globale VOX (Radar)' : 'Découverte & Mosaïque VOX'}
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
          Explorez les créateurs, photographies, posters, textes, audios et sujets #tendances de la communauté.
        </p>
      </div>

      {/* Onglets Radar */}
      <div className="vox-tabs-bar">
        {[
          { id: 'all', label: 'Tout' },
          { id: 'people', label: `Personnes (${users.length})` },
          { id: 'posts', label: `Publications (${posts.length})` },
          { id: 'tags', label: `Sujets # (${trendingTags.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`vox-tab ${radarTab === t.id ? 'active' : ''}`}
            onClick={() => setRadarTab(t.id as typeof radarTab)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Recherche globale & filtres */}
      <div className="glass-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={15} color="#A5A5B8" style={{ position: 'absolute', left: 13 }} />
          <input
            className="search-input"
            placeholder="Rechercher un créateur, hashtag, sujet, audio ou poster…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <select
            className="select-input"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as VoxPostKind | 'all')}
          >
            <option value="all">Tous les formats</option>
            <option value="text">Textes</option>
            <option value="photo">Photos</option>
            <option value="multi_photo">Galeries</option>
            <option value="poster">Posters & Affiches</option>
            <option value="audio">Audios & Podcasts VOX</option>
            <option value="combined">Combinés</option>
          </select>

          <select
            className="select-input"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">Toutes les catégories</option>
            {VOX_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            className="select-input"
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
          >
            <option value="all">Toutes les langues</option>
            <option value="fr">Français</option>
            <option value="en">Anglais</option>
            <option value="ar">Arabe</option>
            <option value="es">Espagnol</option>
            <option value="de">Allemand</option>
          </select>
        </div>

        {trendingTags.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Flame size={14} color="#B44AFF" />
            <span style={{ fontSize: 12, color: '#A5A5B8' }}>Tendances :</span>
            {trendingTags.map(([tag, cnt]) => (
              <button
                key={tag}
                className="btn"
                style={{ padding: '3px 10px', fontSize: 12 }}
                onClick={() => onOpenTag(tag)}
              >
                #{tag} ({cnt})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Créateurs inscrits */}
      {(radarTab === 'all' || radarTab === 'people') && (
      <section>
        <h2 style={{ margin: '0 0 10px', fontSize: 16 }}>Créateurs & Membres ({users.length})</h2>
        {users.length === 0 ? (
          <div className="glass-card" style={{ padding: 24, textAlign: 'center', color: '#A5A5B8' }}>
            Aucun utilisateur inscrit ne correspond à votre recherche pour le moment.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 12 }}>
            {users.slice(0, 8).map((u) => (
              <div
                key={u.id}
                className="glass-card interactive-card"
                style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
                  onClick={() => onOpenAuthor(u.id)}
                >
                  <VoxAvatar name={u.displayName} avatarPath={u.avatarPath} size={42} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {u.displayName}
                    </div>
                    <div style={{ fontSize: 12, color: '#20D9FF' }}>@{u.handle}</div>
                  </div>
                </div>
                {u.bio && (
                  <div style={{ fontSize: 12, color: '#A5A5B8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {u.bio}
                  </div>
                )}
                {currentUser?.id !== u.id && (
                  <button
                    className={`btn ${u.isFollowing ? '' : 'btn-primary'}`}
                    style={{ padding: '5px 10px', fontSize: 12 }}
                    onClick={async () => {
                      if (!token) return onRequireAuth();
                      await client.voxToggleFollow(token, u.id);
                      await load();
                    }}
                  >
                    {u.isFollowing ? <UserCheck size={13} /> : <UserPlus size={13} />}
                    {u.isFollowing ? 'Abonné' : 'Suivre'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      {/* Publications filtrées */}
      {(radarTab === 'all' || radarTab === 'posts') && (
      <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 style={{ margin: 0, fontSize: 16 }}>Publications ({posts.length})</h2>
        {posts.length === 0 ? (
          <div className="glass-card" style={{ padding: 36, textAlign: 'center' }}>
            <VoxEmptyIllustration label="Aucune publication ne correspond à ces critères." />
          </div>
        ) : (
          posts.map((p) => (
            <VoxPostCard
              key={p.id}
              post={p}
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
              onEditPost={onEditPost}
              onRequireAuth={onRequireAuth}
              onPostMutated={() => {
                load();
                onPostMutated();
              }}
              onToast={onToast}
            />
          ))
        )}
      </section>
      )}
    </div>
  );
};
