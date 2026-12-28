import React, { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  Crown,
  Flame,
  Globe2,
  Heart,
  ListMusic,
  PlusCircle,
  Radio,
  Search,
  Shield,
  Sparkles,
} from 'lucide-react';
import {
  RADIO_CATEGORIES,
  type RadioFacets,
  type RadioHighlights,
  type RadioStation,
} from '../../types/radio';
import type { AppPage } from '../../types/audio';
import type { VoxUser } from '../../types/vox';
import { radioClient } from '../../api/radioClient';
import { RadioStationCard } from '../../components/RadioStationCard';

interface RadioHomePageProps {
  currentUser: VoxUser | null;
  activeStationId: string | null;
  isRadioPlaying: boolean;
  isBuffering: boolean;
  refreshTick: number;
  onPlayStation: (station: RadioStation) => void;
  onToggleFavorite: (station: RadioStation) => void;
  onNavigate: (page: AppPage) => void;
  onOpenExplore: (preset: { query?: string; continent?: string; country?: string; category?: string }) => void;
}

const CONTINENT_META: Record<string, { color: string; subtitle: string }> = {
  Afrique: { color: '#f59e0b', subtitle: 'Maghreb, Ouest, Centre, Est & Sud' },
  Europe: { color: '#3b82f6', subtitle: 'Ouest, Nord, Est & Méditerranée' },
  Asie: { color: '#ef4444', subtitle: 'Moyen-Orient, Sud, Est & Pacifique' },
  'Amérique du Nord': { color: '#10b981', subtitle: 'Nord, Caraïbes & Amérique centrale' },
  'Amérique du Sud': { color: '#8b5cf6', subtitle: 'Andes, Cône Sud & Amazonie' },
  Océanie: { color: '#06b6d4', subtitle: 'Australie, Nouvelle-Zélande & Îles' },
};

export const RadioHomePage: React.FC<RadioHomePageProps> = ({
  currentUser,
  activeStationId,
  isRadioPlaying,
  isBuffering,
  refreshTick,
  onPlayStation,
  onToggleFavorite,
  onNavigate,
  onOpenExplore,
}) => {
  const [highlights, setHighlights] = useState<RadioHighlights | null>(null);
  const [facets, setFacets] = useState<RadioFacets | null>(null);
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [h, f] = await Promise.all([radioClient.getHighlights(), radioClient.getFacets()]);
      setHighlights(h);
      setFacets(f);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshTick]);

  const totalActive = highlights?.totalActive ?? 0;

  return (
    <div className="resono-radio-page">
      {/* Hero Banner */}
      <section className="resono-radio-hero">
        <div className="resono-radio-hero-content">
          <div className="resono-radio-kicker">
            <Radio size={14} /> RESONO RADIO · 100% INDÉPENDANT
          </div>
          <h1 className="resono-radio-hero-title">
            Le catalogue mondial des radios, sans aucune API externe.
          </h1>
          <p className="resono-radio-hero-desc">
            {totalActive > 0
              ? `${totalActive} station${totalActive > 1 ? 's' : ''} active${totalActive > 1 ? 's' : ''} gérée${totalActive > 1 ? 's' : ''} directement dans la base RESONO RADIO. Écoute directe sans retransmission.`
              : 'La base de données dédiée RESONO RADIO est prête à accueillir des milliers de stations par ajout manuel, importation CSV/JSON ou propositions validées.'}
          </p>

          <form
            className="resono-radio-hero-search"
            onSubmit={(e) => {
              e.preventDefault();
              onOpenExplore({ query: searchText.trim() });
            }}
          >
            <Search size={16} />
            <input
              type="search"
              placeholder="Rechercher par radio, pays, ville, langue, catégorie ou genre…"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" style={{ padding: '7px 14px', fontSize: 12.5 }}>
              Explorer
            </button>
          </form>

          <div className="resono-radio-quick-actions">
            <button type="button" className="btn" onClick={() => onNavigate('radio_explore')}>
              <Globe2 size={14} /> Catalogue
            </button>
            <button type="button" className="btn" onClick={() => onNavigate('radio_favorites')}>
              <Heart size={14} /> Favoris
            </button>
            <button type="button" className="btn" onClick={() => onNavigate('radio_history')}>
              <Clock size={14} /> Historique
            </button>
            <button type="button" className="btn" onClick={() => onNavigate('radio_playlists')}>
              <ListMusic size={14} /> Listes
            </button>
            <button type="button" className="btn" onClick={() => onNavigate('radio_submit')}>
              <PlusCircle size={14} /> Proposer une radio
            </button>
            <button type="button" className="btn" onClick={() => onNavigate('radio_premium')}>
              <Crown size={14} color="#f59e0b" /> Free & Premium
            </button>
            {currentUser?.role === 'admin' && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate('radio_admin')}
              >
                <Shield size={14} /> Administration
              </button>
            )}
          </div>
        </div>
      </section>

      {/* État vide honnête (aucune station fictive) */}
      {!loading && totalActive === 0 && (
        <section className="glass-card resono-radio-empty">
          <Radio size={38} color="#20D9FF" />
          <h2>Aucune station publiée pour le moment</h2>
          <p>
            RESONO RADIO ne contient aucun flux fictif et n’interroge aucune API externe. Alimentez votre
            catalogue mondial par ajout manuel, importation massive CSV/JSON ou soumission utilisateur.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 8 }}>
            <button type="button" className="btn btn-primary" onClick={() => onNavigate('radio_submit')}>
              <PlusCircle size={15} /> Proposer une station
            </button>
            {currentUser?.role === 'admin' && (
              <button type="button" className="btn" onClick={() => onNavigate('radio_admin')}>
                <Shield size={15} /> Importer CSV / JSON (Admin)
              </button>
            )}
          </div>
        </section>
      )}

      {/* Radios populaires */}
      {highlights && highlights.popular.length > 0 && (
        <section className="resono-radio-section">
          <div className="resono-radio-section-head">
            <h2>
              <Flame size={17} color="#ff4d6d" /> Radios populaires
            </h2>
            <button type="button" className="btn btn-ghost" onClick={() => onOpenExplore({})}>
              Tout voir
            </button>
          </div>
          <div className="resono-radio-grid">
            {highlights.popular.slice(0, 6).map((st) => (
              <RadioStationCard
                key={st.id}
                station={st}
                isActive={activeStationId === st.id}
                isPlaying={isRadioPlaying}
                isBuffering={isBuffering}
                onPlay={onPlayStation}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        </section>
      )}

      {/* Radios récemment ajoutées */}
      {highlights && highlights.recent.length > 0 && (
        <section className="resono-radio-section">
          <div className="resono-radio-section-head">
            <h2>
              <Clock size={17} color="#20D9FF" /> Récemment ajoutées
            </h2>
            <button type="button" className="btn btn-ghost" onClick={() => onOpenExplore({})}>
              Tout voir
            </button>
          </div>
          <div className="resono-radio-grid">
            {highlights.recent.slice(0, 6).map((st) => (
              <RadioStationCard
                key={st.id}
                station={st}
                isActive={activeStationId === st.id}
                isPlaying={isRadioPlaying}
                isBuffering={isBuffering}
                onPlay={onPlayStation}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        </section>
      )}

      {/* Recommandées */}
      {highlights && highlights.recommended.length > 0 && (
        <section className="resono-radio-section">
          <div className="resono-radio-section-head">
            <h2>
              <Sparkles size={17} color="#a78bfa" /> Recommandées pour vous
            </h2>
          </div>
          <div className="resono-radio-grid">
            {highlights.recommended.slice(0, 6).map((st) => (
              <RadioStationCard
                key={st.id}
                station={st}
                isActive={activeStationId === st.id}
                isPlaying={isRadioPlaying}
                isBuffering={isBuffering}
                onPlay={onPlayStation}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        </section>
      )}

      {/* Continents */}
      <section className="resono-radio-section">
        <div className="resono-radio-section-head">
          <h2>
            <Globe2 size={17} color="#3b82f6" /> Continents du monde
          </h2>
        </div>
        <div className="resono-radio-continents-grid">
          {(facets?.continents ?? []).map((cont) => {
            const meta = CONTINENT_META[cont.name] ?? { color: '#4B3BFF', subtitle: '' };
            return (
              <button
                key={cont.name}
                type="button"
                className="resono-continent-card"
                onClick={() => onOpenExplore({ continent: cont.name })}
              >
                <div className="resono-continent-dot" style={{ background: meta.color }} />
                <div className="resono-continent-info">
                  <strong>{cont.name}</strong>
                  <span>{meta.subtitle}</span>
                </div>
                <div className="resono-continent-count">
                  {cont.count} station{cont.count > 1 ? 's' : ''}
                  <small>{cont.countries.length} pays</small>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Catégories */}
      <section className="resono-radio-section">
        <div className="resono-radio-section-head">
          <h2>Catégories</h2>
        </div>
        <div className="resono-radio-categories-grid">
          {RADIO_CATEGORIES.map((cat) => {
            const count = facets?.categories.find((c) => c.name === cat)?.count ?? 0;
            return (
              <button
                key={cat}
                type="button"
                className="resono-category-chip"
                onClick={() => onOpenExplore({ category: cat })}
              >
                <span>{cat}</span>
                <small>{count}</small>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
