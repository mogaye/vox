import React from 'react';
import {
  BarChart3,
  BookOpen,
  Copy,
  ExternalLink,
  Flame,
  HelpCircle,
  Music2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { AppPage } from '../types/audio';
import type { VoxPost, VoxUser } from '../types/vox';
import { getVoxClient } from '../api/client';
import { VoxAvatar } from './VoxGraphics';

interface VoxRightRailProps {
  posts: VoxPost[];
  suggestedUsers: VoxUser[];
  currentUser: VoxUser | null;
  token: string | null;
  webUrl: string | null;
  onOpenTag: (tag: string) => void;
  onOpenHandle: (handle: string) => void;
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
  webUrl,
  onOpenTag,
  onOpenHandle,
  onNavigate,
  onRequireAuth,
  onRefreshSocial,
  onToast,
}) => {
  const client = getVoxClient();

  // Extraire les hashtags réels les plus actifs du fil
  const tagMap = new Map<string, number>();
  for (const p of posts) {
    for (const t of p.hashtags) {
      tagMap.set(t, (tagMap.get(t) ?? 0) + 1);
    }
  }
  const topTags = Array.from(tagMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const visibleSuggestions = suggestedUsers
    .filter((u) => u.id !== currentUser?.id)
    .slice(0, 4);

  const shareBase = webUrl || (typeof window !== 'undefined' && window.location.protocol !== 'file:' ? window.location.origin : 'http://127.0.0.1:4310');

  return (
    <aside className="vox-right-rail" aria-label="Panneau latéral VOX">
      {/* Tendances (Vague) */}
      <section className="glass-card" style={{ padding: 15 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Flame size={15} color="#B44AFF" /> Tendances
          </h3>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ fontSize: 11.5, padding: '2px 7px', color: '#20D9FF' }}
            onClick={() => onNavigate('vox_discover')}
          >
            Explorer
          </button>
        </div>

        {topTags.length === 0 ? (
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Les sujets `#tag` apparaîtront ici dès les premières publications.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {topTags.map(([tag, count]) => (
              <button
                key={tag}
                type="button"
                className="nav-item"
                style={{ justifyContent: 'space-between', padding: '7px 10px', fontSize: 13 }}
                onClick={() => onOpenTag(tag)}
              >
                <span style={{ color: '#20D9FF', fontWeight: 600 }}>#{tag}</span>
                <span className="nav-badge">{count}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Suggestions de créateurs */}
      <section className="glass-card" style={{ padding: 15 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Users size={15} color="#20D9FF" /> Suggestions
          </h3>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ fontSize: 11.5, padding: '2px 7px', color: '#20D9FF' }}
            onClick={() => onNavigate('vox_search')}
          >
            Annuaire
          </button>
        </div>

        {visibleSuggestions.length === 0 ? (
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Aucun autre membre inscrit pour le moment.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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
                    gap: 9,
                    minWidth: 0,
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    textAlign: 'left',
                    flex: 1,
                  }}
                >
                  <VoxAvatar name={u.displayName} avatarPath={u.avatarPath} size={34} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {u.displayName}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#20D9FF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      @{u.handle}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  className={`btn ${u.isFollowing ? '' : 'btn-primary'}`}
                  style={{ padding: '4px 10px', fontSize: 11.5, flexShrink: 0 }}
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
      </section>

      {/* Liens du réseau social VOX (Web, Statistiques, Audio local) */}
      <section className="glass-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
          Liens rapides VOX
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn"
            style={{ fontSize: 11.5, padding: '5px 10px' }}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(shareBase);
                onToast(`Lien VOX copié : ${shareBase}`);
              } catch {
                onToast(shareBase);
              }
            }}
          >
            <Copy size={12} /> Copier l’URL Web
          </button>
          {typeof window !== 'undefined' && window.location.protocol === 'file:' && (
            <button
              type="button"
              className="btn"
              style={{ fontSize: 11.5, padding: '5px 10px' }}
              onClick={() => client.voxOpenExternalUrl(shareBase)}
            >
              <ExternalLink size={12} /> Ouvrir sur le Web
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 2 }}>
          {currentUser && (
            <button
              type="button"
              className="nav-item"
              style={{ padding: '6px 9px', fontSize: 12.5 }}
              onClick={() => onNavigate('vox_stats')}
            >
              <BarChart3 size={14} color="#20D9FF" /> Observatoire (Mes statistiques)
            </button>
          )}
          <button
            type="button"
            className="nav-item"
            style={{ padding: '6px 9px', fontSize: 12.5 }}
            onClick={() => onNavigate('all')}
          >
            <Music2 size={14} color="#B44AFF" /> Mon Audio Local (appareil)
          </button>
        </div>

        <div
          style={{
            marginTop: 4,
            paddingTop: 8,
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            fontSize: 11.5,
            color: 'var(--text-muted)',
          }}
        >
          <button
            type="button"
            className="vox-inline-link"
            style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
            onClick={() => onNavigate('vox_legal')}
          >
            <BookOpen size={12} /> Vie privée & Légal
          </button>
          <button
            type="button"
            className="vox-inline-link"
            style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
            onClick={() => onNavigate('vox_help')}
          >
            <HelpCircle size={12} /> Centre d’aide
          </button>
        </div>
      </section>
    </aside>
  );
};
