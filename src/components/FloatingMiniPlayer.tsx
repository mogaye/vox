import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Disc3,
  EyeOff,
  FolderOpen,
  GripHorizontal,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Radio,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AudioTrack } from '../types/audio';
import type { VoxPost } from '../types/vox';
import { CATEGORY_LABELS } from '../types/audio';
import { formatDuration, getArtworkUrl, getDisplayTitle, getVoxMediaUrl } from '../utils/format';

export type FloatingPlayerMode = 'compact' | 'expanded' | 'hidden';

export interface ActiveMiniMedia {
  source: 'local' | 'social';
  id: string;
  title: string;
  subtitle: string;
  coverUrl: string | null;
  categoryLabel: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  canStepTrack: boolean;
  localTrack?: AudioTrack;
  socialPost?: VoxPost;
}

interface FloatingMiniPlayerProps {
  media: ActiveMiniMedia | null;
  mode: FloatingPlayerMode;
  onChangeMode: (mode: FloatingPlayerMode) => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onVolume: (v: number) => void;
  onOpenFullPlayer: () => void;
}

const POS_STORAGE_KEY = 'vox_floating_player_pos';

interface StoredPos {
  right: number;
  bottom: number;
}

function loadSavedPos(): StoredPos {
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredPos>;
      if (typeof parsed.right === 'number' && typeof parsed.bottom === 'number') {
        return {
          right: Math.max(12, Math.min(window.innerWidth - 200, parsed.right)),
          bottom: Math.max(12, Math.min(window.innerHeight - 100, parsed.bottom)),
        };
      }
    }
  } catch {
    // ignore
  }
  return { right: 20, bottom: 20 };
}

export function buildActiveMiniMedia(params: {
  localTrack: AudioTrack | null;
  localPlaying: boolean;
  localTime: number;
  localDuration: number;
  localVolume: number;
  socialPost: VoxPost | null;
  socialPlaying: boolean;
  socialTime: number;
  socialDuration: number;
  socialVolume: number;
}): ActiveMiniMedia | null {
  const {
    localTrack,
    localPlaying,
    localTime,
    localDuration,
    localVolume,
    socialPost,
    socialPlaying,
    socialTime,
    socialDuration,
    socialVolume,
  } = params;

  // Priorité à la source en cours de lecture, sinon la dernière source active
  const preferSocial = socialPlaying || (!!socialPost && !localPlaying && !localTrack);

  if (preferSocial && socialPost?.media.audio) {
    const cover = socialPost.media.audio.coverPath ? getVoxMediaUrl(socialPost.media.audio.coverPath) : null;
    return {
      source: 'social',
      id: socialPost.id,
      title: socialPost.media.audio.title || socialPost.title || 'Audio VOX',
      subtitle: `${socialPost.author?.displayName ?? 'VOX'} · @${socialPost.author?.handle ?? 'vox'}`,
      coverUrl: cover,
      categoryLabel: socialPost.media.audio.category || socialPost.category,
      isPlaying: socialPlaying,
      currentTime: socialTime,
      duration: socialDuration || socialPost.media.audio.durationSec || 0,
      volume: socialVolume,
      canStepTrack: false,
      socialPost,
    };
  }

  if (localTrack) {
    return {
      source: 'local',
      id: localTrack.id,
      title: getDisplayTitle(localTrack),
      subtitle: localTrack.tagArtist || CATEGORY_LABELS[localTrack.category],
      coverUrl: getArtworkUrl(localTrack.artworkPath),
      categoryLabel: CATEGORY_LABELS[localTrack.category],
      isPlaying: localPlaying,
      currentTime: localTime,
      duration: localDuration || localTrack.durationSec || 0,
      volume: localVolume,
      canStepTrack: true,
      localTrack,
    };
  }

  if (socialPost?.media.audio) {
    const cover = socialPost.media.audio.coverPath ? getVoxMediaUrl(socialPost.media.audio.coverPath) : null;
    return {
      source: 'social',
      id: socialPost.id,
      title: socialPost.media.audio.title || socialPost.title || 'Audio VOX',
      subtitle: `${socialPost.author?.displayName ?? 'VOX'} · @${socialPost.author?.handle ?? 'vox'}`,
      coverUrl: cover,
      categoryLabel: socialPost.media.audio.category || socialPost.category,
      isPlaying: socialPlaying,
      currentTime: socialTime,
      duration: socialDuration || socialPost.media.audio.durationSec || 0,
      volume: socialVolume,
      canStepTrack: false,
      socialPost,
    };
  }

  return null;
}

export const FloatingMiniPlayer: React.FC<FloatingMiniPlayerProps> = ({
  media,
  mode,
  onChangeMode,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolume,
  onOpenFullPlayer,
}) => {
  const [pos, setPos] = useState<StoredPos>(() => loadSavedPos());
  const dragRef = useRef<{ startX: number; startY: number; startRight: number; startBottom: number } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(pos));
    } catch {
      // ignore
    }
  }, [pos]);

  const startDrag = useCallback(
    (e: React.PointerEvent) => {
      if ((e.target as HTMLElement).closest('button, input')) return;
      e.preventDefault();
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        startRight: pos.right,
        startBottom: pos.bottom,
      };
      const onMove = (ev: PointerEvent) => {
        if (!dragRef.current) return;
        const dx = ev.clientX - dragRef.current.startX;
        const dy = ev.clientY - dragRef.current.startY;
        const maxRight = Math.max(20, window.innerWidth - 220);
        const maxBottom = Math.max(20, window.innerHeight - 100);
        setPos({
          right: Math.max(12, Math.min(maxRight, dragRef.current.startRight - dx)),
          bottom: Math.max(12, Math.min(maxBottom, dragRef.current.startBottom - dy)),
        });
      };
      const onUp = () => {
        dragRef.current = null;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [pos]
  );

  if (!media || mode === 'hidden') return null;

  const progressPct = media.duration > 0 ? Math.min(100, (media.currentTime / media.duration) * 100) : 0;

  if (mode === 'compact') {
    return (
      <div
        className="floating-mini-player compact"
        data-testid="floating-mini-player"
        data-mode="compact"
        style={{ right: pos.right, bottom: pos.bottom }}
        onPointerDown={startDrag}
        title="Glisser pour déplacer le mini-lecteur"
      >
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            overflow: 'hidden',
            background: 'linear-gradient(135deg, rgba(133,43,255,0.45), rgba(32,217,255,0.3))',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            position: 'relative',
          }}
        >
          {media.coverUrl ? (
            <img src={media.coverUrl} alt="" className="vox-natural-media" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : media.source === 'social' ? (
            <Radio size={17} color="#20D9FF" />
          ) : (
            <Disc3 size={17} color="#fff" />
          )}
          <span
            style={{
              position: 'absolute',
              bottom: 3,
              right: 3,
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: media.isPlaying ? '#34d399' : '#A5A5B8',
              boxShadow: media.isPlaying ? '0 0 8px #34d399' : 'none',
            }}
          />
        </div>

        <button
          type="button"
          className="btn-icon-circle"
          data-testid="mini-player-toggle-play"
          onClick={onTogglePlay}
          title={media.isPlaying ? 'Pause' : 'Lecture'}
          style={{ width: 32, height: 32 }}
        >
          {media.isPlaying ? <Pause size={15} /> : <Play size={15} style={{ marginLeft: 1 }} />}
        </button>

        <div style={{ minWidth: 0, maxWidth: 110, cursor: 'grab' }}>
          <div style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {media.title}
          </div>
          <div style={{ fontSize: 10, color: media.source === 'local' ? '#20D9FF' : '#B44AFF', fontWeight: 600 }}>
            {media.source === 'local' ? 'Audio appareil' : 'Audio VOX'}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-icon btn-ghost"
          data-testid="mini-player-expand"
          onClick={() => (media.source === 'local' ? onOpenFullPlayer() : onChangeMode('expanded'))}
          title={media.source === 'local' ? 'Plein écran' : 'Développer le mini-lecteur'}
          aria-label="Plein écran"
          style={{ padding: 5 }}
        >
          <Maximize2 size={14} />
        </button>

        <button
          type="button"
          className="btn btn-icon btn-ghost"
          data-testid="mini-player-hide"
          onClick={() => onChangeMode('hidden')}
          title="Masquer sans interrompre la lecture"
          style={{ padding: 5 }}
        >
          <EyeOff size={14} />
        </button>
      </div>
    );
  }

  return (
    <div
      className="floating-mini-player expanded"
      data-testid="floating-mini-player"
      data-mode="expanded"
      style={{ right: pos.right, bottom: pos.bottom }}
      onPointerDown={startDrag}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'grab' }}>
          <GripHorizontal size={14} color="var(--text-muted)" />
          <span
            className="badge-pill"
            style={{
              fontSize: 10,
              padding: '2px 8px',
              background: media.source === 'local' ? 'rgba(32,217,255,0.14)' : 'rgba(133,43,255,0.18)',
              borderColor: media.source === 'local' ? 'rgba(32,217,255,0.38)' : 'rgba(180,74,255,0.4)',
              color: media.source === 'local' ? '#20D9FF' : '#d8b4fe',
            }}
          >
            {media.source === 'local' ? (
              <>
                <FolderOpen size={11} /> Audio personnel (appareil)
              </>
            ) : (
              <>
                <Radio size={11} /> Audio social VOX
              </>
            )}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {media.source === 'local' && (
            <button
              type="button"
              className="btn btn-icon btn-ghost"
              data-testid="mini-player-open-full"
              onClick={onOpenFullPlayer}
              style={{ padding: 5 }}
              aria-label="Plein écran"
              title="Plein écran"
            >
              <Maximize2 size={14} />
            </button>
          )}
          <button
            type="button"
            className="btn btn-icon btn-ghost"
            data-testid="mini-player-collapse"
            onClick={() => onChangeMode('compact')}
            title="Réduire le mini-lecteur"
            style={{ padding: 5 }}
          >
            <Minimize2 size={14} />
          </button>
          <button
            type="button"
            className="btn btn-icon btn-ghost"
            data-testid="mini-player-hide"
            onClick={() => onChangeMode('hidden')}
            title="Masquer sans interrompre la lecture"
            style={{ padding: 5 }}
          >
            <EyeOff size={14} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 11,
            overflow: 'hidden',
            background: 'linear-gradient(135deg, rgba(133,43,255,0.45), rgba(49,91,255,0.45))',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            cursor: media.source === 'local' ? 'pointer' : 'default',
          }}
          onClick={() => {
            if (media.source === 'local') onOpenFullPlayer();
          }}
        >
          {media.coverUrl ? (
            <img src={media.coverUrl} alt="" className="vox-natural-media" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : media.source === 'social' ? (
            <Radio size={20} color="#20D9FF" />
          ) : (
            <Disc3 size={20} color="#fff" />
          )}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {media.title}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {media.subtitle}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {media.canStepTrack && (
            <button type="button" className="btn btn-icon btn-ghost" onClick={onPrev} title="Précédent" style={{ padding: 6 }}>
              <SkipBack size={15} />
            </button>
          )}
          <button
            type="button"
            className="btn-icon-circle"
            data-testid="mini-player-toggle-play"
            onClick={onTogglePlay}
            title={media.isPlaying ? 'Pause' : 'Lecture'}
            style={{ width: 36, height: 36 }}
          >
            {media.isPlaying ? <Pause size={16} /> : <Play size={16} style={{ marginLeft: 2 }} />}
          </button>
          {media.canStepTrack && (
            <button type="button" className="btn btn-icon btn-ghost" onClick={onNext} title="Suivant" style={{ padding: 6 }}>
              <SkipForward size={15} />
            </button>
          )}
        </div>
      </div>

      <div style={{ marginTop: 10 }}>
        <input
          type="range"
          min={0}
          max={Math.max(1, media.duration)}
          step={0.5}
          value={Math.min(media.currentTime, Math.max(1, media.duration))}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="range-slider"
          style={{ width: '100%' }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, fontSize: 11, color: 'var(--text-muted)' }}>
          <span>
            {formatDuration(media.currentTime)} / {formatDuration(media.duration)} ({Math.round(progressPct)}%)
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <button
              type="button"
              className="btn btn-icon btn-ghost"
              onClick={() => onVolume(media.volume === 0 ? 0.85 : 0)}
              style={{ padding: 3 }}
            >
              {media.volume === 0 ? <VolumeX size={13} /> : <Volume2 size={13} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={media.volume}
              onChange={(e) => onVolume(Number(e.target.value))}
              className="range-slider"
              style={{ width: 58 }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
