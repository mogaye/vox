import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Crown,
  Globe2,
  Heart,
  ListMusic,
  Pause,
  Play,
  PlusCircle,
  Radio,
  Shield,
  X,
} from 'lucide-react';
import type { AppPage } from '../types/audio';
import type { VoxUser } from '../types/vox';

interface RadioFabProps {
  activePage: AppPage;
  isRadioSection: boolean;
  totalStations: number;
  favoritesCount: number;
  currentUser: VoxUser | null;
  hasActiveStation: boolean;
  isRadioPlaying: boolean;
  activeStationName?: string;
  onToggleRadioPlay: () => void;
  onNavigate: (page: AppPage) => void;
}

interface FabPos {
  x: number;
  y: number;
}

const STORAGE_KEY = 'resono_radio_fab_pos';
const FAB_SIZE = 44;
const PILL_WIDTH = 90;
const EDGE_MARGIN = 12;
const TOP_SAFE = 72;
const BOTTOM_SAFE = 92;
const DRAG_THRESHOLD = 6;

function getEffectiveViewport(): { w: number; h: number; zoom: number } {
  if (typeof window === 'undefined') return { w: 1200, h: 800, zoom: 1 };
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
  const fallback = clampPos(w - fabW - EDGE_MARGIN, h * 0.56, fabW);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { xRatio?: number; yRatio?: number };
    const x = typeof parsed.xRatio === 'number' ? parsed.xRatio * w : w - fabW - EDGE_MARGIN;
    const y = typeof parsed.yRatio === 'number' ? parsed.yRatio * h : h * 0.56;
    return clampPos(x, y, fabW);
  } catch {
    return fallback;
  }
}

function savePos(pos: FabPos): void {
  try {
    const { w, h } = getEffectiveViewport();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ xRatio: w > 0 ? pos.x / w : 0.9, yRatio: h > 0 ? pos.y / h : 0.56 })
    );
  } catch {
    // ignore
  }
}

export const RadioFab: React.FC<RadioFabProps> = ({
  activePage,
  isRadioSection,
  totalStations,
  favoritesCount,
  currentUser,
  hasActiveStation,
  isRadioPlaying,
  activeStationName,
  onToggleRadioPlay,
  onNavigate,
}) => {
  const [open, setOpen] = useState(false);
  const effectiveW = hasActiveStation ? PILL_WIDTH : FAB_SIZE;
  const [pos, setPos] = useState<FabPos>(() => loadSavedPos(effectiveW));
  const [dragging, setDragging] = useState(false);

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
    const onResize = () => setPos((prev) => clampPos(prev.x, prev.y, effectiveW));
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
      // ignore
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = (e.clientX - d.startClientX) / d.zoom;
    const dy = (e.clientY - d.startClientY) / d.zoom;
    if (!d.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD) d.moved = true;
    if (d.moved) setPos(clampPos(d.startX + dx, d.startY + dy, effectiveW));
  };

  const finishDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    if (!d.moved) {
      if (d.action === 'togglePlay') onToggleRadioPlay();
      else setOpen((prev) => !prev);
      return;
    }
    setPos((prev) => {
      const next = clampPos(prev.x, prev.y, effectiveW);
      savePos(next);
      return next;
    });
  };

  const items: { id: AppPage; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'radio_home', label: 'Accueil RESONO Radio', icon: <Radio size={15} />, badge: totalStations || undefined },
    { id: 'radio_explore', label: 'Explorer (Continents & Pays)', icon: <Globe2 size={15} /> },
    { id: 'radio_favorites', label: 'Radios favorites', icon: <Heart size={15} />, badge: favoritesCount || undefined },
    { id: 'radio_history', label: 'Historique d’écoute', icon: <Clock size={15} /> },
    { id: 'radio_playlists', label: 'Listes personnalisées', icon: <ListMusic size={15} /> },
    { id: 'radio_submit', label: 'Proposer une radio', icon: <PlusCircle size={15} /> },
    { id: 'radio_premium', label: 'Offre Free & Premium', icon: <Crown size={15} /> },
    ...(currentUser?.role === 'admin'
      ? [{ id: 'radio_admin' as AppPage, label: 'Administration Radio', icon: <Shield size={15} /> }]
      : []),
  ];

  return (
    <>
      {hasActiveStation ? (
        <div
          className={`vox-m-audio-fab-pill resono-radio-fab-pill ${isRadioSection ? 'active' : ''} ${dragging ? 'dragging' : ''}`}
          style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
          role="group"
          aria-label="Contrôle RESONO Radio flottant"
        >
          <button
            type="button"
            className={`vox-m-audio-fab-part play ${isRadioPlaying ? 'playing' : ''}`}
            onPointerDown={(e) => handlePointerDown(e, 'togglePlay')}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            aria-label={isRadioPlaying ? 'Pause radio' : 'Écouter la radio'}
            title={activeStationName ? `${activeStationName} (déplaçable)` : 'Radio (déplaçable)'}
          >
            {isRadioPlaying ? <Pause size={16} strokeWidth={2.4} /> : <Play size={16} strokeWidth={2.4} style={{ marginLeft: 1 }} />}
          </button>
          <span className="vox-m-audio-fab-sep" aria-hidden="true" />
          <button
            type="button"
            className="vox-m-audio-fab-part"
            onPointerDown={(e) => handlePointerDown(e, 'menu')}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            aria-label="Menu RESONO Radio"
            title="RESONO Radio"
            aria-expanded={open}
          >
            <Radio size={15} strokeWidth={2.2} />
            {isRadioPlaying && <span className="resono-radio-live-dot" aria-hidden="true" />}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={`vox-m-audio-fab resono-radio-fab ${isRadioSection ? 'active' : ''} ${dragging ? 'dragging' : ''}`}
          style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
          onPointerDown={(e) => handlePointerDown(e, 'menu')}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          aria-label="RESONO Radio"
          title="RESONO Radio (déplaçable)"
          aria-expanded={open}
          data-testid="radio-fab-btn"
        >
          <Radio size={18} strokeWidth={2.2} />
          {totalStations > 0 && <span className="vox-m-audio-fab-dot" style={{ background: '#ff4d6d' }} aria-hidden="true" />}
        </button>
      )}

      {open && (
        <div
          className="vox-m-audio-sheet-backdrop"
          role="presentation"
          onClick={() => setOpen(false)}
        >
          <div
            className="vox-m-audio-sheet resono-radio-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="RESONO Radio"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="vox-m-audio-sheet-handle" aria-hidden="true" />
            <div className="vox-m-audio-sheet-header">
              <div className="vox-m-audio-sheet-title">
                <span
                  className="vox-m-audio-sheet-icon"
                  style={{ background: 'linear-gradient(135deg, #ff3366, #4B3BFF)' }}
                >
                  <Radio size={15} />
                </span>
                <span>RESONO Radio</span>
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

            <div className="vox-m-audio-sheet-footer">
              <div className="vox-m-audio-sheet-status">
                <Radio size={12} />
                <span>
                  {totalStations > 0
                    ? `${totalStations} station${totalStations > 1 ? 's' : ''} active${totalStations > 1 ? 's' : ''} · Sans API externe`
                    : 'Catalogue indépendant · Aucune API externe'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
