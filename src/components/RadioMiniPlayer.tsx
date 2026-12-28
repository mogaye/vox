import React from 'react';
import {
  Heart,
  Loader2,
  Moon,
  Pause,
  Play,
  Radio,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { RadioStation } from '../types/radio';

interface RadioMiniPlayerProps {
  station: RadioStation;
  isPlaying: boolean;
  isBuffering: boolean;
  error: string | null;
  volume: number;
  muted: boolean;
  sleepRemainingSec: number;
  isMobile: boolean;
  onTogglePlay: () => void;
  onRetry: () => void;
  onStop: () => void;
  onVolume: (v: number) => void;
  onToggleMute: () => void;
  onToggleFavorite: (station: RadioStation) => void;
  onOpenRadioHome: () => void;
}

export const RadioMiniPlayer: React.FC<RadioMiniPlayerProps> = ({
  station,
  isPlaying,
  isBuffering,
  error,
  volume,
  muted,
  sleepRemainingSec,
  isMobile,
  onTogglePlay,
  onRetry,
  onStop,
  onVolume,
  onToggleMute,
  onToggleFavorite,
  onOpenRadioHome,
}) => {
  const sleepMin = sleepRemainingSec > 0 ? Math.ceil(sleepRemainingSec / 60) : 0;

  return (
    <div
      className={`resono-radio-bar ${isMobile ? 'mobile' : 'desktop'}`}
      role="region"
      aria-label="Lecteur RESONO Radio"
      data-testid="radio-mini-player"
    >
      <button
        type="button"
        className="resono-radio-bar-logo"
        onClick={onOpenRadioHome}
        title="Ouvrir RESONO Radio"
      >
        {station.logoUrl ? (
          <img
            src={station.logoUrl}
            alt={station.name}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <Radio size={20} color="#FFFFFF" />
        )}
      </button>

      <div className="resono-radio-bar-info" onClick={onOpenRadioHome}>
        <div className="resono-radio-bar-title-row">
          <span className="resono-radio-bar-name">{station.name}</span>
          <span className={`resono-live-badge ${isPlaying ? 'playing' : ''}`}>
            <span className="dot" />
            {isBuffering ? 'CON.' : 'LIVE'}
          </span>
        </div>
        <div className="resono-radio-bar-sub">
          {error ? (
            <span style={{ color: '#fb7185' }}>{error}</span>
          ) : (
            <span>
              {station.country}
              {station.city ? ` · ${station.city}` : ''}
              {station.category ? ` · ${station.category}` : ''}
              {sleepMin > 0 && (
                <span style={{ marginLeft: 8, color: '#20D9FF', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <Moon size={11} /> {sleepMin}m
                </span>
              )}
            </span>
          )}
        </div>
      </div>

      <div className="resono-radio-bar-controls">
        {error && (
          <button
            type="button"
            className="btn btn-icon btn-ghost"
            onClick={onRetry}
            title="Réessayer le flux"
            style={{ padding: 6 }}
          >
            <RotateCw size={16} color="#20D9FF" />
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
            size={16}
            color={station.isFavorite ? '#ff4d6d' : 'currentColor'}
            fill={station.isFavorite ? '#ff4d6d' : 'none'}
          />
        </button>

        {!isMobile && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginRight: 4 }}>
            <button
              type="button"
              className="btn btn-icon btn-ghost"
              onClick={onToggleMute}
              title={muted ? 'Rétablir le son' : 'Couper le son'}
              style={{ padding: 5 }}
            >
              {muted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => onVolume(Number(e.target.value))}
              className="range-slider"
              style={{ width: 72 }}
              aria-label="Volume radio"
            />
          </div>
        )}

        <button
          type="button"
          className="btn-icon-circle"
          onClick={onTogglePlay}
          title={isPlaying ? 'Pause' : 'Écouter en direct'}
          style={{
            width: 36,
            height: 36,
            background: 'linear-gradient(135deg, #ff3366, #4B3BFF)',
          }}
        >
          {isBuffering ? (
            <Loader2 size={16} className="spin" />
          ) : isPlaying ? (
            <Pause size={16} />
          ) : (
            <Play size={16} style={{ marginLeft: 1 }} />
          )}
        </button>

        <button
          type="button"
          className="btn btn-icon btn-ghost"
          onClick={onStop}
          title="Arrêter la radio"
          style={{ padding: 6 }}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
};
