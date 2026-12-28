import React from 'react';
import {
  Heart,
  ListMusic,
  Maximize2,
  Mic,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AudioTrack } from '../types/audio';
import { CATEGORY_LABELS } from '../types/audio';
import type { RepeatMode } from '../store/useAudioPlayer';
import { formatDuration, getArtworkUrl, getDisplayTitle } from '../utils/format';
import { renderCategoryIcon } from './CategoryArtwork';

interface MiniPlayerProps {
  track: AudioTrack;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  lyricsOpen: boolean;
  rightPanelOpen: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFavorite: (trackId: string) => void;
  onToggleLyricsView: () => void;
  onToggleRightPanel: () => void;
  onExpand: () => void;
}

export const MiniPlayer: React.FC<MiniPlayerProps> = ({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  shuffle,
  repeatMode,
  lyricsOpen,
  rightPanelOpen,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFavorite,
  onToggleLyricsView,
  onToggleRightPanel,
  onExpand,
}) => {
  const artworkUrl = getArtworkUrl(track.artworkPath);
  const total = duration > 0 ? duration : track.durationSec ?? 0;
  const remaining = Math.max(0, total - currentTime);

  return (
    <footer className="mini-player">
      {/* Gauche : Avatar circulaire + Titre + Favori (exactement comme la capsule flottante de la capture) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
        <div
          onClick={onExpand}
          style={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            overflow: 'hidden',
            background: 'linear-gradient(135deg, rgba(16,102,198,0.65), rgba(34,211,238,0.38))',
            border: '1px solid rgba(255,255,255,0.18)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            cursor: 'pointer',
          }}
          title="Ouvrir l’immersion plein écran"
        >
          {artworkUrl ? (
            <img
              src={artworkUrl}
              alt={getDisplayTitle(track)}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            renderCategoryIcon(track.category, 18, '#fff')
          )}
        </div>

        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            onClick={onExpand}
            style={{
              fontWeight: 600,
              fontSize: 13.5,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              cursor: 'pointer',
            }}
          >
            {getDisplayTitle(track)}
          </div>
          <div
            style={{
              fontSize: 11.5,
              color: 'var(--text-secondary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {track.tagArtist ?? CATEGORY_LABELS[track.category]}
          </div>
        </div>

        <button
          className="btn btn-icon btn-ghost"
          onClick={() => onToggleFavorite(track.id)}
          title={track.isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
        >
          <Heart
            size={15}
            color={track.isFavorite ? '#22d3ee' : '#a4b0cc'}
            fill={track.isFavorite ? '#22d3ee' : 'none'}
          />
        </button>
      </div>

      {/* Centre : 00:00 + Commandes + 00:00 & barre fine */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, width: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', justifyContent: 'center' }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums', minWidth: 36, textAlign: 'right' }}>
            {formatDuration(currentTime)}
          </span>

          <button
            className="btn btn-icon btn-ghost"
            style={{ padding: 4 }}
            onClick={onToggleShuffle}
            title="Lecture aléatoire"
          >
            <Shuffle size={14} color={shuffle ? '#22d3ee' : '#94a3b8'} />
          </button>
          <button className="btn btn-icon btn-ghost" style={{ padding: 4 }} onClick={onPrev} title="Précédent">
            <SkipBack size={16} />
          </button>
          <button
            onClick={onTogglePlay}
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              border: 'none',
              background: '#ffffff',
              color: '#05070e',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 18px rgba(255,255,255,0.32)',
            }}
            title={isPlaying ? 'Pause (Espace)' : 'Lecture (Espace)'}
          >
            {isPlaying ? <Pause size={16} fill="#05070e" /> : <Play size={16} fill="#05070e" style={{ marginLeft: 2 }} />}
          </button>
          <button className="btn btn-icon btn-ghost" style={{ padding: 4 }} onClick={onNext} title="Suivant">
            <SkipForward size={16} />
          </button>
          <button
            className="btn btn-icon btn-ghost"
            style={{ padding: 4 }}
            onClick={onCycleRepeat}
            title={`Répétition : ${repeatMode}`}
          >
            {repeatMode === 'one' ? (
              <Repeat1 size={14} color="#22d3ee" />
            ) : (
              <Repeat size={14} color={repeatMode === 'all' ? '#22d3ee' : '#94a3b8'} />
            )}
          </button>

          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums', minWidth: 38 }}>
            -{formatDuration(remaining)}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(1, total)}
          step={0.2}
          value={Math.min(currentTime, total || currentTime)}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="progress-range"
          style={{
            width: '100%',
            maxWidth: 460,
            height: 3,
            background: `linear-gradient(to right, #ffffff ${
              total > 0 ? (currentTime / total) * 100 : 0
            }%, rgba(255,255,255,0.22) 0%)`,
          }}
          aria-label="Progression de lecture"
        />
      </div>

      {/* Droite : Transcription, File, Volume, Plein écran */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
        <button
          className="btn btn-icon btn-ghost"
          onClick={onToggleLyricsView}
          title="Transcription & Sous-titres synchronisés"
          style={{
            color: lyricsOpen ? '#22d3ee' : '#b2bdd6',
            background: lyricsOpen ? 'rgba(34,211,238,0.16)' : undefined,
          }}
        >
          <Mic size={15} />
        </button>

        <button
          className="btn btn-icon btn-ghost"
          onClick={onToggleRightPanel}
          title="Panneau Détails & File d’attente"
          style={{ color: rightPanelOpen ? '#22d3ee' : '#b2bdd6' }}
        >
          <ListMusic size={15} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginLeft: 2 }}>
          <button className="btn btn-icon btn-ghost" onClick={onToggleMute} title="Muet">
            {muted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={muted ? 0 : volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            className="progress-range"
            style={{
              width: 74,
              background: `linear-gradient(to right, #ffffff ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.2) 0%)`,
            }}
            aria-label="Volume"
          />
        </div>

        <button
          className="btn btn-icon btn-ghost"
          onClick={onExpand}
          title="Lecteur complet"
        >
          <Maximize2 size={15} color="#22d3ee" />
        </button>
      </div>
    </footer>
  );
};
