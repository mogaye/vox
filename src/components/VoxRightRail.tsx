import React from 'react';
import {
  BarChart3,
  BookOpen,
  Camera,
  Flame,
  HelpCircle,
  Layers,
  Mic,
  Music2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import type { AppPage } from '../types/audio';
import type { VoxPost, VoxUser } from '../types/vox';
import { getVoxClient } from '../api/client';
import { getVoxMediaUrl } from '../utils/format';
import { VoxAvatar } from './VoxGraphics';

interface VoxRightRailProps {
  posts: VoxPost[];
  suggestedUsers: VoxUser[];
  currentUser: VoxUser | null;
  token: string | null;
  webUrl: string | null;
  onOpenTag: (tag: string) => void;
  onOpenHandle: (handle: string) => void;
  onOpenPost: (postId: string) => void;
  onOpenCategoryDiscover: (category: string) => void;
  onNavigate: (page: AppPage) => void;
  onRequireAuth: () => void;
  onRefreshSocial: () => Promise<void>;
  onToast: (msg: string) => void;
}

export const VoxRightRail: React.FC<VoxRightRailProps> = ({
  posts,
  suggestedUsers,
  currentUser,
  token,
  onOpenTag,
  onOpenHandle,
  onOpenPost,
  onOpenCategoryDiscover,
  onNavigate,
  onRequireAuth,
  onRefreshSocial,
}) => {
  const client = getVoxClient();

  // Sélectionner 2 publications visuelles pour le bloc Stories / Tendances en haut à droite
  const featuredStories = posts
    .filter((p) => p.media.poster?.path || (p.media.images && p.media.images.length > 0))
    .slice(0, 2);

  // Fallback sur les créateurs si aucun média encore publié
  const tagMap = new Map<string, number>();
  for (const p of posts) {
    for (const t of p.hashtags) {
      tagMap.set(t, (tagMap.get(t) ?? 0) + 1);
    }
  }
  const topTags = Array.from(tagMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const visibleSuggestions = suggestedUsers
    .filter((u) => u.id !== currentUser?.id)
    .slice(0, 3);

  return (
    <aside className="vox-right-rail" aria-label="Panneau latéral VOX" style={{ paddingLeft: 4 }}>
      {/* Section 1 : Stories / Tendances (2 cartes portrait façon maquette) */}
      <section>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Tendances</h3>
          <button
            type="button"
            onClick={() => onNavigate('vox_discover')}
            style={{ background: 'none', border: 'none', fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}
          >
            Explorer
          </button>
        </div>

        {featuredStories.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {featuredStories.map((st, idx) => {
              const rawMedia = st.media.poster?.path ?? st.media.images?.[0]?.path ?? null;
              const imgUrl = rawMedia ? getVoxMediaUrl(rawMedia) : null;
              return (
                <button
                  key={st.id}
                  type="button"
                  className="vox-story-card"
                  onClick={() => onOpenPost(st.id)}
                  title={st.title || 'Voir la publication'}
                >
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt=""
                      className="vox-natural-media"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        background:
                          idx === 0
                            ? 'linear-gradient(160deg, #93C5FD, #FDE68A)'
                            : 'linear-gradient(160deg, #FBCFE8, #C4B5FD)',
                      }}
                    />
                  )}
                  <div
                    style={{
                      position: 'absolute',
                      left: 7,
                      right: 7,
                      bottom: 7,
                      background: 'rgba(255, 255, 255, 0.94)',
                      color: '#14151A',
                      borderRadius: 999,
                      padding: '4px 8px 4px 4px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      boxShadow: '0 4px 12px rgba(0,0,0,0.16)',
                    }}
                  >
                    <VoxAvatar
                      name={st.author?.displayName ?? 'VOX'}
                      avatarPath={st.author?.avatarPath}
                      size={20}
                    />
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {st.author?.displayName ?? 'VOX'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="glass-card" style={{ padding: 14, fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Les cartes à la une apparaîtront ici dès les premières publications visuelles.
          </div>
        )}

        {topTags.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 10 }}>
            {topTags.map(([tag]) => (
              <button
                key={tag}
                type="button"
                onClick={() => onOpenTag(tag)}
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: '#315BFF',
                  background: 'rgba(49, 91, 255, 0.08)',
                  border: '1px solid rgba(49, 91, 255, 0.14)',
                  borderRadius: 999,
                  padding: '2px 9px',
                }}
              >
                <Flame size={10} style={{ verticalAlign: 'middle', marginRight: 3 }} />#{tag}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Section 2 : Suggestions (avatar + nom + bouton pill noir Suivre) */}
      <section>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Suggestions</h3>
        </div>

        {visibleSuggestions.length === 0 ? (
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Aucun autre membre inscrit pour le moment.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            {visibleSuggestions.map((u) => (
              <div
                key={u.id}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
              >
                <button
                  type="button"
                  onClick={() => onOpenHandle(u.handle)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    minWidth: 0,
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    textAlign: 'left',
                    flex: 1,
                  }}
                >
                  <VoxAvatar name={u.displayName} avatarPath={u.avatarPath} size={38} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {u.displayName}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      @{u.handle}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  className={`btn ${u.isFollowing ? '' : 'btn-primary'}`}
                  style={{ padding: '5px 13px', fontSize: 11.5, fontWeight: 700, flexShrink: 0 }}
                  onClick={async () => {
                    if (!token) return onRequireAuth();
                    await client.voxToggleFollow(token, u.id);
                    await onRefreshSocial();
                  }}
                >
                  {u.isFollowing ? <UserCheck size={12} /> : <UserPlus size={12} />}
                  {u.isFollowing ? 'Suivi' : 'Suivre'}
                </button>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => onNavigate('vox_search')}
          style={{
            marginTop: 10,
            background: 'none',
            border: 'none',
            padding: 0,
            fontSize: 12.5,
            fontWeight: 600,
            color: 'var(--text-muted)',
          }}
        >
          Voir tout
        </button>
      </section>

      {/* Section 3 : Recommandations 2x2 colorées façon maquette */}
      <section>
        <h3 style={{ margin: '0 0 10px', fontSize: 16, fontWeight: 800 }}>Recommandations</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button
            type="button"
            className="vox-rec-tile"
            onClick={() => onOpenCategoryDiscover('Podcasts')}
            style={{
              background: '#DCE7FA',
              color: '#1E293B',
              borderRadius: '50%',
            }}
          >
            <Mic size={20} color="#1E293B" />
            <span>Podcasts</span>
          </button>

          <button
            type="button"
            className="vox-rec-tile"
            onClick={() => onOpenCategoryDiscover('Musique & Son')}
            style={{
              background: '#F48FB1',
              color: '#14151A',
              borderRadius: '50%',
            }}
          >
            <Music2 size={20} color="#14151A" />
            <span>Musique</span>
          </button>

          <button
            type="button"
            className="vox-rec-tile"
            onClick={() => onOpenCategoryDiscover('Photographie')}
            style={{
              background: 'linear-gradient(135deg, #D1FAE5, #FDE68A)',
              color: '#14151A',
              borderRadius: '50%',
            }}
          >
            <Camera size={20} color="#14151A" />
            <span>Photos</span>
          </button>

          <button
            type="button"
            className="vox-rec-tile"
            onClick={() => onOpenCategoryDiscover('Événements & Affiches')}
            style={{
              background: '#C49BFF',
              color: '#14151A',
              borderRadius: 22,
            }}
          >
            <Layers size={20} color="#14151A" />
            <span>Affiches</span>
          </button>
        </div>
      </section>

      {/* Liens discrets en pied du panneau droit */}
      <div
        style={{
          marginTop: 4,
          paddingTop: 10,
          borderTop: '1px solid var(--border-subtle)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 10,
          fontSize: 11.5,
          color: 'var(--text-muted)',
        }}
      >
        {currentUser && (
          <button
            type="button"
            className="vox-inline-link"
            style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
            onClick={() => onNavigate('vox_stats')}
          >
            <BarChart3 size={12} /> Observatoire
          </button>
        )}
        <button
          type="button"
          className="vox-inline-link"
          style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
          onClick={() => onNavigate('vox_legal')}
        >
          <BookOpen size={12} /> Vie privée
        </button>
        <button
          type="button"
          className="vox-inline-link"
          style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
          onClick={() => onNavigate('vox_help')}
        >
          <HelpCircle size={12} /> Aide
        </button>
      </div>
    </aside>
  );
};
