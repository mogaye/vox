import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Clock,
  Crown,
  Heart,
  ListMusic,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  FREE_FAVORITES_LIMIT,
  type RadioHistoryEntry,
  type RadioHistoryStats,
  type RadioPlanInfo,
  type RadioPlaylist,
  type RadioStation,
} from '../../types/radio';
import type { AppPage } from '../../types/audio';
import { radioClient } from '../../api/radioClient';
import { RadioStationCard } from '../../components/RadioStationCard';

interface CommonRadioProps {
  activeStationId: string | null;
  isRadioPlaying: boolean;
  isBuffering: boolean;
  refreshTick: number;
  onPlayStation: (station: RadioStation) => void;
  onToggleFavorite: (station: RadioStation) => void;
  onNavigate: (page: AppPage) => void;
  onToast: (msg: string) => void;
}

export const RadioFavoritesPage: React.FC<CommonRadioProps> = ({
  activeStationId,
  isRadioPlaying,
  isBuffering,
  refreshTick,
  onPlayStation,
  onToggleFavorite,
  onNavigate,
}) => {
  const [favorites, setFavorites] = useState<RadioStation[]>([]);
  const [plan, setPlan] = useState<RadioPlanInfo | null>(null);

  const load = useCallback(async () => {
    const [f, p] = await Promise.all([radioClient.listFavorites(), radioClient.getPlan()]);
    setFavorites(f);
    setPlan(p);
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshTick]);

  return (
    <div className="resono-radio-page">
      <div className="resono-radio-section-head">
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Heart size={20} color="#ff4d6d" /> Mes radios favorites
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            {plan?.plan === 'premium'
              ? `${favorites.length} favorite(s) · Illimité (Premium)`
              : `${favorites.length} / ${FREE_FAVORITES_LIMIT} favorites (Offre Free)`}
          </p>
        </div>
        {plan?.plan !== 'premium' && (
          <button type="button" className="btn" onClick={() => onNavigate('radio_premium')}>
            <Crown size={14} color="#f59e0b" /> Favoris illimités
          </button>
        )}
      </div>

      {favorites.length === 0 ? (
        <div className="glass-card resono-radio-empty">
          <Heart size={32} color="var(--text-muted)" />
          <h3>Aucune radio favorite</h3>
          <p>Cliquez sur le cœur d’une station pour la retrouver ici instantanément.</p>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('radio_explore')}>
            Explorer le catalogue
          </button>
        </div>
      ) : (
        <div className="resono-radio-grid">
          {favorites.map((st) => (
            <RadioStationCard
              key={st.id}
              station={st}
              isActive={activeStationId === st.id}
              isPlaying={isRadioPlaying}
              isBuffering={isBuffering}
              onPlay={onPlayStation}
              onToggleFavorite={async (s) => {
                await onToggleFavorite(s);
                load();
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const RadioHistoryPage: React.FC<CommonRadioProps> = ({
  activeStationId,
  isRadioPlaying,
  isBuffering,
  refreshTick,
  onPlayStation,
  onToggleFavorite,
  onNavigate,
  onToast,
}) => {
  const [entries, setEntries] = useState<RadioHistoryEntry[]>([]);
  const [stats, setStats] = useState<RadioHistoryStats | null>(null);
  const [advanced, setAdvanced] = useState(false);

  const load = useCallback(async () => {
    const res = await radioClient.getHistory();
    setEntries(res.entries);
    setStats(res.stats);
    setAdvanced(res.advanced);
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshTick]);

  return (
    <div className="resono-radio-page">
      <div className="resono-radio-section-head">
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={20} color="#20D9FF" /> Historique d’écoute
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            {advanced
              ? 'Historique complet et statistiques avancées (Premium)'
              : 'Dernières 25 écoutes (Offre Free)'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {!advanced && (
            <button type="button" className="btn" onClick={() => onNavigate('radio_premium')}>
              <Crown size={14} color="#f59e0b" /> Historique avancé
            </button>
          )}
          {entries.length > 0 && (
            <button
              type="button"
              className="btn"
              onClick={async () => {
                await radioClient.clearHistory();
                onToast('Historique radio effacé.');
                load();
              }}
            >
              <Trash2 size={14} /> Effacer
            </button>
          )}
        </div>
      </div>

      {advanced && stats && (
        <div className="resono-radio-kpi-grid">
          <div className="glass-card resono-radio-kpi">
            <span>Sessions d’écoute</span>
            <strong>{stats.totalSessions}</strong>
          </div>
          <div className="glass-card resono-radio-kpi">
            <span>Catégorie favorite</span>
            <strong>{stats.topCategories[0]?.category ?? '—'}</strong>
          </div>
          <div className="glass-card resono-radio-kpi">
            <span>Pays le plus écouté</span>
            <strong>{stats.topCountries[0]?.country ?? '—'}</strong>
          </div>
          <div className="glass-card resono-radio-kpi">
            <span>Top station</span>
            <strong style={{ fontSize: 15 }}>
              <BarChart3 size={13} style={{ display: 'inline', marginRight: 4 }} />
              {stats.topStations[0]?.station.name ?? '—'}
            </strong>
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="glass-card resono-radio-empty">
          <Clock size={32} color="var(--text-muted)" />
          <h3>Aucune écoute enregistrée</h3>
          <p>Les stations que vous écoutez apparaîtront ici automatiquement.</p>
        </div>
      ) : (
        <div className="resono-radio-grid">
          {entries.map((entry) =>
            entry.station ? (
              <RadioStationCard
                key={entry.id}
                station={entry.station}
                isActive={activeStationId === entry.station.id}
                isPlaying={isRadioPlaying}
                isBuffering={isBuffering}
                onPlay={onPlayStation}
                onToggleFavorite={onToggleFavorite}
                compact
              />
            ) : null
          )}
        </div>
      )}
    </div>
  );
};

export const RadioPlaylistsPage: React.FC<
  CommonRadioProps & { isSignedIn: boolean; onOpenAuth: () => void }
> = ({
  activeStationId,
  isRadioPlaying,
  isBuffering,
  refreshTick,
  isSignedIn,
  onOpenAuth,
  onPlayStation,
  onToggleFavorite,
  onNavigate,
  onToast,
}) => {
  const [plan, setPlan] = useState<RadioPlanInfo | null>(null);
  const [playlists, setPlaylists] = useState<RadioPlaylist[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const load = useCallback(async () => {
    const p = await radioClient.getPlan();
    setPlan(p);
    if (isSignedIn) {
      const list = await radioClient.listPlaylists().catch(() => []);
      setPlaylists(list);
      if (selectedId && list.some((x) => x.id === selectedId)) {
        radioClient.getPlaylistStations(selectedId).then(setStations).catch(() => {});
      }
    }
  }, [isSignedIn, selectedId]);

  useEffect(() => {
    load();
  }, [load, refreshTick]);

  if (!isSignedIn) {
    return (
      <div className="resono-radio-page">
        <div className="glass-card resono-radio-empty">
          <ListMusic size={34} color="#20D9FF" />
          <h2>Listes de radios personnalisées</h2>
          <p>Connectez-vous à votre compte RESONO pour créer et retrouver vos listes de stations.</p>
          <button type="button" className="btn btn-primary" onClick={onOpenAuth}>
            Connexion / Créer un compte
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="resono-radio-page">
      <div className="resono-radio-section-head">
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ListMusic size={20} color="#a78bfa" /> Listes personnalisées
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            Organisez vos stations par humeur, langue ou pays
          </p>
        </div>
      </div>

      {plan?.plan !== 'premium' ? (
        <div className="glass-card resono-radio-empty">
          <Crown size={36} color="#f59e0b" />
          <h3>Fonctionnalité réservée à l’offre Premium</h3>
          <p>
            Passez à RESONO Premium pour créer des listes de radios illimitées, profiter des favoris
            illimités, de l’historique avancé, du minuteur de sommeil et du réveil radio.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('radio_premium')}>
            Découvrir l’offre Premium
          </button>
        </div>
      ) : (
        <>
          <form
            className="glass-card"
            style={{ padding: 16, display: 'flex', flexWrap: 'wrap', gap: 10 }}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!name.trim()) return;
              try {
                const created = await radioClient.createPlaylist(name.trim(), description.trim());
                setName('');
                setDescription('');
                setSelectedId(created.id);
                onToast(`Liste « ${created.name} » créée.`);
                load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Erreur');
              }
            }}
          >
            <input
              className="select-input"
              style={{ flex: 1, minWidth: 180 }}
              placeholder="Nom de la liste (ex: Matin Actu Afrique)…"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              className="select-input"
              style={{ flex: 1, minWidth: 180 }}
              placeholder="Description (optionnelle)…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
              <Plus size={15} /> Créer
            </button>
          </form>

          <div className="resono-radio-categories-grid">
            {playlists.map((pl) => (
              <div
                key={pl.id}
                className={`resono-category-chip ${selectedId === pl.id ? 'active' : ''}`}
                style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
                onClick={() => {
                  setSelectedId(pl.id);
                  radioClient.getPlaylistStations(pl.id).then(setStations).catch(() => {});
                }}
              >
                <span>
                  {pl.name} <small>({pl.itemsCount})</small>
                </span>
                <button
                  type="button"
                  className="btn btn-icon btn-ghost"
                  style={{ padding: 3 }}
                  onClick={async (e) => {
                    e.stopPropagation();
                    await radioClient.deletePlaylist(pl.id);
                    if (selectedId === pl.id) {
                      setSelectedId(null);
                      setStations([]);
                    }
                    load();
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          {selectedId && (
            <div className="resono-radio-grid">
              {stations.length === 0 ? (
                <div className="glass-card" style={{ padding: 24, gridColumn: '1 / -1', textAlign: 'center' }}>
                  Liste vide. Ajoutez des radios depuis la page Explorer avec le bouton « + ».
                </div>
              ) : (
                stations.map((st) => (
                  <RadioStationCard
                    key={st.id}
                    station={st}
                    isActive={activeStationId === st.id}
                    isPlaying={isRadioPlaying}
                    isBuffering={isBuffering}
                    onPlay={onPlayStation}
                    onToggleFavorite={onToggleFavorite}
                  />
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
