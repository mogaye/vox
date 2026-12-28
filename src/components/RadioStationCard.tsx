import React from 'react';
import { Globe2, Heart, Loader2, Pause, Play, Plus, Radio } from 'lucide-react';
import type { RadioStation } from '../types/radio';

interface RadioStationCardProps {
  station: RadioStation;
  isActive: boolean;
  isPlaying: boolean;
  isBuffering?: boolean;
  onPlay: (station: RadioStation) => void;
  onToggleFavorite: (station: RadioStation) => void;
  onAddToPlaylist?: (station: RadioStation) => void;
  compact?: boolean;
}

export const RadioStationCard: React.FC<RadioStationCardProps> = ({
  station,
  isActive,
  isPlaying,
  isBuffering = false,
  onPlay,
  onToggleFavorite,
  onAddToPlaylist,
  compact = false,
}) => {
  const [imgFailed, setImgFailed] = React.useState(false);
  const activePlaying = isActive && isPlaying;

  return (
    <div
      className={`resono-radio-card ${isActive ? 'active' : ''} ${compact ? 'compact' : ''}`}
      onClick={() => onPlay(station)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPlay(station);
        }
      }}
    >
      <div className="resono-radio-card-logo">
        {station.logoUrl && !imgFailed ? (
          <img
            src={station.logoUrl}
            alt={station.name}
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <Radio size={compact ? 18 : 24} />
        )}
        <span className={`resono-radio-card-play-overlay ${activePlaying ? 'visible' : ''}`}>
          {isActive && isBuffering ? (
            <Loader2 size={18} className="spin" />
          ) : activePlaying ? (
            <Pause size={18} />
          ) : (
            <Play size={18} style={{ marginLeft: 2 }} />
          )}
        </span>
      </div>

      <div className="resono-radio-card-body">
        <div className="resono-radio-card-title-row">
          <div className="resono-radio-card-name" title={station.name}>
            {station.name}
          </div>
          {activePlaying && (
            <span className="resono-live-badge playing">
              <span className="dot" />
              LIVE
            </span>
          )}
        </div>
        <div className="resono-radio-card-meta">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Globe2 size={11} /> {station.country}
            {station.city ? ` · ${station.city}` : ''}
          </span>
        </div>
        <div className="resono-radio-card-tags">
          <span className="resono-radio-tag">{station.category}</span>
          {station.language && <span className="resono-radio-tag subtle">{station.language}</span>}
          {!compact && station.genre && <span className="resono-radio-tag subtle">{station.genre}</span>}
        </div>
      </div>

      <div className="resono-radio-card-actions" onClick={(e) => e.stopPropagation()}>
        {onAddToPlaylist && (
          <button
            type="button"
            className="btn btn-icon btn-ghost"
            onClick={() => onAddToPlaylist(station)}
            title="Ajouter à une liste"
            style={{ padding: 6 }}
          >
            <Plus size={15} />
          </button>
        )}
        <button
          type="button"
          className="btn btn-icon btn-ghost"
          onClick={() => onToggleFavorite(station)}
          title={station.isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          style={{ padding: 6 }}
        >
          <Heart
            size={15}
            color={station.isFavorite ? '#ff4d6d' : 'currentColor'}
            fill={station.isFavorite ? '#ff4d6d' : 'none'}
          />
        </button>
      </div>
    </div>
  );
};
