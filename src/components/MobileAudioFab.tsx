import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Clock,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Heart,
  History,
  Home,
  Layers,
  ListMusic,
  Mic,
  Music2,
  Pause,
  Play,
  X,
} from 'lucide-react';
import type { AppPage, ScanProgress } from '../types/audio';
import { isElectronRuntime } from '../utils/format';
import { isAndroidNativeAudioAvailable } from '../native/androidAudioBridge';

interface MobileAudioFabProps {
  activePage: AppPage;
  isLocalSection: boolean;
  totalTracks: number;
  favoritesCount: number;
  unclassifiedCount: number;
  transcriptionsCount: number;
  scanProgress: ScanProgress;
  hasPendingScan: boolean;
  hasActiveMedia?: boolean;
  isMediaPlaying?: boolean;
  onToggleMediaPlay?: () => void;
  onNavigate: (page: AppPage) => void;
  onTriggerScan: () => void;
  onResumeScan: () => void;
  onPickFolder?: () => void;
  onPickFiles?: () => void;
}

interface FabPos {
  x: number;
  y: number;
}

const STORAGE_KEY = 'vox_mobile_audio_fab_pos';
const FAB_SIZE = 40;
const PILL_WIDTH = 82;
const EDGE_MARGIN = 10;
const TOP_SAFE = 72;
const BOTTOM_SAFE = 92;
const DRAG_THRESHOLD = 6;

function getEffectiveViewport(): { w: number; h: number; zoom: number } {
  if (typeof window === 'undefined') return { w: 400, h: 800, zoom: 1 };
  const zoom = Number(document.documentElement.style.zoom || 1) || 1;
  return {
    w: window.innerWidth / zoom,
    h: window.innerHeight / zoom,
    zoom,
  };
}

function clampPos(x: number, y: number, fabW = FAB_SIZE): FabPos {
  const { w, h } = getEffectiveViewport();
  const minX = EDGE_MARGIN;
  const maxX = Math.max(minX, w - fabW - EDGE_MARGIN);
  const minY = TOP_SAFE;
  const maxY = Math.max(minY, h - FAB_SIZE - BOTTOM_SAFE);
  return {
    x: Math.min(maxX, Math.max(minX, x)),
    y: Math.min(maxY, Math.max(minY, y)),
  };
}

function loadSavedPos(fabW = FAB_SIZE): FabPos {
  const { w, h } = getEffectiveViewport();
  const fallback: FabPos = clampPos(w - fabW - EDGE_MARGIN, h * 0.68, fabW);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as {
      xRatio?: number;
      yRatio?: number;
      side?: 'left' | 'right';
    };
    const x =
      typeof parsed.xRatio === 'number'
        ? parsed.xRatio * w
        : parsed.side === 'left'
          ? EDGE_MARGIN
          : w - fabW - EDGE_MARGIN;
    const y = typeof parsed.yRatio === 'number' ? parsed.yRatio * h : h * 0.68;
    return clampPos(x, y, fabW);
  } catch {
    return fallback;
  }
}

function savePos(pos: FabPos): void {
  try {
    const { w, h } = getEffectiveViewport();
    const xRatio = w > 0 ? pos.x / w : 0.85;
    const yRatio = h > 0 ? pos.y / h : 0.68;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ xRatio, yRatio }));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export const MobileAudioFab: React.FC<MobileAudioFabProps> = ({
  activePage,
  isLocalSection,
  totalTracks,
  favoritesCount,
  unclassifiedCount,
  transcriptionsCount,
  scanProgress,
  hasPendingScan,
  hasActiveMedia = false,
  isMediaPlaying = false,
  onToggleMediaPlay,
  onNavigate,
  onTriggerScan,
  onResumeScan,
  onPickFolder,
  onPickFiles,
}) => {
  const [open, setOpen] = useState(false);
  const effectiveW = hasActiveMedia && onToggleMediaPlay ? PILL_WIDTH : FAB_SIZE;
  const [pos, setPos] = useState<FabPos>(() => loadSavedPos(effectiveW));
  const [dragging, setDragging] = useState(false);
  const canScan = isElectronRuntime() || isAndroidNativeAudioAvailable();

  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    moved: boolean;
    zoom: number;
    action: 'menu' | 'togglePlay';
  } | null>(null);

  useEffect(() => {
    setPos((prev) => clampPos(prev.x, prev.y, effectiveW));
  }, [effectiveW]);

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => clampPos(prev.x, prev.y, effectiveW));
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [effectiveW]);

  const handlePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    action: 'menu' | 'togglePlay'
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const { zoom } = getEffectiveViewport();
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: pos.x,
      startY: pos.y,
      moved: false,
      zoom,
      action,
    };
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture unsupported
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = (e.clientX - d.startClientX) / d.zoom;
    const dy = (e.clientY - d.startClientY) / d.zoom;
    if (!d.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD) {
      d.moved = true;
    }
    if (d.moved) {
      setPos(clampPos(d.startX + dx, d.startY + dy, effectiveW));
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDragging(false);

    if (!d.moved) {
      if (d.action === 'togglePlay' && onToggleMediaPlay) {
        onToggleMediaPlay();
      } else {
        setOpen((prev) => !prev);
      }
      return;
    }

    setPos((prev) => {
      const next = clampPos(prev.x, prev.y, effectiveW);
      savePos(next);
      return next;
    });
  };

  const items: { id: AppPage; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'home', label: 'Accueil audio', icon: <Home size={15} /> },
    { id: 'all', label: 'Tous les audios', icon: <Music2 size={15} />, badge: totalTracks || undefined },
    { id: 'playlists', label: 'Playlists', icon: <ListMusic size={15} /> },
    {
      id: 'categories',
      label: 'Catégories',
      icon: <Layers size={15} />,
      badge: unclassifiedCount > 0 ? unclassifiedCount : undefined,
    },
    { id: 'favorites', label: 'Favoris locaux', icon: <Heart size={15} />, badge: favoritesCount || undefined },
    { id: 'recent', label: 'Récemment écoutés', icon: <Clock size={15} /> },
    { id: 'history', label: 'Historique', icon: <History size={15} /> },
    {
      id: 'transcriptions',
      label: 'Transcriptions',
      icon: <Mic size={15} />,
      badge: transcriptionsCount || undefined,
    },
    { id: 'folders', label: 'Dossiers locaux', icon: <FolderOpen size={15} /> },
    { id: 'storage', label: 'Stockage local', icon: <HardDrive size={15} /> },
  ];

  const isScanning = scanProgress.status === 'scanning';

  return (
    <>
      {hasActiveMedia && onToggleMediaPlay ? (
        <div
          className={`vox-m-audio-fab-pill ${isLocalSection ? 'active' : ''} ${dragging ? 'dragging' : ''}`}
          style={{
            left: `${pos.x}px`,
            top: `${pos.y}px`,
          }}
          role="group"
          aria-label="Contrôle audio flottant"
        >
          <button
            type="button"
            className={`vox-m-audio-fab-part play ${isMediaPlaying ? 'playing' : ''}`}
            onPointerDown={(e) => handlePointerDown(e, 'togglePlay')}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            aria-label={isMediaPlaying ? 'Mettre en pause' : 'Lire'}
            title={isMediaPlaying ? 'Pause (déplaçable)' : 'Play (déplaçable)'}
          >
            {isMediaPlaying ? <Pause size={16} strokeWidth={2.4} /> : <Play size={16} strokeWidth={2.4} style={{ marginLeft: 1 }} />}
          </button>
          <span className="vox-m-audio-fab-sep" aria-hidden="true" />
          <button
            type="button"
            className="vox-m-audio-fab-part"
            onPointerDown={(e) => handlePointerDown(e, 'menu')}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            aria-label="Mon Audio Local"
            title="Mon Audio Local"
            aria-expanded={open}
          >
            <Music2 size={15} strokeWidth={2.2} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={`vox-m-audio-fab ${isLocalSection ? 'active' : ''} ${dragging ? 'dragging' : ''}`}
          style={{
            left: `${pos.x}px`,
            top: `${pos.y}px`,
          }}
          onPointerDown={(e) => handlePointerDown(e, 'menu')}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          aria-label="Mon Audio Local"
          title="Mon Audio Local (déplaçable)"
          aria-expanded={open}
        >
          <Music2 size={17} strokeWidth={2.2} />
          {totalTracks > 0 && (
            <span className="vox-m-audio-fab-dot" aria-hidden="true" />
          )}
        </button>
      )}

      {open && (
        <div
          className="vox-m-audio-sheet-backdrop"
          role="presentation"
          onClick={() => setOpen(false)}
        >
          <div
            className="vox-m-audio-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Mon Audio Local"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="vox-m-audio-sheet-handle" aria-hidden="true" />
            <div className="vox-m-audio-sheet-header">
              <div className="vox-m-audio-sheet-title">
                <span className="vox-m-audio-sheet-icon">
                  <Music2 size={15} />
                </span>
                <span>Mon Audio Local</span>
              </div>
              <button
                type="button"
                className="vox-m-audio-sheet-close"
                onClick={() => setOpen(false)}
                aria-label="Fermer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="vox-m-audio-sheet-list">
              {items.map((item) => {
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`vox-m-audio-sheet-item ${active ? 'active' : ''}`}
                    onClick={() => {
                      onNavigate(item.id);
                      setOpen(false);
                    }}
                  >
                    <span className="vox-m-audio-sheet-item-icon">{item.icon}</span>
                    <span className="vox-m-audio-sheet-item-label">{item.label}</span>
                    {item.badge !== undefined && (
                      <span className="vox-m-audio-sheet-badge">{item.badge}</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="vox-m-audio-sheet-footer" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 7 }}>
              {!canScan && (onPickFolder || onPickFiles) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {onPickFolder && (
                    <button
                      type="button"
                      className="vox-m-cta-primary vox-m-cta-sm"
                      style={{ flex: 1, height: 32, fontSize: 11.5 }}
                      onClick={() => {
                        onPickFolder();
                        setOpen(false);
                      }}
                    >
                      <FolderPlus size={13} /> Importer un dossier
                    </button>
                  )}
                  {onPickFiles && (
                    <button
                      type="button"
                      className="vox-m-cta-secondary vox-m-cta-sm"
                      style={{ height: 32, fontSize: 11.5, padding: '0 11px' }}
                      onClick={() => {
                        onPickFiles();
                        setOpen(false);
                      }}
                    >
                      Fichiers
                    </button>
                  )}
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div className="vox-m-audio-sheet-status">
                  <Activity size={12} />
                  <span>
                    {isScanning
                      ? `${scanProgress.analyzedCount}/${scanProgress.detectedCount} analysés`
                      : scanProgress.status === 'paused' || hasPendingScan
                        ? 'Analyse interrompue'
                        : `${totalTracks} fichier${totalTracks > 1 ? 's' : ''} local${totalTracks > 1 ? 'ux' : ''}`}
                  </span>
                </div>
                {canScan &&
                  (scanProgress.status === 'paused' || hasPendingScan ? (
                    <button
                      type="button"
                      className="vox-m-cta-primary vox-m-cta-sm"
                      onClick={() => {
                        onResumeScan();
                        setOpen(false);
                      }}
                    >
                      Reprendre
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="vox-m-cta-secondary vox-m-cta-sm"
                      style={{ height: 30, fontSize: 11.5, padding: '0 11px' }}
                      onClick={() => {
                        onTriggerScan();
                        setOpen(false);
                      }}
                      disabled={isScanning}
                    >
                      {isScanning ? 'Analyse…' : 'Rescanner'}
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
