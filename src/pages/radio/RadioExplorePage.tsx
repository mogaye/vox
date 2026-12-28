import React, { useCallback, useEffect, useState } from 'react';
import { Filter, Globe2, ListPlus, Radio, RotateCcw, Search } from 'lucide-react';
import {
  RADIO_CATEGORIES,
  RADIO_CONTINENTS,
  type RadioFacets,
  type RadioPlaylist,
  type RadioSortOption,
  type RadioStation,
} from '../../types/radio';
import { radioClient } from '../../api/radioClient';
import { RadioStationCard } from '../../components/RadioStationCard';

interface RadioExplorePageProps {
  initialFilters?: { query?: string; continent?: string; country?: string; category?: string };
  activeStationId: string | null;
  isRadioPlaying: boolean;
  isBuffering: boolean;
  refreshTick: number;
  isSignedIn: boolean;
  onPlayStation: (station: RadioStation) => void;
  onToggleFavorite: (station: RadioStation) => void;
  onToast: (msg: string) => void;
}

export const RadioExplorePage: React.FC<RadioExplorePageProps> = ({
  initialFilters,
  activeStationId,
  isRadioPlaying,
  isBuffering,
  refreshTick,
  isSignedIn,
  onPlayStation,
  onToggleFavorite,
  onToast,
}) => {
  const [query, setQuery] = useState(initialFilters?.query ?? '');
  const [continent, setContinent] = useState(initialFilters?.continent ?? 'all');
  const [country, setCountry] = useState(initialFilters?.country ?? 'all');
  const [city, setCity] = useState('');
  const [language, setLanguage] = useState('all');
  const [category, setCategory] = useState(initialFilters?.category ?? 'all');
  const [genre, setGenre] = useState('all');
  const [sort, setSort] = useState<RadioSortOption>('popular');

  const [facets, setFacets] = useState<RadioFacets | null>(null);
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [playlists, setPlaylists] = useState<RadioPlaylist[]>([]);
  const [playlistModalStation, setPlaylistModalStation] = useState<RadioStation | null>(null);

  useEffect(() => {
    if (!initialFilters) return;
    if (initialFilters.query !== undefined) setQuery(initialFilters.query);
    if (initialFilters.continent !== undefined) {
      setContinent(initialFilters.continent);
      setCountry(initialFilters.country ?? 'all');
    } else if (initialFilters.country !== undefined) {
      setCountry(initialFilters.country);
    }
    if (initialFilters.category !== undefined) setCategory(initialFilters.category);
  }, [initialFilters]);

  useEffect(() => {
    radioClient.getFacets().then(setFacets).catch(() => {});
    if (isSignedIn) {
      radioClient.listPlaylists().then(setPlaylists).catch(() => {});
    }
  }, [isSignedIn, refreshTick]);

  const loadStations = useCallback(
    async (offset = 0, append = false) => {
      setLoading(true);
      try {
        const res = await radioClient.listStations({
          query,
          continent,
          country,
          city,
          language,
          category,
          genre,
          sort,
          limit: 48,
          offset,
        });
        setStations((prev) => (append ? [...prev, ...res.stations] : res.stations));
        setTotal(res.total);
      } finally {
        setLoading(false);
      }
    },
    [category, city, continent, country, genre, language, query, sort]
  );

  useEffect(() => {
    const t = window.setTimeout(() => {
      loadStations(0, false);
    }, 150);
    return () => window.clearTimeout(t);
  }, [loadStations, refreshTick]);

  const availableCountries =
    continent !== 'all'
      ? facets?.continents.find((c) => c.name === continent)?.countries ?? []
      : facets?.continents.flatMap((c) => c.countries) ?? [];

  const resetFilters = () => {
    setQuery('');
    setContinent('all');
    setCountry('all');
    setCity('');
    setLanguage('all');
    setCategory('all');
    setGenre('all');
    setSort('popular');
  };

  return (
    <div className="resono-radio-page">
      <div className="resono-radio-section-head" style={{ marginBottom: 4 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Globe2 size={21} color="#20D9FF" /> Explorer RESONO Radio
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            {total} station{total > 1 ? 's' : ''} trouvée{total > 1 ? 's' : ''} dans le catalogue local
          </p>
        </div>
        <button type="button" className="btn" onClick={resetFilters}>
          <RotateCcw size={14} /> Réinitialiser
        </button>
      </div>

      {/* Filtres combinables */}
      <div className="glass-card resono-radio-filters">
        <div className="resono-radio-filter-search">
          <Search size={15} />
          <input
            type="search"
            placeholder="Nom, pays, ville, langue, genre…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="resono-radio-filter-grid">
          <select
            className="select-input"
            value={continent}
            onChange={(e) => {
              setContinent(e.target.value);
              setCountry('all');
            }}
          >
            <option value="all">Tous les continents</option>
            {RADIO_CONTINENTS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select className="select-input" value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="all">Tous les pays</option>
            {availableCountries.map((co) => (
              <option key={co.name} value={co.name}>
                {co.name} ({co.count})
              </option>
            ))}
          </select>

          <input
            className="select-input"
            placeholder="Ville…"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />

          <select className="select-input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">Toutes les catégories</option>
            {RADIO_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select className="select-input" value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="all">Toutes les langues</option>
            {(facets?.languages ?? []).map((l) => (
              <option key={l.name} value={l.name}>
                {l.name} ({l.count})
              </option>
            ))}
          </select>

          <select className="select-input" value={genre} onChange={(e) => setGenre(e.target.value)}>
            <option value="all">Tous les genres</option>
            {(facets?.genres ?? []).map((g) => (
              <option key={g.name} value={g.name}>
                {g.name} ({g.count})
              </option>
            ))}
          </select>

          <select
            className="select-input"
            value={sort}
            onChange={(e) => setSort(e.target.value as RadioSortOption)}
          >
            <option value="popular">Tri : Populaires</option>
            <option value="recent">Tri : Plus récentes</option>
            <option value="name_asc">Tri : Nom (A–Z)</option>
            <option value="country_asc">Tri : Pays (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Résultats */}
      {loading && stations.length === 0 ? (
        <div className="glass-card" style={{ padding: 32, textAlign: 'center', color: 'var(--text-secondary)' }}>
          Recherche dans la base RESONO RADIO…
        </div>
      ) : stations.length === 0 ? (
        <div className="glass-card resono-radio-empty">
          <Filter size={30} color="var(--text-muted)" />
          <h3>Aucune radio ne correspond à ces filtres</h3>
          <p>Modifiez vos critères ou importez de nouvelles stations depuis l’administration.</p>
        </div>
      ) : (
        <>
          <div className="resono-radio-grid">
            {stations.map((st) => (
              <RadioStationCard
                key={st.id}
                station={st}
                isActive={activeStationId === st.id}
                isPlaying={isRadioPlaying}
                isBuffering={isBuffering}
                onPlay={onPlayStation}
                onToggleFavorite={onToggleFavorite}
                onAddToPlaylist={
                  isSignedIn && playlists.length > 0 ? (s) => setPlaylistModalStation(s) : undefined
                }
              />
            ))}
          </div>

          {stations.length < total && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => loadStations(stations.length, true)}
                disabled={loading}
              >
                <Radio size={14} /> Charger plus ({total - stations.length} restantes)
              </button>
            </div>
          )}
        </>
      )}

      {playlistModalStation && (
        <div className="modal-backdrop" onClick={() => setPlaylistModalStation(null)}>
          <div className="modal-panel" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <ListPlus size={18} /> Ajouter « {playlistModalStation.name} »
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  className="btn"
                  style={{ justifyContent: 'space-between' }}
                  onClick={async () => {
                    try {
                      await radioClient.addStationToPlaylist(pl.id, playlistModalStation.id);
                      onToast(`Ajoutée à « ${pl.name} ».`);
                      setPlaylistModalStation(null);
                    } catch (err) {
                      onToast(err instanceof Error ? err.message : 'Erreur');
                    }
                  }}
                >
                  <span>{pl.name}</span>
                  <span style={{ fontSize: 11, opacity: 0.7 }}>{pl.itemsCount}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
