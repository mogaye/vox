import React, { useState } from 'react';
import {
  Check,
  Clock,
  FolderOpen,
  Heart,
  Info,
  ListMusic,
  Mic,
  Music,
  Play,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AudioCategory,
  AudioSubcategory,
  AudioTrack,
  TranscriptSegment,
} from '../types/audio';
import { CATEGORY_LABELS, SUBCATEGORY_LABELS } from '../types/audio';
import {
  formatBytes,
  formatDateRelative,
  formatDuration,
  getArtworkUrl,
  getDisplayTitle,
  getLanguageLabel,
} from '../utils/format';
import { renderCategoryIcon } from './CategoryArtwork';

interface RightPanelProps {
  selectedTrack: AudioTrack | null;
  queue: AudioTrack[];
  currentTrackId: string | null;
  transcriptSegments: TranscriptSegment[];
  onClose: () => void;
  onPlayTrack: (track: AudioTrack, startAtSec?: number) => void;
  onRemoveFromQueue: (trackId: string) => void;
  onClearQueue: () => void;
  onReclassify: (trackId: string, cat: AudioCategory, sub: AudioSubcategory) => Promise<void>;
  onTranscribe: (trackId: string) => Promise<void>;
  onRevealInFolder: (trackId: string) => void;
  onToggleListenLater: (trackId: string) => void;
  onToggleFavorite: (trackId: string) => void;
}

const SUBCATS_BY_CAT: Record<AudioCategory, AudioSubcategory[]> = {
  music: ['vocal', 'instrumental', 'classical', 'religious', 'traditional', 'electronic', 'other_music'],
  voice: ['voice_note', 'conversation', 'voice_message', 'dictation', 'testimony', 'personal_recording'],
  podcast: ['podcast', 'radio', 'interview', 'debate', 'discussion', 'chronicle'],
  learning: ['course', 'conference', 'lesson', 'training', 'tutorial', 'pedagogical'],
  books: ['audiobook', 'reading', 'recitation', 'poetry', 'read_aloud'],
  sfx: ['sound_effect', 'ambience', 'foley', 'notification', 'unidentified_sound'],
  unclassified: ['to_identify'],
};

export const RightPanel: React.FC<RightPanelProps> = ({
  selectedTrack,
  queue,
  currentTrackId,
  transcriptSegments,
  onClose,
  onPlayTrack,
  onRemoveFromQueue,
  onClearQueue,
  onReclassify,
  onTranscribe,
  onRevealInFolder,
  onToggleListenLater,
  onToggleFavorite,
}) => {
  const [tab, setTab] = useState<'details' | 'queue' | 'transcript'>('details');
  const [editCat, setEditCat] = useState<AudioCategory>(selectedTrack?.category ?? 'unclassified');
  const [editSub, setEditSub] = useState<AudioSubcategory>(selectedTrack?.subcategory ?? 'to_identify');
  const [savedNotice, setSavedNotice] = useState(false);

  React.useEffect(() => {
    if (selectedTrack) {
      setEditCat(selectedTrack.category);
      setEditSub(selectedTrack.subcategory);
    }
  }, [selectedTrack?.id, selectedTrack?.category, selectedTrack?.subcategory]);

  const handleSaveClass = async () => {
    if (!selectedTrack) return;
    await onReclassify(selectedTrack.id, editCat, editSub);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const artwork = selectedTrack ? getArtworkUrl(selectedTrack.artworkPath) : null;

  return (
    <aside className="right-panel">
      {/* En-tête épuré façon Now Playing Card */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 14px 8px',
        }}
      >
        <span style={{ fontWeight: 700, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selectedTrack ? getDisplayTitle(selectedTrack) : 'À l’écoute'}
        </span>
        <button className="btn btn-icon btn-ghost" onClick={onClose} title="Fermer le panneau">
          <X size={16} />
        </button>
      </div>

      {/* Onglets */}
      <div style={{ display: 'flex', gap: 5, padding: '0 14px 10px', borderBottom: '1px solid var(--border-subtle)' }}>
        <button
          className="btn"
          style={{
            padding: '4px 10px',
            fontSize: 11.5,
            background: tab === 'details' ? 'rgba(139,92,246,0.25)' : 'transparent',
          }}
          onClick={() => setTab('details')}
        >
          <Info size={12} /> À propos
        </button>
        <button
          className="btn"
          style={{
            padding: '4px 10px',
            fontSize: 11.5,
            background: tab === 'queue' ? 'rgba(139,92,246,0.25)' : 'transparent',
          }}
          onClick={() => setTab('queue')}
        >
          <ListMusic size={12} /> File ({queue.length})
        </button>
        <button
          className="btn"
          style={{
            padding: '4px 10px',
            fontSize: 11.5,
            background: tab === 'transcript' ? 'rgba(139,92,246,0.25)' : 'transparent',
          }}
          onClick={() => setTab('transcript')}
        >
          <Mic size={12} /> Texte
        </button>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 14 }}>
        {tab === 'details' && !selectedTrack && (
          <div style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', marginTop: 40 }}>
            Sélectionnez un fichier audio pour afficher sa carte détaillée, son analyse sonore et
            ses options de classement.
          </div>
        )}

        {tab === 'details' && selectedTrack && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Grande carte visuelle de la piste (comme la capture) */}
            <div
              style={{
                borderRadius: 14,
                overflow: 'hidden',
                background: 'linear-gradient(145deg, rgba(139,92,246,0.24), rgba(20,24,38,0.95))',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div
                style={{
                  height: 180,
                  background: 'linear-gradient(135deg, rgba(139,92,246,0.34), rgba(59,130,246,0.22), rgba(34,211,238,0.18))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                }}
              >
                {artwork ? (
                  <img
                    src={artwork}
                    alt={getDisplayTitle(selectedTrack)}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  renderCategoryIcon(selectedTrack.category, 54, '#dbeafe')
                )}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(to top, rgba(16,18,27,0.88) 0%, transparent 55%)',
                  }}
                />
                <div style={{ position: 'absolute', bottom: 12, left: 14, right: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {getDisplayTitle(selectedTrack)}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {selectedTrack.tagArtist ?? CATEGORY_LABELS[selectedTrack.category]}
                    </div>
                  </div>
                  <button
                    className="btn btn-icon"
                    style={{ background: 'rgba(7,8,13,0.7)', flexShrink: 0 }}
                    onClick={() => onToggleFavorite(selectedTrack.id)}
                  >
                    <Heart
                      size={15}
                      color={selectedTrack.isFavorite ? '#22d3ee' : '#fff'}
                      fill={selectedTrack.isFavorite ? '#22d3ee' : 'none'}
                    />
                  </button>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              <button
                className="btn btn-primary"
                style={{ flex: 1, padding: '7px 10px', fontSize: 12.5 }}
                onClick={() => onPlayTrack(selectedTrack)}
              >
                <Play size={14} /> Lire
              </button>
              <button
                className="btn"
                style={{ padding: '7px 10px' }}
                onClick={() => onToggleListenLater(selectedTrack.id)}
                title="À écouter plus tard"
              >
                <Clock size={14} color={selectedTrack.listenLater ? '#22d3ee' : undefined} />
              </button>
              <button
                className="btn"
                style={{ padding: '7px 10px' }}
                onClick={() => onRevealInFolder(selectedTrack.id)}
                title="Ouvrir le dossier d’origine"
              >
                <FolderOpen size={14} />
              </button>
            </div>

            {/* Carte À propos & Classification */}
            <div className="glass-card" style={{ padding: 13 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                  <Sparkles size={14} color="#22d3ee" />
                  À propos & Classification
                </span>
                <span style={{ fontSize: 11.5, color: '#22d3ee', fontWeight: 600 }}>
                  {Math.round(selectedTrack.classificationConfidence * 100)} %
                </span>
              </div>
              {selectedTrack.classificationReason && (
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 9 }}>
                  {selectedTrack.classificationReason}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <select
                  className="select-input"
                  value={editCat}
                  onChange={(e) => {
                    const nextCat = e.target.value as AudioCategory;
                    setEditCat(nextCat);
                    setEditSub(SUBCATS_BY_CAT[nextCat][0]);
                  }}
                >
                  {(Object.keys(CATEGORY_LABELS) as AudioCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
                <select
                  className="select-input"
                  value={editSub}
                  onChange={(e) => setEditSub(e.target.value as AudioSubcategory)}
                >
                  {SUBCATS_BY_CAT[editCat].map((sub) => (
                    <option key={sub} value={sub}>
                      {SUBCATEGORY_LABELS[sub]}
                    </option>
                  ))}
                </select>
                <button className="btn" style={{ fontSize: 12, padding: '6px 10px' }} onClick={handleSaveClass}>
                  {savedNotice ? (
                    <>
                      <Check size={14} color="#34d399" /> Classement enregistré
                    </>
                  ) : (
                    'Appliquer le classement'
                  )}
                </button>
              </div>
            </div>

            {/* Métadonnées réelles (jamais inventées) */}
            <div className="glass-card" style={{ padding: 13, fontSize: 12 }}>
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Informations sur le fichier</div>
              <div style={{ display: 'grid', gridTemplateColumns: '94px 1fr', gap: '5px 8px', color: 'var(--text-secondary)' }}>
                <span style={{ color: 'var(--text-muted)' }}>Titre tag :</span>
                <span>{selectedTrack.tagTitle ?? 'Absent'}</span>
                <span style={{ color: 'var(--text-muted)' }}>Artiste :</span>
                <span>{selectedTrack.tagArtist ?? 'Absent'}</span>
                <span style={{ color: 'var(--text-muted)' }}>Album :</span>
                <span>{selectedTrack.tagAlbum ?? 'Absent'}</span>
                <span style={{ color: 'var(--text-muted)' }}>Genre :</span>
                <span>{selectedTrack.tagGenre ?? 'Absent'}</span>
                <span style={{ color: 'var(--text-muted)' }}>Langue :</span>
                <span>
                  {getLanguageLabel(selectedTrack.transcriptLanguage ?? selectedTrack.detectedLanguage) ??
                    'Non identifiée'}
                </span>
                <span style={{ color: 'var(--text-muted)' }}>Durée :</span>
                <span>{formatDuration(selectedTrack.durationSec)}</span>
                <span style={{ color: 'var(--text-muted)' }}>Format :</span>
                <span>
                  {selectedTrack.format}
                  {selectedTrack.codec ? ` (${selectedTrack.codec})` : ''}
                </span>
                <span style={{ color: 'var(--text-muted)' }}>Audio :</span>
                <span>
                  {selectedTrack.sampleRate ? `${Math.round(selectedTrack.sampleRate / 1000)} kHz` : '—'} ·{' '}
                  {selectedTrack.channels === 1 ? 'Mono' : selectedTrack.channels === 2 ? 'Stéréo' : '—'}
                </span>
                <span style={{ color: 'var(--text-muted)' }}>Taille :</span>
                <span>{formatBytes(selectedTrack.sizeBytes)}</span>
                <span style={{ color: 'var(--text-muted)' }}>Modifié :</span>
                <span>{formatDateRelative(selectedTrack.modifiedAtFs)}</span>
                <span style={{ color: 'var(--text-muted)' }}>Dossier :</span>
                <span style={{ wordBreak: 'break-all', fontSize: 11 }}>{selectedTrack.folderPath}</span>
              </div>
            </div>
          </div>
        )}

        {tab === 'queue' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>File d’attente</span>
              {queue.length > 0 && (
                <button className="btn" style={{ padding: '4px 9px', fontSize: 11.5 }} onClick={onClearQueue}>
                  Vider
                </button>
              )}
            </div>
            {queue.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 12.5, marginTop: 20 }}>
                La file d’attente est vide.
              </div>
            ) : (
              queue.map((t) => (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 10,
                    background:
                      t.id === currentTrackId ? 'rgba(139, 92, 246, 0.2)' : 'rgba(255,255,255,0.03)',
                    cursor: 'pointer',
                  }}
                  onClick={() => onPlayTrack(t)}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 12.5,
                        fontWeight: 500,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {getDisplayTitle(t)}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {formatDuration(t.durationSec)}
                    </div>
                  </div>
                  <button
                    className="btn btn-icon btn-ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveFromQueue(t.id);
                    }}
                  >
                    <Trash2 size={13} color="#94a3b8" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'transcript' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {!selectedTrack ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>
                Sélectionnez un fichier pour consulter ou lancer sa transcription.
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 600, fontSize: 13 }}>{getDisplayTitle(selectedTrack)}</span>
                  <button
                    className="btn btn-primary"
                    style={{ padding: '5px 10px', fontSize: 11.5 }}
                    onClick={() => onTranscribe(selectedTrack.id)}
                  >
                    <Mic size={13} />
                    {selectedTrack.transcriptStatus === 'done' ? 'Retranscrire' : 'Transcrire'}
                  </button>
                </div>
                {transcriptSegments.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    {selectedTrack.transcriptError ?? 'Aucune transcription enregistrée pour ce fichier.'}
                  </div>
                ) : (
                  transcriptSegments.map((seg) => (
                    <div
                      key={seg.id}
                      onClick={() => onPlayTrack(selectedTrack, seg.startSec)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 9,
                        background: 'rgba(255,255,255,0.035)',
                        cursor: 'pointer',
                        fontSize: 12.5,
                      }}
                    >
                      <span style={{ color: '#22d3ee', fontSize: 11, marginRight: 6 }}>
                        [{formatDuration(seg.startSec)}]
                      </span>
                      {seg.text}
                    </div>
                  ))
                )}
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
