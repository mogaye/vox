import React from 'react';
import {
  AlertCircle,
  Clock,
  Disc3,
  FolderPlus,
  Layers,
  ListMusic,
  Play,
  Search,
  Sparkles,
  Timer,
} from 'lucide-react';
import type { AppPage, AudioCategory, AudioTrack, Playlist } from '../types/audio';
import { CATEGORY_LABELS } from '../types/audio';
import {
  CATEGORY_COLORS,
  formatDuration,
  formatDurationLong,
  getArtworkUrl,
  getDisplayTitle,
} from '../utils/format';
import { CategoryArtwork, renderCategoryIcon } from '../components/CategoryArtwork';

interface HomePageProps {
  tracks: AudioTrack[];
  playlists: Playlist[];
  hasFolders: boolean;
  onNavigate: (page: AppPage) => void;
  onOpenCategory: (cat: AudioCategory) => void;
  onOpenPlaylist: (playlistId: string) => void;
  onPlayTrack: (track: AudioTrack, queue?: AudioTrack[]) => void;
  onFocusSearch: () => void;
  onAddFolderFlow: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  tracks,
  playlists,
  hasFolders,
  onNavigate,
  onOpenCategory,
  onOpenPlaylist,
  onPlayTrack,
  onFocusSearch,
  onAddFolderFlow,
}) => {
  const totalDuration = tracks.reduce((s, t) => s + (t.durationSec ?? 0), 0);
  const recentAdded = [...tracks].sort((a, b) => b.addedAt - a.addedAt).slice(0, 6);
  const recentPlayed = tracks
    .filter((t) => t.lastPlayedAt !== null)
    .sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0))
    .slice(0, 6);
  const toIdentify = tracks.filter((t) => t.category === 'unclassified');
  const smartPlaylists = playlists.filter((p) => p.kind === 'smart' && p.trackCount > 0).slice(0, 6);

  const catCounts = (Object.keys(CATEGORY_LABELS) as AudioCategory[])
    .map((cat) => ({
      cat,
      count: tracks.filter((t) => t.category === cat).length,
    }))
    .filter((c) => c.count > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      {/* Hero ouvert façon Spotify / Apple Music sur le background fluide */}
      <div
        style={{
          padding: '10px 4px 4px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 18,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div
            style={{
              width: 74,
              height: 74,
              borderRadius: 22,
              background:
                'linear-gradient(135deg, rgba(139,92,246,0.72), rgba(59,130,246,0.75) 55%, rgba(34,211,238,0.65))',
              border: '1px solid rgba(255,255,255,0.24)',
              boxShadow: '0 16px 40px rgba(16, 102, 198, 0.42), inset 0 1px 0 rgba(255,255,255,0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Disc3 size={34} color="#ffffff" />
          </div>
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 11,
                color: '#67e8f9',
                fontWeight: 700,
                letterSpacing: '0.09em',
                textTransform: 'uppercase',
              }}
            >
              <Sparkles size={12} /> Bibliothèque audio locale
            </div>
            <h1 style={{ margin: '2px 0 0', fontSize: 32, fontWeight: 800, letterSpacing: '-0.03em' }}>
              Aether Audio
            </h1>
            <p style={{ margin: '3px 0 0', color: 'var(--text-secondary)', fontSize: 13.5 }}>
              Vos sons locaux classés avec précision — lecture et intelligence 100 % privées.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          {tracks.length > 0 && (
            <button
              className="btn btn-primary"
              style={{ padding: '10px 20px', fontSize: 13.5 }}
              onClick={() => onPlayTrack(tracks[0], tracks)}
            >
              <Play size={15} fill="#05070e" /> Tout lire
            </button>
          )}
          <button className="btn" onClick={onFocusSearch}>
            <Search size={15} color="#ffffff" /> Rechercher
          </button>
          <button className="btn" onClick={onAddFolderFlow}>
            <FolderPlus size={15} /> Ajouter un dossier
          </button>
        </div>
      </div>

      {/* État vide élégant si aucun fichier */}
      {tracks.length === 0 ? (
        <div className="glass-card" style={{ padding: 48, textAlign: 'center' }}>
          <Sparkles size={36} color="#22d3ee" style={{ marginBottom: 12 }} />
          <h2 style={{ margin: 0, fontSize: 19 }}>
            {hasFolders
              ? 'Aucun fichier audio compatible trouvé dans les dossiers autorisés'
              : 'Aucun dossier audio n’est encore autorisé'}
          </h2>
          <p style={{ color: 'var(--text-secondary)', maxWidth: 520, margin: '8px auto 20px', fontSize: 13.5 }}>
            {hasFolders
              ? 'Vérifiez vos dossiers ou ajoutez de nouveaux emplacements contenant des fichiers MP3, WAV, FLAC, M4A, OGG ou OPUS.'
              : 'Autorisez un ou plusieurs dossiers de votre ordinateur pour construire automatiquement votre bibliothèque locale.'}
          </p>
          <button className="btn btn-primary" onClick={onAddFolderFlow}>
            <FolderPlus size={15} /> Autoriser des dossiers audio
          </button>
        </div>
      ) : (
        <>
          {/* Tuiles statistiques en verre dépoli sur une seule rangée symétrique */}
          <div className="stats-grid-4">
            <div
              className="glass-card interactive-card stat-card"
              onClick={() => onNavigate('all')}
              style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14 }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 13,
                  background: 'rgba(34,211,238,0.16)',
                  border: '1px solid rgba(34,211,238,0.32)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Disc3 size={20} color="#22d3ee" />
              </div>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Fichiers détectés</div>
                <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.15 }}>{tracks.length}</div>
                <div style={{ fontSize: 11.5, color: '#67e8f9', marginTop: 2 }}>Tous les audios →</div>
              </div>
            </div>

            <div className="glass-card stat-card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 13,
                  background: 'rgba(59,130,246,0.18)',
                  border: '1px solid rgba(59,130,246,0.32)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Timer size={20} color="#93c5fd" />
              </div>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Durée totale</div>
                <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.15 }}>
                  {formatDurationLong(totalDuration)}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                  Écoute locale fluide
                </div>
              </div>
            </div>

            <div
              className="glass-card interactive-card stat-card"
              onClick={() => onNavigate('categories')}
              style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14 }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 13,
                  background: toIdentify.length > 0 ? 'rgba(245,158,11,0.18)' : 'rgba(16,185,129,0.18)',
                  border: `1px solid ${toIdentify.length > 0 ? 'rgba(245,158,11,0.35)' : 'rgba(16,185,129,0.35)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <AlertCircle size={20} color={toIdentify.length > 0 ? '#fcd34d' : '#6ee7b7'} />
              </div>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>À identifier</div>
                <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.15, color: toIdentify.length > 0 ? '#fcd34d' : '#6ee7b7' }}>
                  {toIdentify.length}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {toIdentify.length > 0 ? 'Classer manuellement →' : 'Bibliothèque organisée'}
                </div>
              </div>
            </div>

            <div
              className="glass-card interactive-card stat-card"
              onClick={() => onNavigate('playlists')}
              style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14 }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 13,
                  background: 'rgba(139,92,246,0.2)',
                  border: '1px solid rgba(139,92,246,0.36)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <ListMusic size={20} color="#c4b5fd" />
              </div>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Playlists actives</div>
                <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.15 }}>
                  {playlists.filter((p) => p.trackCount > 0 || p.kind === 'custom').length}
                </div>
                <div style={{ fontSize: 11.5, color: '#c4b5fd', marginTop: 2 }}>Explorer →</div>
              </div>
            </div>
          </div>

          {/* Catégories principales */}
          {catCounts.length > 0 && (
            <section>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h2 style={{ margin: 0, fontSize: 16.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Layers size={17} color="#a78bfa" /> Catégories principales
                </h2>
                <button className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => onNavigate('categories')}>
                  Tout voir
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: 12 }}>
                {catCounts.map(({ cat, count }) => {
                  const col = CATEGORY_COLORS[cat];
                  return (
                    <div
                      key={cat}
                      className="glass-card interactive-card"
                      onClick={() => onOpenCategory(cat)}
                      style={{
                        padding: 15,
                        cursor: 'pointer',
                        borderColor: col.border,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                      }}
                    >
                      <div>
                        <span className="pill" style={{ background: col.bg, color: col.text }}>
                          {CATEGORY_LABELS[cat]}
                        </span>
                        <div style={{ fontSize: 22, fontWeight: 700, marginTop: 8 }}>{count}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          fichier{count > 1 ? 's' : ''}
                        </div>
                      </div>
                      <div
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 13,
                          background: col.bg,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {renderCategoryIcon(cat, 20, col.text)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Playlists intelligentes avec pochettes visuelles */}
          {smartPlaylists.length > 0 && (
            <section>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h2 style={{ margin: 0, fontSize: 16.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ListMusic size={17} color="#22d3ee" /> Playlists intelligentes
                </h2>
                <button className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => onNavigate('playlists')}>
                  Ouvrir les playlists
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
                {smartPlaylists.map((pl) => {
                  const coverUrl = pl.coverArtworks[0] ? getArtworkUrl(pl.coverArtworks[0]) : null;
                  return (
                    <div
                      key={pl.id}
                      className="glass-card interactive-card"
                      onClick={() => onOpenPlaylist(pl.id)}
                      style={{
                        padding: 12,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                      }}
                    >
                      <div
                        style={{
                          width: 54,
                          height: 54,
                          borderRadius: 12,
                          overflow: 'hidden',
                          background:
                            'linear-gradient(135deg, rgba(139,92,246,0.34), rgba(34,211,238,0.22))',
                          border: '1px solid rgba(255,255,255,0.12)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {coverUrl ? (
                          <img src={coverUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          <ListMusic size={22} color="#c4b5fd" />
                        )}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {pl.name}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                          {pl.trackCount} audio{pl.trackCount > 1 ? 's' : ''} ·{' '}
                          {formatDurationLong(pl.totalDurationSec)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Derniers ajouts & Dernières écoutes avec miniatures */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 18 }}>
            <section className="glass-card" style={{ padding: 18 }}>
              <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={15} color="#a78bfa" /> Derniers audios ajoutés
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {recentAdded.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => onPlayTrack(t, recentAdded)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '7px 9px',
                      borderRadius: 11,
                      background: 'rgba(255,255,255,0.035)',
                      cursor: 'pointer',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <CategoryArtwork category={t.category} artworkPath={t.artworkPath} size={36} radius={9} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {getDisplayTitle(t)}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {CATEGORY_LABELS[t.category]} · {t.format}
                        </div>
                      </div>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
                      {formatDuration(t.durationSec)}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="glass-card" style={{ padding: 18 }}>
              <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Clock size={15} color="#22d3ee" /> Dernières écoutes
              </h3>
              {recentPlayed.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 13, padding: '16px 0' }}>
                  Aucune écoute enregistrée pour le moment. Lancez un fichier pour retrouver votre
                  historique ici.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {recentPlayed.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => onPlayTrack(t, recentPlayed)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '7px 9px',
                        borderRadius: 11,
                        background: 'rgba(255,255,255,0.035)',
                        cursor: 'pointer',
                        gap: 10,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <CategoryArtwork category={t.category} artworkPath={t.artworkPath} size={36} radius={9} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {getDisplayTitle(t)}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {t.playCount} écoute{t.playCount > 1 ? 's' : ''}
                          </div>
                        </div>
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
                        {formatDuration(t.durationSec)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {toIdentify.length > 0 && (
            <section className="glass-card" style={{ padding: 16, borderColor: 'rgba(245,158,11,0.3)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                  <AlertCircle size={17} color="#fbbf24" />
                  {toIdentify.length} fichier{toIdentify.length > 1 ? 's' : ''} à identifier manuellement
                </div>
                <button className="btn" onClick={() => onOpenCategory('unclassified')}>
                  Classer maintenant
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
