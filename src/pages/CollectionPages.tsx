import React, { useEffect, useState } from 'react';
import { Clock, Heart, History, Play, Trash2 } from 'lucide-react';
import type { AudioTrack, PlayHistoryEntry, Playlist } from '../types/audio';
import { CATEGORY_LABELS } from '../types/audio';
import { formatDateRelative, formatDuration, getDisplayTitle } from '../utils/format';
import { TrackList } from '../components/TrackList';
import { getVoxClient } from '../api/client';

export const FavoritesPage: React.FC<{
  tracks: AudioTrack[];
  currentTrackId: string | null;
  isPlaying: boolean;
  playlists: Playlist[];
  onPlayTrack: (track: AudioTrack, queue?: AudioTrack[]) => void;
  onTogglePlayPause: () => void;
  onSelectTrack: (track: AudioTrack) => void;
  onToggleFavorite: (id: string) => void;
  onToggleListenLater: (id: string) => void;
  onAddToQueue: (tracks: AudioTrack[]) => void;
  onAddToPlaylist: (pid: string, ids: string[]) => void;
  onRevealInFolder: (id: string) => void;
  onRequestRename: (t: AudioTrack) => void;
  onRequestRemove: (t: AudioTrack) => void;
}> = ({
  tracks,
  currentTrackId,
  isPlaying,
  playlists,
  onPlayTrack,
  onTogglePlayPause,
  onSelectTrack,
  onToggleFavorite,
  onToggleListenLater,
  onAddToQueue,
  onAddToPlaylist,
  onRevealInFolder,
  onRequestRename,
  onRequestRemove,
}) => {
  const favorites = tracks.filter((t) => t.isFavorite);
  const [selected, setSelected] = useState<string[]>([]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, display: 'flex', alignItems: 'center', gap: 10 }}>
            <Heart size={21} color="#f472b6" fill="#f472b6" /> Favoris
          </h1>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            {favorites.length} audio{favorites.length > 1 ? 's' : ''} favori
            {favorites.length > 1 ? 's' : ''}
          </div>
        </div>
        {favorites.length > 0 && (
          <button className="btn btn-primary" onClick={() => onPlayTrack(favorites[0], favorites)}>
            <Play size={14} /> Tout lire
          </button>
        )}
      </div>

      <TrackList
        tracks={favorites}
        viewMode="list"
        currentTrackId={currentTrackId}
        isPlaying={isPlaying}
        selectedIds={selected}
        playlists={playlists}
        onToggleSelect={(id) =>
          setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
        }
        onSelectTrackForInspector={onSelectTrack}
        onPlayTrack={(t) => onPlayTrack(t, favorites)}
        onTogglePlayPause={onTogglePlayPause}
        onToggleFavorite={onToggleFavorite}
        onToggleListenLater={onToggleListenLater}
        onAddToQueue={onAddToQueue}
        onAddToPlaylist={onAddToPlaylist}
        onRevealInFolder={onRevealInFolder}
        onRequestRename={onRequestRename}
        onRequestRemove={onRequestRemove}
      />
    </div>
  );
};

export const RecentPage: React.FC<{
  tracks: AudioTrack[];
  onPlayTrack: (t: AudioTrack, queue?: AudioTrack[]) => void;
  onSelectTrack: (t: AudioTrack) => void;
}> = ({ tracks, onPlayTrack, onSelectTrack }) => {
  const recent = tracks
    .filter((t) => t.lastPlayedAt !== null)
    .sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 22, display: 'flex', alignItems: 'center', gap: 10 }}>
          <Clock size={21} color="#22d3ee" /> Récemment écoutés
        </h1>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          Reprenez exactement là où vous vous êtes arrêté.
        </div>
      </div>

      {recent.length === 0 ? (
        <div className="glass-card" style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
          Aucun fichier écouté récemment.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {recent.map((t) => (
            <div
              key={t.id}
              className="glass-card"
              onClick={() => {
                onSelectTrack(t);
                onPlayTrack(t, recent);
              }}
              style={{
                padding: '12px 16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Play size={15} color="#22d3ee" />
                <div>
                  <div style={{ fontWeight: 600 }}>{getDisplayTitle(t)}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {CATEGORY_LABELS[t.category]} · Lu {formatDateRelative(t.lastPlayedAt)} ·{' '}
                    {t.playCount} écoute{t.playCount > 1 ? 's' : ''}
                    {t.playState === 'in_progress' && t.resumePositionSec > 3
                      ? ` · Reprise à ${formatDuration(t.resumePositionSec)}`
                      : ''}
                  </div>
                </div>
              </div>
              <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                {formatDuration(t.durationSec)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const HistoryPage: React.FC<{
  onPlayTrack: (t: AudioTrack) => void;
}> = ({ onPlayTrack }) => {
  const [entries, setEntries] = useState<PlayHistoryEntry[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);

  const load = () => {
    getVoxClient().getPlayHistory(120).then(setEntries);
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, display: 'flex', alignItems: 'center', gap: 10 }}>
            <History size={21} color="#a78bfa" /> Historique complet d’écoute
          </h1>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Journal chronologique de vos sessions locales.
          </div>
        </div>
        {entries.length > 0 && (
          <button className="btn" onClick={() => setConfirmClear(true)}>
            <Trash2 size={14} /> Effacer l’historique
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="glass-card" style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
          Votre historique d’écoute est vide.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="glass-card"
              onClick={() => entry.track && onPlayTrack(entry.track)}
              style={{
                padding: '10px 14px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ fontWeight: 500, fontSize: 13.5 }}>
                  {entry.track ? getDisplayTitle(entry.track) : 'Fichier retiré'}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {entry.track ? `${CATEGORY_LABELS[entry.track.category]} · ${entry.track.format}` : ''}
                </div>
              </div>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                {formatDateRelative(entry.playedAt)}
              </span>
            </div>
          ))}
        </div>
      )}

      {confirmClear && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 420 }}>
            <h3 style={{ marginTop: 0 }}>Effacer tout l’historique d’écoute ?</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
              Cette action efface uniquement le journal d’écoute dans la base locale. Aucun fichier
              audio n’est affecté.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button className="btn" onClick={() => setConfirmClear(false)}>
                Annuler
              </button>
              <button
                className="btn btn-primary"
                style={{ background: '#dc2626' }}
                onClick={async () => {
                  await getVoxClient().clearPlayHistory();
                  setConfirmClear(false);
                  load();
                }}
              >
                Effacer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
