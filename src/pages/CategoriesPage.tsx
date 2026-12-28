import React, { useState } from 'react';
import { AlertCircle, Check, Layers, Play } from 'lucide-react';
import type { AudioCategory, AudioSubcategory, AudioTrack } from '../types/audio';
import { CATEGORY_LABELS, SUBCATEGORY_LABELS } from '../types/audio';
import { CATEGORY_COLORS, formatDuration, getDisplayTitle } from '../utils/format';

interface CategoriesPageProps {
  tracks: AudioTrack[];
  initialCategory?: AudioCategory | null;
  onPlayTrack: (track: AudioTrack, queue?: AudioTrack[]) => void;
  onReclassify: (trackId: string, category: AudioCategory, subcategory: AudioSubcategory) => Promise<void>;
  onSelectTrack: (track: AudioTrack) => void;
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

export const CategoriesPage: React.FC<CategoriesPageProps> = ({
  tracks,
  initialCategory,
  onPlayTrack,
  onReclassify,
  onSelectTrack,
}) => {
  const [selectedCat, setSelectedCat] = useState<AudioCategory>(initialCategory ?? 'music');
  const [savedId, setSavedId] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialCategory) setSelectedCat(initialCategory);
  }, [initialCategory]);

  const activeTracks = tracks.filter((t) => t.category === selectedCat);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 10 }}>
          <Layers size={21} color="#8b5cf6" /> Catégories & Classification automatique
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
          La classification combine métadonnées réelles, durée, contexte et signature acoustique.
          Vous pouvez corriger manuellement n’importe quel fichier à tout moment.
        </p>
      </div>

      {/* Cartes des 7 catégories */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 10 }}>
        {(Object.keys(CATEGORY_LABELS) as AudioCategory[]).map((cat) => {
          const count = tracks.filter((t) => t.category === cat).length;
          const col = CATEGORY_COLORS[cat];
          const active = selectedCat === cat;
          return (
            <button
              key={cat}
              className="glass-card"
              onClick={() => setSelectedCat(cat)}
              style={{
                padding: '14px 16px',
                textAlign: 'left',
                borderColor: active ? col.text : col.border,
                background: active ? col.bg : undefined,
              }}
            >
              <div style={{ fontWeight: 600, fontSize: 13.5, color: col.text }}>{CATEGORY_LABELS[cat]}</div>
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6 }}>{count}</div>
            </button>
          );
        })}
      </div>

      {/* Liste des fichiers de la catégorie */}
      <div className="glass-card" style={{ padding: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 15 }}>
            {selectedCat === 'unclassified' && <AlertCircle size={17} color="#fbbf24" />}
            {CATEGORY_LABELS[selectedCat]} ({activeTracks.length})
          </div>
          {activeTracks.length > 0 && (
            <button className="btn btn-primary" onClick={() => onPlayTrack(activeTracks[0], activeTracks)}>
              <Play size={14} /> Tout lire
            </button>
          )}
        </div>

        {activeTracks.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: 13, padding: '24px 0', textAlign: 'center' }}>
            Aucun fichier classé dans « {CATEGORY_LABELS[selectedCat]} ».
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {activeTracks.map((t) => (
              <div
                key={t.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 11,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-subtle)',
                }}
                onClick={() => onSelectTrack(t)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 220, flex: 1 }}>
                  <button
                    className="btn btn-icon btn-primary"
                    style={{ width: 32, height: 32, borderRadius: '50%' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayTrack(t, activeTracks);
                    }}
                  >
                    <Play size={13} style={{ marginLeft: 1 }} />
                  </button>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{getDisplayTitle(t)}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {SUBCATEGORY_LABELS[t.subcategory]} · {formatDuration(t.durationSec)} · Confiance{' '}
                      {Math.round(t.classificationConfidence * 100)}%
                      {t.classificationReason ? ` — ${t.classificationReason}` : ''}
                    </div>
                  </div>
                </div>

                {/* Correction manuelle directe */}
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <select
                    className="select-input"
                    style={{ fontSize: 12 }}
                    value={t.category}
                    onChange={async (e) => {
                      const nextCat = e.target.value as AudioCategory;
                      await onReclassify(t.id, nextCat, SUBCATS_BY_CAT[nextCat][0]);
                      setSavedId(t.id);
                      setTimeout(() => setSavedId(null), 1500);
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
                    style={{ fontSize: 12 }}
                    value={t.subcategory}
                    onChange={async (e) => {
                      await onReclassify(t.id, t.category, e.target.value as AudioSubcategory);
                      setSavedId(t.id);
                      setTimeout(() => setSavedId(null), 1500);
                    }}
                  >
                    {SUBCATS_BY_CAT[t.category].map((sub) => (
                      <option key={sub} value={sub}>
                        {SUBCATEGORY_LABELS[sub]}
                      </option>
                    ))}
                  </select>
                  {savedId === t.id && <Check size={15} color="#34d399" />}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
