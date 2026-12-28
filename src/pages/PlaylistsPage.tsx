import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Heart,
  ListMusic,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AudioTrack, Playlist } from '../types/audio';
import { CATEGORY_LABELS } from '../types/audio';
import { getDisplayTitle, formatDateRelative, formatDuration, formatDurationLong, getArtworkUrl } from '../utils/format';
import { getVoxClient } from '../api/client';

interface PlaylistsPageProps {
  playlists: Playlist[];
  activePlaylistId: string | null;
  onSelectPlaylist: (id: string | null) => void;
  onPlayTracks: (tracks: AudioTrack[], startIndex?: number) => void;
  onCreatePlaylist: (name: string, description: string) => Promise<void>;
  onDeletePlaylist: (playlistId: string) => Promise<void>;
  onToggleFavorite: (playlistId: string) => Promise<void>;
  onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  onReorderPlaylist: (playlistId: string, orderedTrackIds: string[]) => Promise<void>;
}

export const PlaylistsPage: React.FC<PlaylistsPageProps> = ({
  playlists,
  activePlaylistId,
  onSelectPlaylist,
  onPlayTracks,
  onCreatePlaylist,
  onDeletePlaylist,
  onToggleFavorite,
  onRemoveTrackFromPlaylist,
  onReorderPlaylist,
}) => {
  const [detailTracks, setDetailTracks] = useState<AudioTrack[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const selectedPlaylist = playlists.find((p) => p.id === activePlaylistId) ?? null;

  useEffect(() => {
    if (!activePlaylistId) {
      setDetailTracks([]);
      return;
    }
    getVoxClient().getPlaylistTracks(activePlaylistId).then(setDetailTracks);
  }, [activePlaylistId, playlists]);

  const handlePlayPlaylist = async (plId: string) => {
    const tr = await getVoxClient().getPlaylistTracks(plId);
    if (tr.length > 0) onPlayTracks(tr, 0);
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    if (!selectedPlaylist || selectedPlaylist.kind !== 'custom') return;
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= detailTracks.length) return;
    const reordered = [...detailTracks];
    const [item] = reordered.splice(index, 1);
    reordered.splice(nextIdx, 0, item);
    setDetailTracks(reordered);
    await onReorderPlaylist(
      selectedPlaylist.id,
      reordered.map((t) => t.id)
    );
  };

  if (selectedPlaylist) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <button
          className="btn"
          style={{ alignSelf: 'flex-start' }}
          onClick={() => onSelectPlaylist(null)}
        >
          <ArrowLeft size={15} /> Retour aux playlists
        </button>

        <div
          className="glass-card"
          style={{
            padding: 22,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div>
            <span className="pill" style={{ background: 'rgba(139,92,246,0.2)', color: '#c4b5fd', marginBottom: 8 }}>
              {selectedPlaylist.kind === 'smart'
                ? 'Playlist intelligente automatique'
                : selectedPlaylist.kind === 'filtered'
                  ? 'Playlist dynamique par filtres'
                  : 'Playlist personnalisée'}
            </span>
            <h1 style={{ margin: '4px 0', fontSize: 23 }}>{selectedPlaylist.name}</h1>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {detailTracks.length} piste{detailTracks.length > 1 ? 's' : ''} ·{' '}
              {formatDurationLong(selectedPlaylist.totalDurationSec)} · Mise à jour{' '}
              {formatDateRelative(selectedPlaylist.updatedAt)}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              className="btn"
              onClick={() => onToggleFavorite(selectedPlaylist.id)}
            >
              <Heart
                size={15}
                color={selectedPlaylist.isFavorite ? '#f472b6' : '#94a3b8'}
                fill={selectedPlaylist.isFavorite ? '#f472b6' : 'none'}
              />
              {selectedPlaylist.isFavorite ? 'Favorite' : 'Favoris'}
            </button>
            <button
              className="btn btn-primary"
              disabled={detailTracks.length === 0}
              onClick={() => onPlayTracks(detailTracks, 0)}
            >
              <Play size={15} /> Lire la playlist
            </button>
            {selectedPlaylist.kind !== 'smart' && (
              <button
                className="btn"
                style={{ color: '#fca5a5' }}
                onClick={() => setConfirmDeleteId(selectedPlaylist.id)}
              >
                <Trash2 size={15} /> Supprimer
              </button>
            )}
          </div>
        </div>

        {detailTracks.length === 0 ? (
          <div className="glass-card" style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
            Cette playlist ne contient encore aucun fichier audio.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {detailTracks.map((t, idx) => (
              <div
                key={t.id}
                className="glass-card"
                style={{
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  cursor: 'pointer',
                }}
                onClick={() => onPlayTracks(detailTracks, idx)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <span style={{ width: 24, color: 'var(--text-muted)', fontSize: 12 }}>{idx + 1}</span>
                  <Play size={14} color="#a78bfa" />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {getDisplayTitle(t)}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {CATEGORY_LABELS[t.category]} · {t.format}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} onClick={(e) => e.stopPropagation()}>
                  <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginRight: 8 }}>
                    {formatDuration(t.durationSec)}
                  </span>
                  {selectedPlaylist.kind === 'custom' && (
                    <>
                      <button
                        className="btn btn-icon btn-ghost"
                        disabled={idx === 0}
                        onClick={() => handleMove(idx, -1)}
                        title="Monter"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        className="btn btn-icon btn-ghost"
                        disabled={idx === detailTracks.length - 1}
                        onClick={() => handleMove(idx, 1)}
                        title="Descendre"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        className="btn btn-icon btn-ghost"
                        onClick={async () => {
                          await onRemoveTrackFromPlaylist(selectedPlaylist.id, t.id);
                          setDetailTracks((prev) => prev.filter((x) => x.id !== t.id));
                        }}
                        title="Retirer de la playlist (ne supprime pas le fichier)"
                      >
                        <Trash2 size={14} color="#fca5a5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {confirmDeleteId && (
          <div className="modal-backdrop">
            <div className="modal-panel" style={{ maxWidth: 440 }}>
              <h3 style={{ marginTop: 0 }}>Supprimer cette playlist ?</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>
                La playlist « {selectedPlaylist.name} » sera supprimée, mais vos fichiers audio locaux
                resteront intacts sur votre ordinateur.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
                <button className="btn" onClick={() => setConfirmDeleteId(null)}>
                  Annuler
                </button>
                <button
                  className="btn btn-primary"
                  style={{ background: '#dc2626' }}
                  onClick={async () => {
                    await onDeletePlaylist(confirmDeleteId);
                    setConfirmDeleteId(null);
                    onSelectPlaylist(null);
                  }}
                >
                  Confirmer la suppression
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const smartOnes = playlists.filter((p) => p.kind === 'smart');
  const userOnes = playlists.filter((p) => p.kind !== 'smart');

  const renderCard = (pl: Playlist) => (
    <div
      key={pl.id}
      className="glass-card"
      onClick={() => onSelectPlaylist(pl.id)}
      style={{ padding: 15, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10 }}
    >
      <div
        style={{
          height: 118,
          borderRadius: 12,
          overflow: 'hidden',
          background:
            pl.kind === 'smart'
              ? 'linear-gradient(135deg, rgba(139,92,246,0.28), rgba(34,211,238,0.16))'
              : 'linear-gradient(135deg, rgba(59,130,246,0.25), rgba(244,114,182,0.18))',
          display: 'grid',
          gridTemplateColumns: pl.coverArtworks.length >= 2 ? '1fr 1fr' : '1fr',
          position: 'relative',
        }}
      >
        {pl.coverArtworks.length > 0 ? (
          pl.coverArtworks.slice(0, 4).map((artPath, i) => (
            <img
              key={i}
              src={getArtworkUrl(artPath) ?? ''}
              alt=""
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ))
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
            {pl.kind === 'smart' ? (
              <Sparkles size={32} color="#c4b5fd" />
            ) : (
              <ListMusic size={32} color="#93c5fd" />
            )}
          </div>
        )}
        <button
          className="btn btn-icon btn-primary"
          style={{ position: 'absolute', bottom: 8, right: 8, width: 34, height: 34, borderRadius: '50%' }}
          disabled={pl.trackCount === 0}
          onClick={(e) => {
            e.stopPropagation();
            handlePlayPlaylist(pl.id);
          }}
          title="Lire"
        >
          <Play size={14} style={{ marginLeft: 2 }} />
        </button>
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span style={{ fontWeight: 600, fontSize: 14 }}>{pl.name}</span>
          {pl.isFavorite && <Heart size={13} color="#f472b6" fill="#f472b6" />}
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
          {pl.trackCount} audio{pl.trackCount > 1 ? 's' : ''} · {formatDurationLong(pl.totalDurationSec)}
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
          MàJ : {formatDateRelative(pl.updatedAt)}
        </div>
      </div>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Playlists</h1>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Playlists intelligentes automatiques et sélections personnalisées
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={15} /> Nouvelle playlist
        </button>
      </div>

      {userOnes.length > 0 && (
        <section>
          <h2 style={{ margin: '0 0 12px', fontSize: 16 }}>Mes playlists personnalisées</h2>
          <div className="grid-cards">{userOnes.map(renderCard)}</div>
        </section>
      )}

      <section>
        <h2 style={{ margin: '0 0 12px', fontSize: 16 }}>Playlists intelligentes automatiques</h2>
        <div className="grid-cards">{smartOnes.map(renderCard)}</div>
      </section>

      {showCreate && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 460 }}>
            <h3 style={{ marginTop: 0 }}>Créer une playlist personnalisée</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input
                className="select-input"
                placeholder="Nom de la playlist..."
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
              <textarea
                className="select-input"
                rows={3}
                placeholder="Description (facultatif)..."
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button className="btn" onClick={() => setShowCreate(false)}>
                Annuler
              </button>
              <button
                className="btn btn-primary"
                disabled={!newName.trim()}
                onClick={async () => {
                  await onCreatePlaylist(newName.trim(), newDesc.trim());
                  setNewName('');
                  setNewDesc('');
                  setShowCreate(false);
                }}
              >
                Créer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
