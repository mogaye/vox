import React, { useEffect, useState } from 'react';
import { Download, Mic, Play, Search, ShieldCheck } from 'lucide-react';
import type { AudioTrack, TranscriptSegment, TranscriptionModelStatus } from '../types/audio';
import { CATEGORY_LABELS } from '../types/audio';
import { formatDuration, getDisplayTitle, getLanguageLabel } from '../utils/format';
import { getVoxClient } from '../api/client';

interface TranscriptionsPageProps {
  tracks: AudioTrack[];
  transcribingTrackId: string | null;
  progressMsg: string | null;
  onPlayTrackAt: (track: AudioTrack, startSec?: number) => void;
  onTranscribe: (trackId: string, language: string, force?: boolean) => Promise<void>;
  onExport: (trackId: string, format: 'txt' | 'srt' | 'vtt') => Promise<void>;
}

export const TranscriptionsPage: React.FC<TranscriptionsPageProps> = ({
  tracks,
  transcribingTrackId,
  progressMsg,
  onPlayTrackAt,
  onTranscribe,
  onExport,
}) => {
  const [selectedTrack, setSelectedTrack] = useState<AudioTrack | null>(null);
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [textQuery, setTextQuery] = useState('');
  const [lang, setLang] = useState('auto');
  const [modelStatus, setModelStatus] = useState<TranscriptionModelStatus | null>(null);

  useEffect(() => {
    getVoxClient().getTranscriptionModelStatus().then(setModelStatus);
  }, []);

  useEffect(() => {
    if (!selectedTrack) {
      setSegments([]);
      return;
    }
    getVoxClient().getTranscriptSegments(selectedTrack.id).then(setSegments);
  }, [selectedTrack?.id, tracks]);

  const transcribedTracks = tracks.filter((t) => t.transcriptStatus === 'done');
  const spokenCandidates = tracks.filter(
    (t) =>
      t.transcriptStatus !== 'done' &&
      t.category !== 'sfx' &&
      !(t.category === 'music' && t.subcategory === 'instrumental')
  );

  const searchFilteredTracks = textQuery.trim()
    ? tracks.filter((t) => {
        const q = textQuery.toLowerCase();
        return (
          getDisplayTitle(t).toLowerCase().includes(q) ||
          (t.transcriptPreview ?? '').toLowerCase().includes(q)
        );
      })
    : transcribedTracks;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, display: 'flex', alignItems: 'center', gap: 10 }}>
            <Mic size={21} color="#22d3ee" /> Transcriptions & Recherche vocale
          </h1>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Retrouvez instantanément n’importe quel passage prononcé dans vos audios.
          </div>
        </div>

        <div
          className="glass-card"
          style={{
            padding: '8px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12.5,
          }}
        >
          <ShieldCheck size={15} color="#34d399" />
          <span>
            Moteur local :{' '}
            <strong>{modelStatus?.downloaded ? 'Prêt (100 % hors-ligne)' : modelStatus?.modelId ?? 'Whisper local'}</strong>
          </span>
        </div>
      </div>

      {/* Barre de recherche dans les transcriptions */}
      <div className="search-input-wrap" style={{ maxWidth: '100%' }}>
        <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: 13 }} />
        <input
          className="search-input"
          placeholder="Rechercher un mot ou une phrase prononcée dans toutes vos transcriptions..."
          value={textQuery}
          onChange={(e) => setTextQuery(e.target.value)}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 1.1fr) 1.5fr', gap: 18 }}>
        {/* Liste gauche */}
        <div className="glass-card" style={{ padding: 14, maxHeight: 540, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#22d3ee', marginBottom: 8 }}>
              Transcrits ({searchFilteredTracks.length})
            </div>
            {searchFilteredTracks.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                Aucun fichier transcrit ne correspond pour le moment.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {searchFilteredTracks.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTrack(t)}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      background:
                        selectedTrack?.id === t.id ? 'rgba(139,92,246,0.22)' : 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{getDisplayTitle(t)}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      {CATEGORY_LABELS[t.category]} · {formatDuration(t.durationSec)}
                      {t.transcriptLanguage ? ` · ${getLanguageLabel(t.transcriptLanguage)}` : ''}
                    </div>
                    {t.transcriptPreview && (
                      <div
                        style={{
                          fontSize: 11.5,
                          color: 'var(--text-secondary)',
                          marginTop: 4,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {t.transcriptPreview}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {spokenCandidates.length > 0 && (
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
                À transcrire ({spokenCandidates.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {spokenCandidates.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTrack(t)}
                    style={{
                      padding: '8px 11px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      background:
                        selectedTrack?.id === t.id ? 'rgba(139,92,246,0.22)' : 'rgba(255,255,255,0.025)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {getDisplayTitle(t)}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {CATEGORY_LABELS[t.category]} · {formatDuration(t.durationSec)}
                      </div>
                    </div>
                    <button
                      className="btn"
                      style={{ padding: '4px 9px', fontSize: 11.5 }}
                      disabled={transcribingTrackId === t.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedTrack(t);
                        onTranscribe(t.id, lang, false);
                      }}
                    >
                      {transcribingTrackId === t.id ? '...' : 'Transcrire'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Détail droite */}
        <div className="glass-card" style={{ padding: 18, maxHeight: 540, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!selectedTrack ? (
            <div style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: 60, fontSize: 13.5 }}>
              Sélectionnez un fichier audio à gauche pour afficher, éditer, rechercher ou exporter sa
              transcription.
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{getDisplayTitle(selectedTrack)}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {selectedTrack.fileName}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <select
                    className="select-input"
                    value={lang}
                    onChange={(e) => setLang(e.target.value)}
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
                    disabled={transcribingTrackId === selectedTrack.id}
                    onClick={() => onTranscribe(selectedTrack.id, lang, false)}
                  >
                    <Mic size={14} />
                    {transcribingTrackId === selectedTrack.id
                      ? 'En cours...'
                      : segments.length > 0
                        ? 'Retranscrire'
                        : 'Transcrire'}
                  </button>
                  {segments.length > 0 && (
                    <>
                      <button className="btn" onClick={() => onExport(selectedTrack.id, 'txt')}>
                        <Download size={13} /> TXT
                      </button>
                      <button className="btn" onClick={() => onExport(selectedTrack.id, 'srt')}>
                        <Download size={13} /> SRT
                      </button>
                      <button className="btn" onClick={() => onExport(selectedTrack.id, 'vtt')}>
                        <Download size={13} /> VTT
                      </button>
                    </>
                  )}
                </div>
              </div>

              {transcribingTrackId === selectedTrack.id && progressMsg && (
                <div style={{ fontSize: 12.5, color: '#22d3ee' }}>{progressMsg}</div>
              )}

              {segments.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 18 }}>
                  {selectedTrack.transcriptError ??
                    'Cliquez sur « Transcrire » pour convertir la parole locale en texte horodaté.'}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {segments.map((seg) => (
                    <div
                      key={seg.id}
                      onClick={() => onPlayTrackAt(selectedTrack, seg.startSec)}
                      style={{
                        padding: '9px 12px',
                        borderRadius: 10,
                        background: 'rgba(255,255,255,0.03)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 10,
                      }}
                    >
                      <Play size={13} color="#a78bfa" style={{ marginTop: 4, flexShrink: 0 }} />
                      <span style={{ color: '#22d3ee', fontSize: 12, marginTop: 1 }}>
                        {formatDuration(seg.startSec)}
                      </span>
                      <span style={{ fontSize: 13.5, flex: 1 }}>{seg.text}</span>
                      {seg.language && (
                        <span style={{ fontSize: 10.5, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                          {seg.language}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
