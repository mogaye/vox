import React, { useState } from 'react';
import {
  ChevronDown,
  Clock,
  Download,
  Edit2,
  Heart,
  Mic,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Subtitles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AudioTrack, TranscriptSegment } from '../types/audio';
import { CATEGORY_LABELS } from '../types/audio';
import type { RepeatMode, SleepTimerMode } from '../store/useAudioPlayer';
import {
  formatDuration,
  getArtworkUrl,
  getDisplayTitle,
  getLanguageLabel,
} from '../utils/format';
import { renderCategoryIcon } from './CategoryArtwork';

interface ExpandedPlayerProps {
  track: AudioTrack;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  playbackSpeed: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  sleepTimer: SleepTimerMode;
  playbackError: string | null;
  segments: TranscriptSegment[];
  subtitleMode: 'none' | 'below' | 'side' | 'overlay';
  subtitlesEnabled: boolean;
  transcribing: boolean;
  transcriptionProgressMsg: string | null;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onSkipBy: (delta: number) => void;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onSpeedChange: (rate: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSleepTimerChange: (m: number | null | 'end_of_track') => void;
  onToggleFavorite: (trackId: string) => void;
  onToggleListenLater: (trackId: string) => void;
  onChangeSubtitleMode: (mode: 'none' | 'below' | 'side' | 'overlay') => void;
  onToggleSubtitles: () => void;
  onTranscribe: (trackId: string, language: string, force?: boolean) => Promise<void>;
  onUpdateSegmentText: (segmentId: string, text: string) => Promise<void>;
  onExportTranscript: (trackId: string, format: 'txt' | 'srt' | 'vtt') => Promise<void>;
  fluidPresetName: string;
  onCycleFluid: () => void;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];

export const ExpandedPlayer: React.FC<ExpandedPlayerProps> = ({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  playbackSpeed,
  shuffle,
  repeatMode,
  sleepTimer,
  playbackError,
  segments,
  subtitleMode,
  subtitlesEnabled,
  transcribing,
  transcriptionProgressMsg,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onSkipBy,
  onVolumeChange,
  onToggleMute,
  onSpeedChange,
  onToggleShuffle,
  onCycleRepeat,
  onSleepTimerChange,
  onToggleFavorite,
  onToggleListenLater,
  onChangeSubtitleMode,
  onToggleSubtitles,
  onTranscribe,
  onUpdateSegmentText,
  onExportTranscript,
  fluidPresetName,
  onCycleFluid,
}) => {
  const [selectedLang, setSelectedLang] = useState('auto');
  const [transcriptSearch, setTranscriptSearch] = useState('');
  const [editingSegId, setEditingSegId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [viewMode, setViewMode] = useState<'cover' | 'lyrics'>('cover');
  const [optionsOpen, setOptionsOpen] = useState(false);

  const total = duration > 0 ? duration : track.durationSec ?? 0;
  const remaining = Math.max(0, total - currentTime);
  const progressPct = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;
  const artwork = getArtworkUrl(track.artworkPath);

  const activeSegment = segments.find(
    (s) => currentTime >= s.startSec && currentTime <= s.endSec
  );

  const filteredSegments = transcriptSearch.trim()
    ? segments.filter((s) => s.text.toLowerCase().includes(transcriptSearch.toLowerCase()))
    : segments;

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(playbackSpeed);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    onSpeedChange(next);
  };

  const sleepLabel =
    sleepTimer === null
      ? 'Désactivé'
      : sleepTimer.type === 'end_of_track'
        ? 'Fin du titre'
        : formatDuration(sleepTimer.remainingSec);

  return (
    <div className="resono-fs-backdrop" role="dialog" aria-modal="true" aria-label="Lecteur plein écran">
      {/* Couche de fond atmosphérique */}
      {artwork ? (
        <div
          className="resono-fs-ambient-art"
          style={{ backgroundImage: `url(${artwork})` }}
          aria-hidden="true"
        />
      ) : (
        <div className="resono-fs-ambient-grad" aria-hidden="true" />
      )}
      <div className="resono-fs-scrim" aria-hidden="true" />

      <div className="resono-fs-shell">
        {/* 1. Barre supérieure épurée (3 zones) */}
        <header className="resono-fs-header">
          <button
            type="button"
            className="resono-fs-icon-btn"
            onClick={onClose}
            aria-label="Réduire"
            title="Réduire"
          >
            <ChevronDown size={22} />
          </button>

          <div className="resono-fs-header-meta">
            <span className="resono-fs-kicker">RESONO AUDIO</span>
            <span className="resono-fs-context">
              {CATEGORY_LABELS[track.category]}
              {sleepTimer ? ` · Veille ${sleepLabel}` : ''}
            </span>
          </div>

          <div className="resono-fs-header-right">
            <button
              type="button"
              className={`resono-fs-icon-btn ${viewMode === 'lyrics' ? 'active' : ''}`}
              onClick={() => setViewMode((v) => (v === 'lyrics' ? 'cover' : 'lyrics'))}
              aria-label="Transcription & paroles"
              title="Transcription & paroles"
            >
              <Mic size={17} />
            </button>
            <button
              type="button"
              className={`resono-fs-icon-btn ${optionsOpen ? 'active' : ''}`}
              onClick={() => setOptionsOpen((v) => !v)}
              aria-label="Options de lecture"
              title="Options de lecture"
            >
              <SlidersHorizontal size={17} />
            </button>
          </div>
        </header>

        {/* 2. Scène centrale : Pochette OU Transcription (jamais empilées en désordre) */}
        <main className="resono-fs-stage">
          {viewMode === 'cover' ? (
            <div className="resono-fs-art-wrap">
              <div className={`resono-fs-art-card ${isPlaying ? 'playing' : ''}`}>
                {artwork ? (
                  <img
                    src={artwork}
                    alt={getDisplayTitle(track)}
                    className="resono-fs-art-img"
                  />
                ) : (
                  <div className="resono-fs-art-fallback">
                    <div className="resono-fs-ring r1" aria-hidden="true" />
                    <div className="resono-fs-ring r2" aria-hidden="true" />
                    {renderCategoryIcon(track.category, 68, '#EEF4FF')}
                  </div>
                )}
              </div>

              {subtitlesEnabled && subtitleMode === 'overlay' && activeSegment && (
                <div className="resono-fs-subtitle-line">
                  {activeSegment.text}
                </div>
              )}
            </div>
          ) : (
            <div className="resono-fs-lyrics-panel">
              <div className="resono-fs-lyrics-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <Mic size={15} color="#1CE2FF" />
                  <span style={{ fontWeight: 600, fontSize: 13.5 }}>Transcription</span>
                  {track.transcriptLanguage && (
                    <span className="resono-fs-lang-text">
                      · {getLanguageLabel(track.transcriptLanguage)}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <select
                    className="resono-fs-select"
                    value={selectedLang}
                    onChange={(e) => setSelectedLang(e.target.value)}
                    aria-label="Langue"
                  >
                    <option value="auto">Auto</option>
                    <option value="fr">FR</option>
                    <option value="en">EN</option>
                    <option value="ar">AR</option>
                    <option value="es">ES</option>
                    <option value="de">DE</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ fontSize: 12, padding: '6px 12px' }}
                    disabled={transcribing}
                    onClick={() => onTranscribe(track.id, selectedLang, false)}
                  >
                    {transcribing ? 'Analyse…' : segments.length > 0 ? 'Relancer' : 'Transcrire'}
                  </button>
                </div>
              </div>

              {transcriptionProgressMsg && (
                <div style={{ fontSize: 12, color: '#1CE2FF' }}>{transcriptionProgressMsg}</div>
              )}

              {segments.length > 0 && (
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input
                    className="resono-fs-search"
                    placeholder="Rechercher un passage…"
                    value={transcriptSearch}
                    onChange={(e) => setTranscriptSearch(e.target.value)}
                  />
                  <button type="button" className="resono-fs-mini-btn" onClick={() => onExportTranscript(track.id, 'txt')} title="Exporter TXT">
                    <Download size={13} />
                  </button>
                </div>
              )}

              <div className="resono-fs-lyrics-list">
                {segments.length === 0 ? (
                  <div className="resono-fs-lyrics-empty">
                    {track.transcriptError ?? 'Appuyez sur Transcrire pour afficher la parole synchronisée.'}
                  </div>
                ) : (
                  filteredSegments.map((seg) => {
                    const isActive = activeSegment?.id === seg.id;
                    const isEditing = editingSegId === seg.id;
                    return (
                      <div
                        key={seg.id}
                        className={`resono-fs-lyric-row ${isActive ? 'active' : ''}`}
                        onClick={() => !isEditing && onSeek(seg.startSec)}
                      >
                        <span className="resono-fs-lyric-time">{formatDuration(seg.startSec)}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          {isEditing ? (
                            <div style={{ display: 'flex', gap: 6 }} onClick={(e) => e.stopPropagation()}>
                              <input
                                className="resono-fs-search"
                                value={editingText}
                                onChange={(e) => setEditingText(e.target.value)}
                                onKeyDown={async (e) => {
                                  if (e.key === 'Enter') {
                                    await onUpdateSegmentText(seg.id, editingText);
                                    setEditingSegId(null);
                                  }
                                }}
                              />
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ padding: '4px 10px', fontSize: 12 }}
                                onClick={async () => {
                                  await onUpdateSegmentText(seg.id, editingText);
                                  setEditingSegId(null);
                                }}
                              >
                                OK
                              </button>
                            </div>
                          ) : (
                            <span>{seg.text}</span>
                          )}
                        </div>
                        {!isEditing && (
                          <button
                            type="button"
                            className="resono-fs-mini-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingSegId(seg.id);
                              setEditingText(seg.text);
                            }}
                            aria-label="Modifier"
                          >
                            <Edit2 size={12} />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {playbackError && <div className="resono-fs-error">{playbackError}</div>}
        </main>

        {/* 3. Dock de commandes unifié en bas */}
        <footer className="resono-fs-dock">
          {/* Titre / Artiste + Favoris */}
          <div className="resono-fs-meta-row">
            <div style={{ minWidth: 0, flex: 1 }}>
              <h1 className="resono-fs-title">{getDisplayTitle(track)}</h1>
              <p className="resono-fs-subtitle">
                {track.tagArtist || CATEGORY_LABELS[track.category]}
              </p>
            </div>
            <div className="resono-fs-meta-actions">
              <button
                type="button"
                className={`resono-fs-icon-btn ${track.isFavorite ? 'accent' : ''}`}
                onClick={() => onToggleFavorite(track.id)}
                aria-label="Favori"
              >
                <Heart size={20} fill={track.isFavorite ? '#1CE2FF' : 'none'} />
              </button>
              <button
                type="button"
                className={`resono-fs-icon-btn ${track.listenLater ? 'accent' : ''}`}
                onClick={() => onToggleListenLater(track.id)}
                aria-label="À écouter plus tard"
              >
                <Clock size={19} />
              </button>
            </div>
          </div>

          {/* Barre de progression & compteurs */}
          <div className="resono-fs-progress-wrap">
            <input
              type="range"
              min={0}
              max={Math.max(1, total)}
              step={0.1}
              value={Math.min(currentTime, total || currentTime)}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="resono-fs-scrubber"
              style={{
                background: `linear-gradient(to right, #FFFFFF ${progressPct}%, rgba(255,255,255,0.2) ${progressPct}%)`,
              }}
              aria-label="Position de lecture"
            />
            <div className="resono-fs-times">
              <span>{formatDuration(currentTime)}</span>
              <span>-{formatDuration(remaining)}</span>
            </div>
          </div>

          {/* Commandes principales */}
          <div className="resono-fs-transport">
            <button
              type="button"
              className={`resono-fs-tbtn ${shuffle ? 'active' : ''}`}
              onClick={onToggleShuffle}
              aria-label="Aléatoire"
            >
              <Shuffle size={19} />
            </button>
            <button type="button" className="resono-fs-tbtn" onClick={onPrev} aria-label="Précédent">
              <SkipBack size={26} fill="currentColor" />
            </button>
            <button
              type="button"
              className="resono-fs-play-btn"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Lecture'}
            >
              {isPlaying ? (
                <Pause size={28} fill="#06070D" strokeWidth={0} />
              ) : (
                <Play size={28} fill="#06070D" strokeWidth={0} style={{ marginLeft: 3 }} />
              )}
            </button>
            <button type="button" className="resono-fs-tbtn" onClick={onNext} aria-label="Suivant">
              <SkipForward size={26} fill="currentColor" />
            </button>
            <button
              type="button"
              className={`resono-fs-tbtn ${repeatMode !== 'off' ? 'active' : ''}`}
              onClick={onCycleRepeat}
              aria-label={`Répétition : ${repeatMode}`}
            >
              {repeatMode === 'one' ? <Repeat1 size={19} /> : <Repeat size={19} />}
            </button>
          </div>

          {/* Rangée secondaire compacte */}
          <div className="resono-fs-utils">
            <button type="button" className="resono-fs-util-btn" onClick={() => onSkipBy(-10)} aria-label="Reculer de 10 secondes">
              <RotateCcw size={16} />
              <span>10s</span>
            </button>

            <div className="resono-fs-vol">
              <button type="button" className="resono-fs-util-btn" onClick={onToggleMute} aria-label="Volume">
                {muted || volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="resono-fs-vol-slider"
                aria-label="Niveau du volume"
              />
            </div>

            <button type="button" className="resono-fs-util-btn speed" onClick={cycleSpeed} aria-label="Vitesse de lecture">
              {playbackSpeed}×
            </button>

            <button type="button" className="resono-fs-util-btn" onClick={() => onSkipBy(10)} aria-label="Avancer de 10 secondes">
              <span>10s</span>
              <RotateCw size={16} />
            </button>
          </div>
        </footer>
      </div>

      {/* Feuille d'options organisée (ambiance, veille, sous-titres, vitesse) */}
      {optionsOpen && (
        <div className="resono-fs-sheet-backdrop" onClick={() => setOptionsOpen(false)}>
          <div className="resono-fs-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="resono-fs-sheet-head">
              <span style={{ fontWeight: 700, fontSize: 15 }}>Options de lecture</span>
              <button type="button" className="resono-fs-icon-btn" onClick={() => setOptionsOpen(false)} aria-label="Fermer">
                <X size={18} />
              </button>
            </div>

            <div className="resono-fs-sheet-group">
              <div className="resono-fs-sheet-label">
                <Moon size={14} /> Minuteur de veille
              </div>
              <div className="resono-fs-chip-row">
                {[
                  { label: 'Off', val: null },
                  { label: '15 m', val: 15 },
                  { label: '30 m', val: 30 },
                  { label: '45 m', val: 45 },
                  { label: '60 m', val: 60 },
                  { label: 'Fin', val: 'end_of_track' as const },
                ].map((opt) => {
                  const active =
                    (opt.val === null && sleepTimer === null) ||
                    (opt.val === 'end_of_track' && sleepTimer?.type === 'end_of_track') ||
                    (typeof opt.val === 'number' && sleepTimer?.type === 'minutes' && Math.ceil(sleepTimer.remainingSec / 60) === opt.val);
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      className={`resono-fs-opt-btn ${active ? 'active' : ''}`}
                      onClick={() => onSleepTimerChange(opt.val)}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="resono-fs-sheet-group">
              <div className="resono-fs-sheet-label">
                <Subtitles size={14} /> Sous-titres & transcription
              </div>
              <div className="resono-fs-chip-row">
                <button
                  type="button"
                  className={`resono-fs-opt-btn ${subtitlesEnabled ? 'active' : ''}`}
                  onClick={onToggleSubtitles}
                >
                  {subtitlesEnabled ? 'Activés' : 'Désactivés'}
                </button>
                {(['none', 'below', 'overlay'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`resono-fs-opt-btn ${subtitleMode === m ? 'active' : ''}`}
                    onClick={() => onChangeSubtitleMode(m)}
                  >
                    {m === 'none' ? 'Sans' : m === 'below' ? 'Sous lecteur' : 'Incrustés'}
                  </button>
                ))}
              </div>
            </div>

            <div className="resono-fs-sheet-group">
              <div className="resono-fs-sheet-label">Vitesse de lecture</div>
              <div className="resono-fs-chip-row">
                {SPEEDS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    className={`resono-fs-opt-btn ${playbackSpeed === sp ? 'active' : ''}`}
                    onClick={() => onSpeedChange(sp)}
                  >
                    {sp}×
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="resono-fs-sheet-action"
              onClick={onCycleFluid}
            >
              <Sparkles size={15} color="#1CE2FF" />
              <span>Ambiance visuelle : {fluidPresetName}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
