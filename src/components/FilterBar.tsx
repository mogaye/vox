import React from 'react';
import { FilterX, BookmarkPlus } from 'lucide-react';
import type {
  AudioCategory,
  AudioTrack,
  DurationBucket,
  FilterState,
  PlayState,
} from '../types/audio';
import { CATEGORY_LABELS, DEFAULT_FILTERS } from '../types/audio';
import { getLanguageLabel } from '../utils/format';

interface FilterBarProps {
  filters: FilterState;
  allTracks: AudioTrack[];
  onChange: (next: FilterState) => void;
  onCreateFilteredPlaylist: () => void;
}

const DURATION_OPTIONS: { key: DurationBucket; label: string }[] = [
  { key: 'lt_1m', label: '< 1 min' },
  { key: '1m_5m', label: '1 à 5 min' },
  { key: '5m_15m', label: '5 à 15 min' },
  { key: '15m_30m', label: '15 à 30 min' },
  { key: '30m_60m', label: '30 à 60 min' },
  { key: 'gt_60m', label: '> 1 heure' },
];

const PLAY_STATE_OPTIONS: { key: PlayState; label: string }[] = [
  { key: 'unplayed', label: 'Jamais écouté' },
  { key: 'in_progress', label: 'En cours d’écoute' },
  { key: 'played', label: 'Déjà écouté' },
];

function toggleInArray<T>(arr: T[], val: T): T[] {
  return arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];
}

export const FilterBar: React.FC<FilterBarProps> = ({
  filters,
  allTracks,
  onChange,
  onCreateFilteredPlaylist,
}) => {
  const uniqueFormats = Array.from(new Set(allTracks.map((t) => t.format))).sort();
  const uniqueLanguages = Array.from(
    new Set(
      allTracks
        .map((t) => t.transcriptLanguage ?? t.detectedLanguage)
        .filter((x): x is string => Boolean(x))
    )
  ).sort();
  const uniqueFolders = Array.from(new Set(allTracks.map((t) => t.folderPath))).sort();
  const uniqueArtists = Array.from(
    new Set(allTracks.map((t) => t.tagArtist).filter((x): x is string => Boolean(x)))
  ).sort();

  const hasActiveFilters = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);

  return (
    <div
      className="glass-card"
      style={{
        padding: 18,
        marginBottom: 18,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <span style={{ fontWeight: 600, fontSize: 13.5 }}>Filtres avancés combinables</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="btn"
            style={{ padding: '5px 11px', fontSize: 12 }}
            onClick={onCreateFilteredPlaylist}
          >
            <BookmarkPlus size={14} color="#22d3ee" />
            Créer une playlist à partir des filtres
          </button>
          <button
            className="btn"
            style={{ padding: '5px 11px', fontSize: 12 }}
            disabled={!hasActiveFilters}
            onClick={() => onChange({ ...DEFAULT_FILTERS, searchQuery: filters.searchQuery })}
          >
            <FilterX size={14} color="#f472b6" />
            Effacer les filtres
          </button>
        </div>
      </div>

      {/* Type / Catégorie */}
      <div>
        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 6 }}>Type de contenu</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {(Object.keys(CATEGORY_LABELS) as AudioCategory[]).map((cat) => {
            const active = filters.categories.includes(cat);
            return (
              <button
                key={cat}
                className="btn"
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                  background: active ? 'rgba(139, 92, 246, 0.25)' : undefined,
                  borderColor: active ? 'rgba(139, 92, 246, 0.55)' : undefined,
                }}
                onClick={() => onChange({ ...filters, categories: toggleInArray(filters.categories, cat) })}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Durée & État */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
        <div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 6 }}>Durée</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {DURATION_OPTIONS.map((d) => {
              const active = filters.durationBuckets.includes(d.key);
              return (
                <button
                  key={d.key}
                  className="btn"
                  style={{
                    padding: '4px 10px',
                    fontSize: 12,
                    background: active ? 'rgba(59, 130, 246, 0.25)' : undefined,
                    borderColor: active ? 'rgba(59, 130, 246, 0.55)' : undefined,
                  }}
                  onClick={() =>
                    onChange({ ...filters, durationBuckets: toggleInArray(filters.durationBuckets, d.key) })
                  }
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 6 }}>État & Favoris</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {PLAY_STATE_OPTIONS.map((st) => {
              const active = filters.playStates.includes(st.key);
              return (
                <button
                  key={st.key}
                  className="btn"
                  style={{
                    padding: '4px 10px',
                    fontSize: 12,
                    background: active ? 'rgba(34, 211, 238, 0.2)' : undefined,
                    borderColor: active ? 'rgba(34, 211, 238, 0.5)' : undefined,
                  }}
                  onClick={() => onChange({ ...filters, playStates: toggleInArray(filters.playStates, st.key) })}
                >
                  {st.label}
                </button>
              );
            })}
            <button
              className="btn"
              style={{
                padding: '4px 10px',
                fontSize: 12,
                background: filters.onlyFavorites ? 'rgba(244, 114, 182, 0.24)' : undefined,
                borderColor: filters.onlyFavorites ? 'rgba(244, 114, 182, 0.5)' : undefined,
              }}
              onClick={() => onChange({ ...filters, onlyFavorites: !filters.onlyFavorites })}
            >
              Favoris uniquement
            </button>
          </div>
        </div>
      </div>

      {/* Formats */}
      {uniqueFormats.length > 0 && (
        <div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 6 }}>Format audio</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {uniqueFormats.map((fmt) => {
              const active = filters.formats.includes(fmt);
              return (
                <button
                  key={fmt}
                  className="btn"
                  style={{
                    padding: '4px 10px',
                    fontSize: 12,
                    background: active ? 'rgba(139, 92, 246, 0.25)' : undefined,
                    borderColor: active ? 'rgba(139, 92, 246, 0.55)' : undefined,
                  }}
                  onClick={() => onChange({ ...filters, formats: toggleInArray(filters.formats, fmt) })}
                >
                  {fmt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Sélecteurs complémentaires */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
          gap: 10,
        }}
      >
        <div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Date d’ajout / modif.</div>
          <select
            className="select-input"
            style={{ width: '100%' }}
            value={filters.datePreset}
            onChange={(e) => onChange({ ...filters, datePreset: e.target.value as FilterState['datePreset'] })}
          >
            <option value="all">Toutes les dates</option>
            <option value="today">Aujourd’hui</option>
            <option value="week">Cette semaine</option>
            <option value="month">Ce mois-ci</option>
            <option value="year">Cette année</option>
            <option value="custom">Plage personnalisée</option>
          </select>
        </div>

        <div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Transcription</div>
          <select
            className="select-input"
            style={{ width: '100%' }}
            value={filters.transcriptFilter}
            onChange={(e) =>
              onChange({ ...filters, transcriptFilter: e.target.value as FilterState['transcriptFilter'] })
            }
          >
            <option value="all">Toutes</option>
            <option value="with">Avec transcription</option>
            <option value="without">Sans transcription</option>
          </select>
        </div>

        <div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Métadonnées</div>
          <select
            className="select-input"
            style={{ width: '100%' }}
            value={filters.metadataFilter}
            onChange={(e) =>
              onChange({ ...filters, metadataFilter: e.target.value as FilterState['metadataFilter'] })
            }
          >
            <option value="all">Toutes</option>
            <option value="with">Avec métadonnées</option>
            <option value="without">Sans métadonnées</option>
          </select>
        </div>

        <div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Langue détectée</div>
          <select
            className="select-input"
            style={{ width: '100%' }}
            value={filters.languages[0] ?? ''}
            onChange={(e) =>
              onChange({ ...filters, languages: e.target.value ? [e.target.value] : [] })
            }
          >
            <option value="">Toutes les langues</option>
            {uniqueLanguages.map((l) => (
              <option key={l} value={l}>
                {getLanguageLabel(l) ?? l}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Dossier d’origine</div>
          <select
            className="select-input"
            style={{ width: '100%' }}
            value={filters.folderPaths[0] ?? ''}
            onChange={(e) =>
              onChange({ ...filters, folderPaths: e.target.value ? [e.target.value] : [] })
            }
          >
            <option value="">Tous les dossiers</option>
            {uniqueFolders.map((fp) => (
              <option key={fp} value={fp}>
                {fp.split(/[/\\]/).pop() || fp}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Auteur / Artiste</div>
          <select
            className="select-input"
            style={{ width: '100%' }}
            value={filters.artists[0] ?? ''}
            onChange={(e) =>
              onChange({ ...filters, artists: e.target.value ? [e.target.value] : [] })
            }
          >
            <option value="">Tous les auteurs</option>
            {uniqueArtists.map((ar) => (
              <option key={ar} value={ar}>
                {ar}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Dernière lecture</div>
          <select
            className="select-input"
            style={{ width: '100%' }}
            value={filters.lastPlayedPreset}
            onChange={(e) =>
              onChange({ ...filters, lastPlayedPreset: e.target.value as FilterState['lastPlayedPreset'] })
            }
          >
            <option value="all">Peu importe</option>
            <option value="today">Aujourd’hui</option>
            <option value="week">Cette semaine</option>
            <option value="month">Ce mois-ci</option>
            <option value="never">Jamais lu</option>
          </select>
        </div>

        <div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Nom de fichier</div>
          <input
            className="select-input"
            style={{ width: '100%' }}
            placeholder="Filtrer par nom..."
            value={filters.fileNameQuery}
            onChange={(e) => onChange({ ...filters, fileNameQuery: e.target.value })}
          />
        </div>
      </div>

      {/* Plage de dates personnalisée & taille */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        {filters.datePreset === 'custom' && (
          <>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              Du :
              <input
                type="date"
                className="select-input"
                value={filters.dateFrom ? new Date(filters.dateFrom).toISOString().slice(0, 10) : ''}
                onChange={(e) =>
                  onChange({ ...filters, dateFrom: e.target.value ? new Date(e.target.value).getTime() : null })
                }
              />
            </label>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              Au :
              <input
                type="date"
                className="select-input"
                value={filters.dateTo ? new Date(filters.dateTo).toISOString().slice(0, 10) : ''}
                onChange={(e) =>
                  onChange({ ...filters, dateTo: e.target.value ? new Date(e.target.value).getTime() : null })
                }
              />
            </label>
          </>
        )}
        <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
          Taille min (Mo) :
          <input
            type="number"
            min={0}
            className="select-input"
            style={{ width: 80 }}
            value={filters.minSizeMb ?? ''}
            onChange={(e) =>
              onChange({ ...filters, minSizeMb: e.target.value ? Number(e.target.value) : null })
            }
          />
        </label>
        <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
          Taille max (Mo) :
          <input
            type="number"
            min={0}
            className="select-input"
            style={{ width: 80 }}
            value={filters.maxSizeMb ?? ''}
            onChange={(e) =>
              onChange({ ...filters, maxSizeMb: e.target.value ? Number(e.target.value) : null })
            }
          />
        </label>
      </div>
    </div>
  );
};
