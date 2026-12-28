import React from 'react';
import {
  CheckSquare,
  Clock,
  Edit3,
  FolderOpen,
  Heart,
  ListPlus,
  Mic,
  MoreHorizontal,
  Music,
  Pause,
  Play,
  Square,
  Trash2,
} from 'lucide-react';
import type { AudioTrack, Playlist, TrackViewMode } from '../types/audio';
import { CATEGORY_LABELS, SUBCATEGORY_LABELS } from '../types/audio';
import {
  CATEGORY_COLORS,
  formatBytes,
  formatDateRelative,
  formatDuration,
  getArtworkUrl,
  getDisplayTitle,
  getLanguageLabel,
} from '../utils/format';
import { CategoryArtwork, renderCategoryIcon } from './CategoryArtwork';

interface TrackListProps {
  tracks: AudioTrack[];
  viewMode: TrackViewMode;
  currentTrackId: string | null;
  isPlaying: boolean;
  selectedIds: string[];
  playlists: Playlist[];
  snippetMatches?: Record<string, { startSec: number; text: string }>;
  onToggleSelect: (id: string) => void;
  onSelectTrackForInspector: (track: AudioTrack) => void;
  onPlayTrack: (track: AudioTrack, startAtSec?: number) => void;
  onTogglePlayPause: () => void;
  onToggleFavorite: (trackId: string) => void;
  onToggleListenLater: (trackId: string) => void;
  onAddToQueue: (tracks: AudioTrack[]) => void;
  onAddToPlaylist: (playlistId: string, trackIds: string[]) => void;
  onRevealInFolder: (trackId: string) => void;
  onRequestRename: (track: AudioTrack) => void;
  onRequestRemove: (track: AudioTrack) => void;
}

export const TrackList: React.FC<TrackListProps> = ({
  tracks,
  viewMode,
  currentTrackId,
  isPlaying,
  selectedIds,
  playlists,
  snippetMatches,
  onToggleSelect,
  onSelectTrackForInspector,
  onPlayTrack,
  onTogglePlayPause,
  onToggleFavorite,
  onAddToQueue,
  onAddToPlaylist,
  onRevealInFolder,
  onRequestRename,
  onRequestRemove,
}) => {
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const customPlaylists = playlists.filter((p) => p.kind === 'custom');

  if (tracks.length === 0) {
    return (
      <div
        className="glass-card"
        style={{
          padding: '44px 24px',
          textAlign: 'center',
          color: 'var(--text-secondary)',
        }}
      >
        <Music size={34} color="#647292" style={{ marginBottom: 10 }} />
        <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--text-primary)' }}>
          Aucun fichier audio affiché
        </div>
        <div style={{ fontSize: 13, marginTop: 6, color: 'var(--text-muted)' }}>
          Ajoutez ou scannez un dossier audio local, ou ajustez vos filtres de recherche.
        </div>
      </div>
    );
  }

  if (viewMode === 'grid') {
    return (
      <div className="grid-cards">
        {tracks.map((track) => {
          const isCurrent = currentTrackId === track.id;
          const art = getArtworkUrl(track.artworkPath);
          const col = CATEGORY_COLORS[track.category];
          const isChecked = selectedIds.includes(track.id);

          return (
            <div
              key={track.id}
              className="glass-card"
              style={{
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                borderColor: isCurrent ? 'rgba(139,92,246,0.6)' : undefined,
                position: 'relative',
              }}
              onClick={() => onSelectTrackForInspector(track)}
            >
              <div
                style={{
                  height: 130,
                  borderRadius: 12,
                  overflow: 'hidden',
                  background: 'linear-gradient(135deg, rgba(139,92,246,0.22), rgba(34,211,238,0.14))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                }}
              >
                {art ? (
                  <img
                    src={art}
                    alt={getDisplayTitle(track)}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  renderCategoryIcon(track.category, 40, col.text)
                )}
                <button
                  className="btn btn-icon btn-primary"
                  style={{
                    position: 'absolute',
                    bottom: 10,
                    right: 10,
                    width: 38,
                    height: 38,
                    borderRadius: '50%',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isCurrent) onTogglePlayPause();
                    else onPlayTrack(track);
                  }}
                  title={isCurrent && isPlaying ? 'Pause' : 'Lire'}
                >
                  {isCurrent && isPlaying ? <Pause size={16} /> : <Play size={16} style={{ marginLeft: 2 }} />}
                </button>
                <button
                  className="btn btn-icon"
                  style={{
                    position: 'absolute',
                    top: 8,
                    left: 8,
                    background: 'rgba(7,8,13,0.72)',
                    padding: 5,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSelect(track.id);
                  }}
                  title="Sélectionner"
                >
                  {isChecked ? <CheckSquare size={15} color="#22d3ee" /> : <Square size={15} />}
                </button>
              </div>

              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: 13.5,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {getDisplayTitle(track)}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {track.tagArtist ?? track.fileName}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span
                  className="pill"
                  style={{ background: col.bg, color: col.text, borderColor: col.border }}
                >
                  {CATEGORY_LABELS[track.category]}
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {formatDuration(track.durationSec)} · {track.format}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: viewMode === 'compact' ? 3 : 6 }}>
      {viewMode === 'list' && (
        <div
          className="track-row"
          style={{
            fontSize: 11.5,
            color: 'var(--text-muted)',
            fontWeight: 600,
            paddingBottom: 4,
            borderBottom: '1px solid var(--border-subtle)',
            borderRadius: 0,
          }}
        >
          <span />
          <span />
          <span>TITRE / FICHIER</span>
          <span>CATÉGORIE</span>
          <span>DURÉE</span>
          <span>FORMAT</span>
          <span>AJOUTÉ</span>
          <span style={{ textAlign: 'right' }}>ACTIONS</span>
        </div>
      )}

      {tracks.map((track) => {
        const isCurrent = currentTrackId === track.id;
        const art = getArtworkUrl(track.artworkPath);
        const col = CATEGORY_COLORS[track.category];
        const isChecked = selectedIds.includes(track.id);
        const snippet = snippetMatches?.[track.id];

        return (
          <div
            key={track.id}
            className={`track-row ${isCurrent ? 'playing' : ''}`}
            style={{
              padding: viewMode === 'compact' ? '6px 12px' : undefined,
              position: 'relative',
            }}
            onClick={() => onSelectTrackForInspector(track)}
          >
            {/* Checkbox sélection multiple */}
            <button
              className="btn btn-icon btn-ghost"
              style={{ padding: 4 }}
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect(track.id);
              }}
              title="Sélectionner"
            >
              {isChecked ? <CheckSquare size={16} color="#22d3ee" /> : <Square size={16} color="#647292" />}
            </button>

            {/* Miniature / Play avec égaliseur animé */}
            <div
              onClick={(e) => {
                e.stopPropagation();
                if (isCurrent) onTogglePlayPause();
                else onPlayTrack(track);
              }}
              style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
              title={isCurrent && isPlaying ? 'Mettre en pause' : 'Lire'}
            >
              <CategoryArtwork
                category={track.category}
                artworkPath={track.artworkPath}
                size={viewMode === 'compact' ? 32 : 42}
                radius={10}
                isCurrent={isCurrent}
                isPlaying={isPlaying}
              />
            </div>

            {/* Titre + Infos réelles */}
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 13.5,
                  color: isCurrent ? '#c4b5fd' : 'var(--text-primary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{getDisplayTitle(track)}</span>
                {track.transcriptStatus === 'done' && (
                  <span title="Transcription disponible">
                    <Mic size={12} color="#22d3ee" />
                  </span>
                )}
              </div>
              {viewMode === 'list' && (
                <div
                  style={{
                    fontSize: 11.5,
                    color: 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {track.tagArtist ? `${track.tagArtist} · ` : ''}
                  {track.fileName}
                  {track.detectedLanguage ? ` · ${getLanguageLabel(track.detectedLanguage)}` : ''}
                  {track.playState === 'in_progress' ? ' · En cours' : track.playState === 'played' ? ' · Écouté' : ''}
                </div>
              )}
              {snippet && (
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    onPlayTrack(track, snippet.startSec);
                  }}
                  style={{
                    marginTop: 3,
                    fontSize: 11.5,
                    color: '#67e8f9',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title="Lire à ce passage"
                >
                  « {snippet.text} » ({formatDuration(snippet.startSec)})
                </div>
              )}
            </div>

            {/* Catégorie & Confiance */}
            <div>
              <span
                className="pill"
                style={{ background: col.bg, color: col.text, borderColor: col.border }}
                title={`${SUBCATEGORY_LABELS[track.subcategory]} (${Math.round(
                  track.classificationConfidence * 100
                )}% confiance)`}
              >
                {CATEGORY_LABELS[track.category]}
                {track.classificationSource !== 'manual' && (
                  <span style={{ opacity: 0.72, fontSize: 10 }}>
                    {Math.round(track.classificationConfidence * 100)}%
                  </span>
                )}
              </span>
            </div>

            {/* Durée */}
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
              {formatDuration(track.durationSec)}
            </div>

            {/* Format */}
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {track.format}
              {viewMode === 'list' && (
                <div style={{ fontSize: 10.5 }}>{formatBytes(track.sizeBytes)}</div>
              )}
            </div>

            {/* Date */}
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {formatDateRelative(track.addedAt)}
            </div>

            {/* Commandes */}
            <div
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="btn btn-icon btn-ghost"
                onClick={() => onToggleFavorite(track.id)}
                title={track.isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              >
                <Heart
                  size={15}
                  color={track.isFavorite ? '#f472b6' : '#647292'}
                  fill={track.isFavorite ? '#f472b6' : 'none'}
                />
              </button>
              <button
                className="btn btn-icon btn-ghost"
                onClick={() => onAddToQueue([track])}
                title="Ajouter à la file d’attente"
              >
                <ListPlus size={15} color="#94a3b8" />
              </button>
              <button
                className="btn btn-icon btn-ghost"
                onClick={() => setOpenMenuId((prev) => (prev === track.id ? null : track.id))}
                title="Plus d’actions"
              >
                <MoreHorizontal size={16} color="#94a3b8" />
              </button>
            </div>

            {/* Menu contextuel sécurisé */}
            {openMenuId === track.id && (
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  right: 14,
                  top: 48,
                  zIndex: 45,
                  width: 235,
                  background: '#131726',
                  border: '1px solid rgba(139,92,246,0.35)',
                  borderRadius: 12,
                  boxShadow: '0 16px 40px rgba(0,0,0,0.65)',
                  padding: 6,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <button
                  className="nav-item"
                  style={{ padding: '7px 10px', fontSize: 12.5 }}
                  onClick={() => {
                    onRevealInFolder(track.id);
                    setOpenMenuId(null);
                  }}
                >
                  <FolderOpen size={14} /> Ouvrir le dossier d’origine
                </button>
                <button
                  className="nav-item"
                  style={{ padding: '7px 10px', fontSize: 12.5 }}
                  onClick={() => {
                    onSelectTrackForInspector(track);
                    setOpenMenuId(null);
                  }}
                >
                  <Clock size={14} /> Afficher les détails & classer
                </button>
                {customPlaylists.length > 0 && (
                  <div style={{ padding: '4px 10px', fontSize: 11, color: 'var(--text-muted)' }}>
                    Ajouter à une playlist :
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4 }}>
                      {customPlaylists.slice(0, 5).map((pl) => (
                        <button
                          key={pl.id}
                          className="nav-item"
                          style={{ padding: '5px 8px', fontSize: 12 }}
                          onClick={() => {
                            onAddToPlaylist(pl.id, [track.id]);
                            setOpenMenuId(null);
                          }}
                        >
                          + {pl.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <button
                  className="nav-item"
                  style={{ padding: '7px 10px', fontSize: 12.5 }}
                  onClick={() => {
                    onRequestRename(track);
                    setOpenMenuId(null);
                  }}
                >
                  <Edit3 size={14} /> Renommer le fichier...
                </button>
                <button
                  className="nav-item"
                  style={{ padding: '7px 10px', fontSize: 12.5, color: '#fca5a5' }}
                  onClick={() => {
                    onRequestRemove(track);
                    setOpenMenuId(null);
                  }}
                >
                  <Trash2 size={14} /> Retirer de la bibliothèque
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
