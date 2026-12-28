import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Download, Edit2, Mic, Search } from 'lucide-react';
import type { AudioTrack, TranscriptSegment } from '../types/audio';
import { CATEGORY_LABELS } from '../types/audio';
import { formatDuration, getDisplayTitle, getLanguageLabel } from '../utils/format';

interface LyricsTheaterViewProps {
  track: AudioTrack;
  currentTime: number;
  segments: TranscriptSegment[];
  transcribing: boolean;
  progressMsg: string | null;
  onClose: () => void;
  onSeek: (sec: number) => void;
  onTranscribe: (trackId: string, language: string, force?: boolean) => Promise<void>;
  onUpdateSegmentText: (segmentId: string, text: string) => Promise<void>;
  onExport: (trackId: string, format: 'txt' | 'srt' | 'vtt') => Promise<void>;
}

export const LyricsTheaterView: React.FC<LyricsTheaterViewProps> = ({
  track,
  currentTime,
  segments,
  transcribing,
  progressMsg,
  onClose,
  onSeek,
  onTranscribe,
  onUpdateSegmentText,
  onExport,
}) => {
  const [selectedLang, setSelectedLang] = useState('auto');
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const activeLineRef = useRef<HTMLDivElement | null>(null);

  const activeIdx = segments.findIndex(
    (s) => currentTime >= s.startSec && currentTime <= s.endSec
  );

  useEffect(() => {
    activeLineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeIdx]);

  const visibleSegments = query.trim()
    ? segments.filter((s) => s.text.toLowerCase().includes(query.toLowerCase()))
    : segments;

  return (
    <div className="lyrics-theater">
      {/* Barre supérieure compacte dans la zone centrale */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          paddingBottom: 14,
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="btn" onClick={onClose}>
            <ArrowLeft size={14} /> Retour
          </button>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{getDisplayTitle(track)}</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {track.tagArtist ? `${track.tagArtist} · ` : ''}
              {CATEGORY_LABELS[track.category]}
              {track.transcriptLanguage ? ` · ${getLanguageLabel(track.transcriptLanguage)}` : ''}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
          {segments.length > 0 && (
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={13} color="#a4b0cc" style={{ position: 'absolute', left: 10 }} />
              <input
                className="select-input"
                style={{ paddingLeft: 28, width: 190, borderRadius: 999 }}
                placeholder="Chercher un passage..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          )}

          <select
            className="select-input"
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
            disabled={transcribing}
            onClick={() => onTranscribe(track.id, selectedLang, false)}
          >
            <Mic size={14} />
            {transcribing ? 'Transcription...' : segments.length > 0 ? 'Retranscrire' : 'Transcrire'}
          </button>

          {track.transcriptStatus === 'no_speech' && (
            <button
              className="btn"
              disabled={transcribing}
              onClick={() => onTranscribe(track.id, selectedLang, true)}
            >
              Forcer
            </button>
          )}

          {segments.length > 0 && (
            <>
              <button className="btn" onClick={() => onExport(track.id, 'txt')}>
                <Download size={13} /> TXT
              </button>
              <button className="btn" onClick={() => onExport(track.id, 'srt')}>
                <Download size={13} /> SRT
              </button>
              <button className="btn" onClick={() => onExport(track.id, 'vtt')}>
                <Download size={13} /> VTT
              </button>
            </>
          )}
        </div>
      </div>

      {progressMsg && (
        <div style={{ fontSize: 12.5, color: '#22d3ee', paddingTop: 10 }}>{progressMsg}</div>
      )}

      {/* Lignes grand format façon lecteur paroles/transcription synchronisée */}
      <div className="lyrics-scroll">
        {segments.length === 0 ? (
          <div style={{ margin: 'auto', textAlign: 'center', maxWidth: 460 }}>
            <Mic size={36} color="#a4b0cc" style={{ marginBottom: 10 }} />
            <div style={{ fontSize: 17, fontWeight: 600 }}>
              {track.transcriptError
                ? track.transcriptError
                : 'Aucune transcription pour ce fichier'}
            </div>
            <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 8 }}>
              Cliquez sur « Transcrire » ci-dessus pour générer localement les phrases horodatées et
              synchronisées avec la lecture.
            </div>
          </div>
        ) : (
          visibleSegments.map((seg, i) => {
            const realIndex = segments.findIndex((x) => x.id === seg.id);
            const isActive = realIndex === activeIdx;
            const isPast = activeIdx >= 0 && realIndex < activeIdx;
            const isEditing = editingId === seg.id;

            return (
              <div
                key={seg.id}
                ref={isActive ? activeLineRef : null}
                className={`lyrics-line ${isActive ? 'active' : isPast ? 'past' : ''}`}
                onClick={() => !isEditing && onSeek(seg.startSec)}
                style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 500,
                    color: isActive ? '#22d3ee' : 'rgba(255,255,255,0.35)',
                    fontVariantNumeric: 'tabular-nums',
                    minWidth: 44,
                  }}
                >
                  {formatDuration(seg.startSec)}
                </span>

                {isEditing ? (
                  <div
                    style={{ display: 'flex', gap: 8, flex: 1 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      className="select-input"
                      style={{ flex: 1, fontSize: 16 }}
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      onKeyDown={async (e) => {
                        if (e.key === 'Enter') {
                          await onUpdateSegmentText(seg.id, editingText);
                          setEditingId(null);
                        }
                      }}
                    />
                    <button
                      className="btn btn-primary"
                      onClick={async () => {
                        await onUpdateSegmentText(seg.id, editingText);
                        setEditingId(null);
                      }}
                    >
                      OK
                    </button>
                  </div>
                ) : (
                  <span style={{ flex: 1 }}>{seg.text}</span>
                )}

                {!isEditing && (
                  <button
                    className="btn btn-icon btn-ghost"
                    style={{ opacity: 0.45 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingId(seg.id);
                      setEditingText(seg.text);
                    }}
                    title="Corriger cette phrase"
                  >
                    <Edit2 size={14} />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
