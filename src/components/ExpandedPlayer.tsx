import React, { useState } from 'react';
import {
  Clock,
  Download,
  Edit2,
  Heart,
  Mic,
  Moon,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Subtitles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AudioTrack, TranscriptSegment } from '../types/audio';
import { CATEGORY_LABELS, SUBCATEGORY_LABELS } from '../types/audio';
import type { RepeatMode, SleepTimerMode } from '../store/useAudioPlayer';
import {
  formatBytes,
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
  const [showTranscriptDrawer, setShowTranscriptDrawer] = useState(segments.length > 0);

  const total = duration > 0 ? duration : track.durationSec ?? 0;
  const remaining = Math.max(0, total - currentTime);
  const artwork = getArtworkUrl(track.artworkPath);

  const activeSegment = segments.find(
    (s) => currentTime >= s.startSec && currentTime <= s.endSec
  );

  const filteredSegments = transcriptSearch.trim()
    ? segments.filter((s) => s.text.toLowerCase().includes(transcriptSearch.toLowerCase()))
    : segments;

  const renderTranscriptBox = () => (
    <div
      className="glass-card"
      style={{
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        height: subtitleMode === 'side' ? '56vh' : 220,
        background: 'rgba(18, 22, 36, 0.56)',
        backdropFilter: 'blur(30px)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
          <Mic size={15} color="#22d3ee" />
          <span>Transcription synchronisée</span>
          {track.transcriptLanguage && (
            <span className="pill" style={{ background: 'rgba(34,211,238,0.16)', color: '#67e8f9' }}>
              {getLanguageLabel(track.transcriptLanguage)}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <select
            className="select-input"
            style={{ fontSize: 12, padding: '4px 8px' }}
            value={selectedLang}
            onChange={(e) => setSelectedLang(e.target.value)}
          >
            <option value="auto">Langue : Auto</option>
            <option value="fr">Français</option>
            <option value="en">Anglais</option>
            <option value="ar">Arabe</option>
            <option value="es">Espagnol</option>
            <option value="de">Allemand</option>
          </select>

          <button
            className="btn btn-primary"
            style={{ fontSize: 12, padding: '5px 11px' }}
            disabled={transcribing}
            onClick={() => onTranscribe(track.id, selectedLang, false)}
          >
            {transcribing ? 'Analyse...' : segments.length > 0 ? 'Retranscrire' : 'Transcrire'}
          </button>

          {track.transcriptStatus === 'no_speech' && (
            <button
              className="btn"
              style={{ fontSize: 12, padding: '5px 10px' }}
              disabled={transcribing}
              onClick={() => onTranscribe(track.id, selectedLang, true)}
            >
              Forcer
            </button>
          )}

          {segments.length > 0 && (
            <>
              <button className="btn" style={{ fontSize: 11.5, padding: '4px 9px' }} onClick={() => onExportTranscript(track.id, 'txt')}>
                <Download size={12} /> TXT
              </button>
              <button className="btn" style={{ fontSize: 11.5, padding: '4px 9px' }} onClick={() => onExportTranscript(track.id, 'srt')}>
                <Download size={12} /> SRT
              </button>
              <button className="btn" style={{ fontSize: 11.5, padding: '4px 9px' }} onClick={() => onExportTranscript(track.id, 'vtt')}>
                <Download size={12} /> VTT
              </button>
            </>
          )}
        </div>
      </div>

      {transcriptionProgressMsg && (
        <div style={{ fontSize: 12, color: '#22d3ee' }}>{transcriptionProgressMsg}</div>
      )}

      {segments.length > 0 && (
        <input
          className="search-input"
          style={{ paddingLeft: 12 }}
          placeholder="Rechercher un passage..."
          value={transcriptSearch}
          onChange={(e) => setTranscriptSearch(e.target.value)}
        />
      )}

      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 5 }}>
        {segments.length === 0 ? (
          <div style={{ color: 'var(--text-secondary)', fontSize: 13, padding: '14px 4px' }}>
            {track.transcriptError ??
              'Cliquez sur « Transcrire » pour afficher la parole synchronisée en local.'}
          </div>
        ) : (
          filteredSegments.map((seg) => {
            const isActive = activeSegment?.id === seg.id;
            const isEditing = editingSegId === seg.id;

            return (
              <div
                key={seg.id}
                onClick={() => !isEditing && onSeek(seg.startSec)}
                style={{
                  padding: '7px 11px',
                  borderRadius: 10,
                  cursor: 'pointer',
                  background: isActive ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255,255,255,0.03)',
                  border: isActive ? '1px solid rgba(34, 211, 238, 0.45)' : '1px solid transparent',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                }}
              >
                <span style={{ color: '#22d3ee', fontSize: 11.5, minWidth: 38 }}>
                  {formatDuration(seg.startSec)}
                </span>
                <div style={{ flex: 1 }}>
                  {isEditing ? (
                    <div style={{ display: 'flex', gap: 6 }} onClick={(e) => e.stopPropagation()}>
                      <input
                        className="select-input"
                        style={{ flex: 1 }}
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
                    <span style={{ fontSize: 13.5, color: isActive ? '#fff' : 'var(--text-secondary)' }}>
                      {seg.text}
                    </span>
                  )}
                </div>
                {!isEditing && (
                  <button
                    className="btn btn-icon btn-ghost"
                    style={{ padding: 3 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingSegId(seg.id);
                      setEditingText(seg.text);
                    }}
                  >
                    <Edit2 size={12} color="#94a3b8" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="expanded-player-backdrop">
      {/* Barre supérieure flottante épurée (exactement comme la vidéo : bouton × à gauche, pilule centrée, pilule droite) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <button
          className="topbar-circle-btn"
          style={{ width: 40, height: 40 }}
          onClick={onClose}
          title="Réduire le lecteur"
          aria-label="Réduire le lecteur"
        >
          <X size={18} />
        </button>

        <div className="floating-top-pill">
          <button
            className="btn btn-ghost"
            style={{ padding: '3px 8px', fontSize: 12.5, gap: 6 }}
            onClick={onCycleFluid}
            title="Cliquer pour changer de design fluide"
          >
            <Sparkles size={14} color="#22d3ee" />
            {fluidPresetName}
          </button>
          <span style={{ opacity: 0.2 }}>|</span>
          <Moon size={14} color={sleepTimer ? '#22d3ee' : '#b2bdd6'} />
          <select
            className="select-input"
            style={{ border: 'none', background: 'transparent', padding: '2px 4px', fontSize: 12.5 }}
            value={
              sleepTimer === null
                ? 'off'
                : sleepTimer.type === 'end_of_track'
                  ? 'end'
                  : 'active'
            }
            onChange={(e) => {
              const v = e.target.value;
              if (v === 'off') onSleepTimerChange(null);
              else if (v === 'end') onSleepTimerChange('end_of_track');
              else onSleepTimerChange(Number(v));
            }}
          >
            <option value="off" style={{ background: '#121521' }}>Minuteur de veille</option>
            <option value="15" style={{ background: '#121521' }}>Veille : 15 min</option>
            <option value="30" style={{ background: '#121521' }}>Veille : 30 min</option>
            <option value="45" style={{ background: '#121521' }}>Veille : 45 min</option>
            <option value="60" style={{ background: '#121521' }}>Veille : 60 min</option>
            <option value="end" style={{ background: '#121521' }}>Fin du fichier</option>
            {sleepTimer?.type === 'minutes' && (
              <option value="active" style={{ background: '#121521' }}>
                Reste {formatDuration(sleepTimer.remainingSec)}
              </option>
            )}
          </select>
        </div>

        <div className="floating-top-pill">
          <button
            className="btn btn-icon btn-ghost"
            style={{ padding: 4 }}
            onClick={onToggleMute}
            title="Volume"
          >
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
            style={{ width: 68 }}
          />
          <select
            className="select-input"
            style={{ border: 'none', background: 'transparent', padding: '2px 4px', fontSize: 12 }}
            value={playbackSpeed}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            title="Vitesse de lecture"
          >
            {SPEEDS.map((sp) => (
              <option key={sp} value={sp} style={{ background: '#121521' }}>
                {sp}x
              </option>
            ))}
          </select>
          <button
            className="btn btn-icon btn-ghost"
            style={{ padding: 4, color: showTranscriptDrawer ? '#22d3ee' : '#b2bdd6' }}
            onClick={() => setShowTranscriptDrawer((v) => !v)}
            title="Transcription & Paroles"
          >
            <Mic size={15} />
          </button>
          <button
            className="btn btn-icon btn-ghost"
            style={{ padding: 4, color: subtitlesEnabled ? '#22d3ee' : '#94a3b8' }}
            onClick={onToggleSubtitles}
            title="Activer / désactiver les sous-titres"
          >
            <Subtitles size={15} />
          </button>
          <select
            className="select-input"
            style={{ border: 'none', background: 'transparent', padding: '2px 4px', fontSize: 12 }}
            value={subtitleMode}
            onChange={(e) => {
              const m = e.target.value as 'none' | 'below' | 'side' | 'overlay';
              onChangeSubtitleMode(m);
              if (m !== 'none') setShowTranscriptDrawer(true);
            }}
          >
            <option value="none" style={{ background: '#121521' }}>Sans texte</option>
            <option value="below" style={{ background: '#121521' }}>Sous le lecteur</option>
            <option value="side" style={{ background: '#121521' }}>À côté</option>
            <option value="overlay" style={{ background: '#121521' }}>Sous-titres</option>
          </select>
        </div>
      </div>

      {/* Zone centrale ouverte sur le background fluide */}
      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns:
            subtitlesEnabled && subtitleMode === 'side' && (segments.length > 0 || showTranscriptDrawer)
              ? '1fr 1fr'
              : '1fr',
          alignItems: 'center',
          gap: 24,
          maxWidth: 1120,
          width: '100%',
          margin: '0 auto',
          minHeight: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 18,
          }}
        >
          {/* Médaillon central lumineux quand aucune boîte de transcription n'occupe le centre */}
          {(!subtitlesEnabled ||
            subtitleMode === 'none' ||
            (subtitleMode === 'below' && segments.length === 0 && !showTranscriptDrawer && !transcribing)) && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
              <div className={`fullscreen-medallion ${isPlaying ? 'playing' : ''}`}>
                {artwork ? (
                  <img
                    src={artwork}
                    alt={getDisplayTitle(track)}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  renderCategoryIcon(track.category, 64, '#e0f2fe')
                )}
              </div>
              <div style={{ textAlign: 'center', maxWidth: 520 }}>
                <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em', textShadow: '0 4px 24px rgba(0,0,0,0.45)' }}>
                  {getDisplayTitle(track)}
                </div>
                <div style={{ fontSize: 13.5, color: 'rgba(244,247,255,0.75)', marginTop: 4 }}>
                  {track.tagArtist ? `${track.tagArtist} · ` : ''}
                  {CATEGORY_LABELS[track.category]}
                </div>
              </div>
            </div>
          )}

          {/* Sous-titre flottant pur sur le fond fluide */}
          {subtitlesEnabled && subtitleMode === 'overlay' && segments.length > 0 && (
            <div className="subtitle-overlay-box" style={{ maxWidth: 680 }}>
              {activeSegment ? activeSegment.text : '…'}
            </div>
          )}

          {subtitlesEnabled &&
            subtitleMode === 'below' &&
            (segments.length > 0 || showTranscriptDrawer || transcribing) && (
              <div style={{ width: '100%', maxWidth: 740 }}>{renderTranscriptBox()}</div>
            )}

          {playbackError && (
            <div style={{ color: '#fca5a5', fontSize: 13 }}>{playbackError}</div>
          )}
        </div>

        {subtitlesEnabled &&
          subtitleMode === 'side' &&
          (segments.length > 0 || showTranscriptDrawer || transcribing) &&
          renderTranscriptBox()}
      </div>

      {/* Carte flottante verre dépoli en bas au centre (exactement comme la vidéo de référence) */}
      <div className="floating-player-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: '50%',
                overflow: 'hidden',
                background: 'linear-gradient(135deg, rgba(16,102,198,0.65), rgba(34,211,238,0.35))',
                border: '1px solid rgba(255,255,255,0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {artwork ? (
                <img src={artwork} alt={getDisplayTitle(track)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                renderCategoryIcon(track.category, 20, '#fff')
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {getDisplayTitle(track)}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {track.tagArtist ? `${track.tagArtist} · ` : ''}
                {CATEGORY_LABELS[track.category]} · {SUBCATEGORY_LABELS[track.subcategory]} · {formatBytes(track.sizeBytes)}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button className="btn btn-icon" style={{ padding: 7 }} onClick={() => onToggleFavorite(track.id)} title="Favori">
              <Heart
                size={15}
                color={track.isFavorite ? '#22d3ee' : '#fff'}
                fill={track.isFavorite ? '#22d3ee' : 'none'}
              />
            </button>
            <button className="btn btn-icon" style={{ padding: 7 }} onClick={() => onToggleListenLater(track.id)} title="À écouter plus tard">
              <Clock size={15} color={track.listenLater ? '#22d3ee' : '#fff'} />
            </button>
          </div>
        </div>

        {/* Commandes de transport */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 12 }}>
          <button className="btn btn-icon btn-ghost" onClick={onToggleShuffle} title="Aléatoire">
            <Shuffle size={16} color={shuffle ? '#22d3ee' : '#b2bdd6'} />
          </button>
          <button className="btn btn-icon btn-ghost" onClick={onPrev} title="Précédent">
            <SkipBack size={19} />
          </button>
          <button className="btn btn-icon btn-ghost" onClick={() => onSkipBy(-10)} title="Reculer 10s">
            <RotateCcw size={16} />
          </button>
          <button
            onClick={onTogglePlay}
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              border: 'none',
              background: '#ffffff',
              color: '#05070e',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 22px rgba(255,255,255,0.3)',
            }}
            title="Lecture / Pause (Espace)"
          >
            {isPlaying ? <Pause size={20} fill="#05070e" /> : <Play size={20} fill="#05070e" style={{ marginLeft: 2 }} />}
          </button>
          <button className="btn btn-icon btn-ghost" onClick={() => onSkipBy(10)} title="Avancer 10s">
            <RotateCw size={16} />
          </button>
          <button className="btn btn-icon btn-ghost" onClick={onNext} title="Suivant">
            <SkipForward size={19} />
          </button>
          <button className="btn btn-icon btn-ghost" onClick={onCycleRepeat} title={`Répétition : ${repeatMode}`}>
            {repeatMode === 'one' ? (
              <Repeat1 size={16} color="#22d3ee" />
            ) : (
              <Repeat size={16} color={repeatMode === 'all' ? '#22d3ee' : '#b2bdd6'} />
            )}
          </button>
        </div>

        {/* Barre de progression et compteurs */}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 5 }}>
          <span>{formatDuration(currentTime)}</span>
          <span>-{formatDuration(remaining)}</span>
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(1, total)}
          step={0.1}
          value={Math.min(currentTime, total || currentTime)}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="progress-range"
          style={{
            width: '100%',
            height: 5,
            background: `linear-gradient(to right, #ffffff ${
              total > 0 ? (currentTime / total) * 100 : 0
            }%, rgba(255,255,255,0.22) 0%)`,
          }}
        />
      </div>
    </div>
  );
};
