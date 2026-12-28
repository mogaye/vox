import { VERIFIED_RADIO_STATIONS } from '../data/verifiedRadios';
import {
  FREE_FAVORITES_LIMIT,
  type RadioContinent,
  type RadioFacets,
  type RadioFilterState,
  type RadioHighlights,
  type RadioHistoryEntry,
  type RadioListResponse,
  type RadioPlanInfo,
  type RadioStation,
} from '../types/radio';

const FAVS_KEY = 'resono_radio_local_favs';
const HISTORY_KEY = 'resono_radio_local_history';
const PLAYS_KEY = 'resono_radio_local_plays';

function slugId(name: string, country: string, idx: number): string {
  const base = `${name}_${country}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 42);
  return `seed_${idx}_${base || 'station'}`;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

const BASE_TIMESTAMP = 1735344000000;

function getFavoriteIds(): string[] {
  const list = readJson<string[]>(FAVS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function getPlayCounts(): Record<string, number> {
  const map = readJson<Record<string, number>>(PLAYS_KEY, {});
  return map && typeof map === 'object' ? map : {};
}

function getHistoryRaw(): Array<{ id: string; stationId: string; playedAt: number; listenedSec: number }> {
  const list = readJson<Array<{ id: string; stationId: string; playedAt: number; listenedSec: number }>>(
    HISTORY_KEY,
    []
  );
  return Array.isArray(list) ? list : [];
}

function buildStations(): RadioStation[] {
  const favSet = new Set(getFavoriteIds());
  const plays = getPlayCounts();
  return VERIFIED_RADIO_STATIONS.map((entry, idx) => {
    const id = slugId(entry.name, entry.country, idx);
    const addedAt = BASE_TIMESTAMP - idx * 60_000;
    return {
      id,
      name: entry.name,
      country: entry.country,
      city: entry.city ?? '',
      continent: entry.continent,
      language: entry.language ?? '',
      category: entry.category,
      genre: entry.genre ?? '',
      logoUrl: entry.logoUrl ?? null,
      streamUrl: entry.streamUrl,
      websiteUrl: entry.websiteUrl ?? null,
      description: entry.description ?? '',
      status: 'active',
      addedAt,
      updatedAt: addedAt,
      playCount: Number(plays[id] ?? 0),
      lastCheckedAt: addedAt,
      lastCheckOk: true,
      lastCheckCode: 200,
      lastCheckMessage: `Flux vérifié (${entry.verifiedFormat}).`,
      isFavorite: favSet.has(id),
    };
  });
}

function norm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export const localRadioFallback = {
  getFacets(): RadioFacets {
    const stations = buildStations();
    const continentMap = new Map<RadioContinent, { count: number; countries: Map<string, number> }>();
    const categoryMap = new Map<string, number>();
    const languageMap = new Map<string, number>();
    const genreMap = new Map<string, number>();

    for (const s of stations) {
      let c = continentMap.get(s.continent);
      if (!c) {
        c = { count: 0, countries: new Map() };
        continentMap.set(s.continent, c);
      }
      c.count += 1;
      c.countries.set(s.country, (c.countries.get(s.country) ?? 0) + 1);
      if (s.category) categoryMap.set(s.category, (categoryMap.get(s.category) ?? 0) + 1);
      if (s.language) languageMap.set(s.language, (languageMap.get(s.language) ?? 0) + 1);
      if (s.genre) genreMap.set(s.genre, (genreMap.get(s.genre) ?? 0) + 1);
    }

    const continents = Array.from(continentMap.entries())
      .map(([name, info]) => ({
        name,
        count: info.count,
        countries: Array.from(info.countries.entries())
          .map(([cName, count]) => ({ name: cName, count }))
          .sort((a, b) => a.name.localeCompare(b.name, 'fr')),
      }))
      .sort((a, b) => b.count - a.count);

    const toSortedList = (m: Map<string, number>) =>
      Array.from(m.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'));

    return {
      totalActive: stations.length,
      continents,
      categories: toSortedList(categoryMap),
      languages: toSortedList(languageMap),
      genres: toSortedList(genreMap),
    };
  },

  getHighlights(): RadioHighlights {
    const stations = buildStations();
    const popular = [...stations]
      .sort((a, b) => b.playCount - a.playCount || b.addedAt - a.addedAt)
      .slice(0, 12);
    const recent = [...stations].sort((a, b) => b.addedAt - a.addedAt).slice(0, 12);
    const recommended = stations.slice(0, 12);
    return {
      totalActive: stations.length,
      popular,
      recent,
      recommended,
    };
  },

  listStations(filters: RadioFilterState = {}): RadioListResponse {
    let list = buildStations();

    if (filters.continent && filters.continent !== 'all') {
      list = list.filter((s) => s.continent === filters.continent);
    }
    if (filters.country && filters.country !== 'all') {
      list = list.filter((s) => s.country === filters.country);
    }
    if (filters.city && filters.city.trim()) {
      const cq = norm(filters.city.trim());
      list = list.filter((s) => norm(s.city).includes(cq));
    }
    if (filters.language && filters.language !== 'all') {
      list = list.filter((s) => s.language === filters.language);
    }
    if (filters.category && filters.category !== 'all') {
      list = list.filter((s) => s.category === filters.category);
    }
    if (filters.genre && filters.genre !== 'all') {
      list = list.filter((s) => s.genre === filters.genre);
    }
    if (filters.query && filters.query.trim()) {
      const q = norm(filters.query.trim());
      list = list.filter((s) =>
        norm(`${s.name} ${s.country} ${s.city} ${s.continent} ${s.category} ${s.genre} ${s.language} ${s.description}`).includes(q)
      );
    }

    const sort = filters.sort ?? 'popular';
    list.sort((a, b) => {
      if (sort === 'name_asc') return a.name.localeCompare(b.name, 'fr');
      if (sort === 'country_asc') return a.country.localeCompare(b.country, 'fr') || a.name.localeCompare(b.name, 'fr');
      if (sort === 'recent') return b.addedAt - a.addedAt;
      return b.playCount - a.playCount || b.addedAt - a.addedAt;
    });

    const total = list.length;
    const limit = Math.max(1, Math.min(200, Number(filters.limit ?? 48)));
    const offset = Math.max(0, Number(filters.offset ?? 0));
    return {
      stations: list.slice(offset, offset + limit),
      total,
      limit,
      offset,
    };
  },

  getStation(stationId: string): RadioStation {
    const found = buildStations().find((s) => s.id === stationId);
    if (!found) throw new Error('Station introuvable.');
    return found;
  },

  recordPlay(stationId: string, listenedSec = 0): { ok: boolean; historyId: string } {
    const plays = getPlayCounts();
    plays[stationId] = (plays[stationId] ?? 0) + 1;
    writeJson(PLAYS_KEY, plays);

    const history = getHistoryRaw();
    const entry = {
      id: `lh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      stationId,
      playedAt: Date.now(),
      listenedSec: Math.max(0, Math.round(listenedSec)),
    };
    writeJson(HISTORY_KEY, [entry, ...history].slice(0, 50));
    return { ok: true, historyId: entry.id };
  },

  listFavorites(): RadioStation[] {
    const favSet = new Set(getFavoriteIds());
    return buildStations().filter((s) => favSet.has(s.id));
  },

  toggleFavorite(stationId: string): { favorite: boolean; count: number } {
    const current = getFavoriteIds();
    const idx = current.indexOf(stationId);
    if (idx >= 0) {
      current.splice(idx, 1);
      writeJson(FAVS_KEY, current);
      return { favorite: false, count: current.length };
    }
    if (current.length >= FREE_FAVORITES_LIMIT) {
      throw new Error(`Limite de ${FREE_FAVORITES_LIMIT} favoris atteinte sur l’offre Free.`);
    }
    current.unshift(stationId);
    writeJson(FAVS_KEY, current);
    return { favorite: true, count: current.length };
  },

  getHistory(): { entries: RadioHistoryEntry[]; stats: null; advanced: boolean } {
    const byId = new Map(buildStations().map((s) => [s.id, s]));
    const entries: RadioHistoryEntry[] = getHistoryRaw()
      .map((item) => ({
        id: item.id,
        userKey: 'local',
        stationId: item.stationId,
        playedAt: item.playedAt,
        listenedSec: item.listenedSec,
        station: byId.get(item.stationId),
      }))
      .filter((e) => Boolean(e.station));
    return { entries, stats: null, advanced: false };
  },

  clearHistory(): { ok: boolean } {
    writeJson(HISTORY_KEY, []);
    return { ok: true };
  },

  getPlan(): RadioPlanInfo {
    return {
      plan: 'free',
      favoritesCount: getFavoriteIds().length,
      favoritesLimit: FREE_FAVORITES_LIMIT,
      canCreatePlaylists: false,
      hasAdvancedHistory: false,
      hasSleepTimer: false,
      hasAlarm: false,
      adFree: false,
      alarm: {
        enabled: false,
        timeHHMM: '07:00',
        stationId: null,
        stationName: null,
        sleepMinutesDefault: 30,
      },
    };
  },
};
