import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import {
  FREE_FAVORITES_LIMIT,
  RADIO_CATEGORIES,
  RADIO_CONTINENTS,
  type RadioAdminStats,
  type RadioAdminUserPlan,
  type RadioAlarmConfig,
  type RadioCategory,
  type RadioContinent,
  type RadioDuplicateGroup,
  type RadioFacets,
  type RadioFilterState,
  type RadioHighlights,
  type RadioHistoryEntry,
  type RadioHistoryStats,
  type RadioImportResult,
  type RadioListResponse,
  type RadioPlanInfo,
  type RadioPlanTier,
  type RadioPlaylist,
  type RadioStation,
  type RadioStationInput,
  type RadioStatus,
  type RadioSubmission,
  type RadioVerifyResult,
} from '../../src/types/radio.js';

const CONTINENT_LOOKUP = new Map<string, RadioContinent>(
  RADIO_CONTINENTS.map((c) => [c.toLowerCase(), c])
);
const CATEGORY_LOOKUP = new Map<string, RadioCategory>(
  RADIO_CATEGORIES.map((c) => [c.toLowerCase(), c])
);

function stripAccents(str: string): string {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizeContinent(raw: string | undefined | null): RadioContinent | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  const exact = CONTINENT_LOOKUP.get(trimmed);
  if (exact) return exact;
  const ascii = stripAccents(trimmed);
  if (ascii === 'africa' || ascii === 'afrique') return 'Afrique';
  if (ascii === 'europe') return 'Europe';
  if (ascii === 'asia' || ascii === 'asie') return 'Asie';
  if (ascii.includes('north america') || ascii.includes('amerique du nord') || ascii === 'na')
    return 'Amérique du Nord';
  if (ascii.includes('south america') || ascii.includes('amerique du sud') || ascii === 'sa')
    return 'Amérique du Sud';
  if (ascii.includes('oceania') || ascii.includes('oceanie') || ascii.includes('australia'))
    return 'Océanie';
  return null;
}

function normalizeCategory(raw: string | undefined | null): RadioCategory {
  if (!raw) return 'Musique';
  const trimmed = raw.trim().toLowerCase();
  const exact = CATEGORY_LOOKUP.get(trimmed);
  if (exact) return exact;
  const ascii = stripAccents(trimmed);
  if (ascii.includes('news') || ascii.includes('info') || ascii.includes('actualite')) return 'Actualités';
  if (ascii.includes('sport')) return 'Sport';
  if (ascii.includes('relig') || ascii.includes('islam') || ascii.includes('gospel') || ascii.includes('quran') || ascii.includes('coran') || ascii.includes('christian'))
    return 'Religion';
  if (ascii.includes('educ') || ascii.includes('school') || ascii.includes('cours') || ascii.includes('campus'))
    return 'Éducation';
  if (ascii.includes('cultur') || ascii.includes('art')) return 'Culture';
  if (ascii.includes('econ') || ascii.includes('finance') || ascii.includes('business')) return 'Économie';
  if (ascii.includes('polit')) return 'Politique';
  if (ascii.includes('debat') || ascii.includes('talk')) return 'Débats';
  if (ascii.includes('jazz')) return 'Jazz';
  if (ascii.includes('hip') && ascii.includes('hop')) return 'Hip-hop';
  if (ascii.includes('rap')) return 'Rap';
  if (ascii.includes('pop')) return 'Pop';
  if (ascii.includes('rock') || ascii.includes('metal') || ascii.includes('indie')) return 'Rock';
  if (ascii.includes('class')) return 'Classique';
  return 'Musique';
}

function normalizeStatus(raw: string | undefined | null): RadioStatus {
  const s = (raw ?? '').trim().toLowerCase();
  if (s === 'inactive' || s === 'inactif' || s === 'offline' || s === 'disabled') return 'inactive';
  if (s === 'to_verify' || s === 'verify' || s === 'pending' || s === 'a_verifier' || s === 'à vérifier')
    return 'to_verify';
  return 'active';
}

export function validateHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function normalizeStreamUrl(raw: string): string {
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    parsed.hash = '';
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.protocol.toLowerCase()}//${parsed.host.toLowerCase()}${pathname}${parsed.search}`;
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, '');
  }
}

function isPrivateOrBlockedIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (family === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80:')) return true;
    if (lower.startsWith('::ffff:')) {
      const mapped = lower.slice('::ffff:'.length);
      if (net.isIP(mapped) === 4) return isPrivateOrBlockedIp(mapped);
    }
    return false;
  }
  return true;
}

async function assertPublicHttpTarget(urlStr: string): Promise<URL> {
  const valid = validateHttpUrl(urlStr);
  if (!valid) throw new Error('URL invalide : seuls http:// et https:// sont autorisés.');
  const parsed = new URL(valid);
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Adresse locale interdite pour la vérification de flux.');
  }
  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error('Adresse IP privée ou réservée interdite.');
    }
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length) {
    throw new Error('Nom de domaine introuvable.');
  }
  for (const rec of records) {
    if (isPrivateOrBlockedIp(rec.address)) {
      throw new Error('La destination pointe vers une adresse réseau privée.');
    }
  }
  return parsed;
}

function parseCsvRows(rawCsv: string): string[][] {
  const text = rawCsv.replace(/^\uFEFF/, '');
  const firstLineEnd = text.indexOf('\n');
  const firstLine = firstLineEnd >= 0 ? text.slice(0, firstLineEnd) : text;
  const commaCount = (firstLine.match(/,/g) ?? []).length;
  const semiCount = (firstLine.match(/;/g) ?? []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      // skip CR
    } else if (ch === '\n') {
      row.push(cell);
      if (row.some((c) => c.trim().length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim().length > 0)) rows.push(row);
  return rows;
}

function pickField(obj: Record<string, unknown>, aliases: string[]): string {
  for (const alias of aliases) {
    for (const key of Object.keys(obj)) {
      if (stripAccents(key.trim().toLowerCase()) === stripAccents(alias.toLowerCase())) {
        const val = obj[key];
        if (val !== null && val !== undefined) return String(val).trim();
      }
    }
  }
  return '';
}

export class RadioDatabase {
  private db: DatabaseSync;

  constructor(dbPath: string) {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.migrate();
  }

  close(): void {
    this.db.close();
  }

  private migrate(): void {
    // Base dédiée RESONO RADIO — démarre totalement vide (aucune radio ni flux fictif).
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS radio_stations (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        country TEXT NOT NULL,
        city TEXT NOT NULL DEFAULT '',
        continent TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL,
        genre TEXT NOT NULL DEFAULT '',
        logo_url TEXT,
        stream_url TEXT NOT NULL,
        stream_url_norm TEXT NOT NULL UNIQUE,
        website_url TEXT,
        description TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'active',
        added_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        play_count INTEGER NOT NULL DEFAULT 0,
        last_checked_at INTEGER,
        last_check_ok INTEGER,
        last_check_code INTEGER,
        last_check_message TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_radio_status ON radio_stations(status);
      CREATE INDEX IF NOT EXISTS idx_radio_continent ON radio_stations(continent);
      CREATE INDEX IF NOT EXISTS idx_radio_country ON radio_stations(country);
      CREATE INDEX IF NOT EXISTS idx_radio_category ON radio_stations(category);
      CREATE INDEX IF NOT EXISTS idx_radio_language ON radio_stations(language);
      CREATE INDEX IF NOT EXISTS idx_radio_added_at ON radio_stations(added_at DESC);
      CREATE INDEX IF NOT EXISTS idx_radio_play_count ON radio_stations(play_count DESC);
      CREATE INDEX IF NOT EXISTS idx_radio_name ON radio_stations(name);

      CREATE TABLE IF NOT EXISTS radio_submissions (
        id TEXT PRIMARY KEY,
        submitted_by_user_id TEXT,
        submitted_by_handle TEXT,
        submitted_by_name TEXT,
        name TEXT NOT NULL,
        country TEXT NOT NULL,
        city TEXT NOT NULL DEFAULT '',
        continent TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL,
        genre TEXT NOT NULL DEFAULT '',
        logo_url TEXT,
        stream_url TEXT NOT NULL,
        website_url TEXT,
        description TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        admin_note TEXT,
        created_at INTEGER NOT NULL,
        reviewed_at INTEGER
      );

      CREATE INDEX IF NOT EXISTS idx_radio_sub_status ON radio_submissions(status, created_at DESC);

      CREATE TABLE IF NOT EXISTS radio_favorites (
        user_key TEXT NOT NULL,
        station_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (user_key, station_id),
        FOREIGN KEY (station_id) REFERENCES radio_stations(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS radio_playlists (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS radio_playlist_items (
        playlist_id TEXT NOT NULL,
        station_id TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        added_at INTEGER NOT NULL,
        PRIMARY KEY (playlist_id, station_id),
        FOREIGN KEY (playlist_id) REFERENCES radio_playlists(id) ON DELETE CASCADE,
        FOREIGN KEY (station_id) REFERENCES radio_stations(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS radio_history (
        id TEXT PRIMARY KEY,
        user_key TEXT NOT NULL,
        station_id TEXT NOT NULL,
        played_at INTEGER NOT NULL,
        listened_sec INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (station_id) REFERENCES radio_stations(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_radio_history_user ON radio_history(user_key, played_at DESC);

      CREATE TABLE IF NOT EXISTS radio_user_plans (
        user_id TEXT PRIMARY KEY,
        plan TEXT NOT NULL DEFAULT 'free',
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS radio_user_alarms (
        user_key TEXT PRIMARY KEY,
        enabled INTEGER NOT NULL DEFAULT 0,
        time_hhmm TEXT NOT NULL DEFAULT '07:00',
        station_id TEXT,
        sleep_minutes_default INTEGER NOT NULL DEFAULT 30,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS radio_meta (
        meta_key TEXT PRIMARY KEY,
        meta_value TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);
  }

  getMeta(key: string): string | null {
    const row = this.db
      .prepare('SELECT meta_value FROM radio_meta WHERE meta_key = ?')
      .get(key) as { meta_value: string } | undefined;
    return row ? String(row.meta_value) : null;
  }

  setMeta(key: string, value: string): void {
    this.db
      .prepare(
        `INSERT INTO radio_meta (meta_key, meta_value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(meta_key) DO UPDATE SET meta_value = excluded.meta_value, updated_at = excluded.updated_at`
      )
      .run(key, value, Date.now());
  }

  private mapStationRow(r: Record<string, unknown>, favSet?: Set<string>): RadioStation {
    const id = String(r.id);
    return {
      id,
      name: String(r.name),
      country: String(r.country),
      city: String(r.city ?? ''),
      continent: String(r.continent) as RadioContinent,
      language: String(r.language ?? ''),
      category: String(r.category) as RadioCategory,
      genre: String(r.genre ?? ''),
      logoUrl: r.logo_url !== null ? String(r.logo_url) : null,
      streamUrl: String(r.stream_url),
      websiteUrl: r.website_url !== null ? String(r.website_url) : null,
      description: String(r.description ?? ''),
      status: String(r.status) as RadioStatus,
      addedAt: Number(r.added_at),
      updatedAt: Number(r.updated_at),
      playCount: Number(r.play_count ?? 0),
      lastCheckedAt: r.last_checked_at !== null ? Number(r.last_checked_at) : null,
      lastCheckOk: r.last_check_ok !== null ? Number(r.last_check_ok) === 1 : null,
      lastCheckCode: r.last_check_code !== null ? Number(r.last_check_code) : null,
      lastCheckMessage: r.last_check_message !== null ? String(r.last_check_message) : null,
      isFavorite: favSet ? favSet.has(id) : false,
    };
  }

  private getFavoriteIdSet(userKey: string | null): Set<string> {
    if (!userKey) return new Set();
    const rows = this.db
      .prepare('SELECT station_id FROM radio_favorites WHERE user_key = ?')
      .all(userKey) as { station_id: string }[];
    return new Set(rows.map((r) => r.station_id));
  }

  // ===================== LECTURE, RECHERCHE & FILTRES =====================

  listStations(
    filters: RadioFilterState,
    userKey: string | null,
    includeAllStatuses = false
  ): RadioListResponse {
    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (!includeAllStatuses) {
      conditions.push("status = 'active'");
    } else if (filters.status && filters.status !== 'all') {
      conditions.push('status = ?');
      params.push(filters.status);
    }

    if (filters.continent && filters.continent !== 'all') {
      conditions.push('continent = ?');
      params.push(filters.continent);
    }
    if (filters.country && filters.country !== 'all') {
      conditions.push('LOWER(country) = LOWER(?)');
      params.push(filters.country.trim());
    }
    if (filters.city && filters.city.trim()) {
      conditions.push('LOWER(city) LIKE LOWER(?)');
      params.push(`%${filters.city.trim()}%`);
    }
    if (filters.language && filters.language !== 'all') {
      conditions.push('LOWER(language) LIKE LOWER(?)');
      params.push(`%${filters.language.trim()}%`);
    }
    if (filters.category && filters.category !== 'all') {
      conditions.push('LOWER(category) = LOWER(?)');
      params.push(filters.category.trim());
    }
    if (filters.genre && filters.genre !== 'all') {
      conditions.push('LOWER(genre) LIKE LOWER(?)');
      params.push(`%${filters.genre.trim()}%`);
    }
    if (filters.query && filters.query.trim()) {
      const like = `%${filters.query.trim()}%`;
      conditions.push(
        '(LOWER(name) LIKE LOWER(?) OR LOWER(country) LIKE LOWER(?) OR LOWER(city) LIKE LOWER(?) OR LOWER(language) LIKE LOWER(?) OR LOWER(category) LIKE LOWER(?) OR LOWER(genre) LIKE LOWER(?) OR LOWER(description) LIKE LOWER(?))'
      );
      params.push(like, like, like, like, like, like, like);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRow = this.db
      .prepare(`SELECT COUNT(*) AS cnt FROM radio_stations ${where}`)
      .get(...params) as { cnt: number };
    const total = Number(countRow.cnt ?? 0);

    let orderBy = 'ORDER BY play_count DESC, added_at DESC';
    switch (filters.sort) {
      case 'recent':
        orderBy = 'ORDER BY added_at DESC';
        break;
      case 'name_asc':
        orderBy = 'ORDER BY LOWER(name) ASC';
        break;
      case 'country_asc':
        orderBy = 'ORDER BY LOWER(country) ASC, LOWER(name) ASC';
        break;
      default:
        orderBy = 'ORDER BY play_count DESC, added_at DESC';
    }

    const limit = Math.min(200, Math.max(1, Number(filters.limit ?? 48)));
    const offset = Math.max(0, Number(filters.offset ?? 0));

    const rows = this.db
      .prepare(`SELECT * FROM radio_stations ${where} ${orderBy} LIMIT ? OFFSET ?`)
      .all(...params, limit, offset) as Record<string, unknown>[];

    const favSet = this.getFavoriteIdSet(userKey);
    return {
      stations: rows.map((r) => this.mapStationRow(r, favSet)),
      total,
      limit,
      offset,
    };
  }

  getStationById(id: string, userKey: string | null = null): RadioStation | null {
    const row = this.db.prepare('SELECT * FROM radio_stations WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!row) return null;
    const favSet = this.getFavoriteIdSet(userKey);
    return this.mapStationRow(row, favSet);
  }

  getFacets(): RadioFacets {
    const totalRow = this.db
      .prepare("SELECT COUNT(*) AS cnt FROM radio_stations WHERE status = 'active'")
      .get() as { cnt: number };
    const totalActive = Number(totalRow.cnt ?? 0);

    const countryRows = this.db
      .prepare(
        "SELECT continent, country, COUNT(*) AS cnt FROM radio_stations WHERE status = 'active' GROUP BY continent, country ORDER BY cnt DESC, LOWER(country) ASC"
      )
      .all() as { continent: string; country: string; cnt: number }[];

    const contMap = new Map<RadioContinent, { count: number; countries: { name: string; count: number }[] }>();
    for (const c of RADIO_CONTINENTS) {
      contMap.set(c, { count: 0, countries: [] });
    }
    for (const r of countryRows) {
      const cName = (normalizeContinent(r.continent) ?? 'Afrique') as RadioContinent;
      const entry = contMap.get(cName)!;
      const cnt = Number(r.cnt);
      entry.count += cnt;
      entry.countries.push({ name: r.country, count: cnt });
    }

    const catRows = this.db
      .prepare(
        "SELECT category, COUNT(*) AS cnt FROM radio_stations WHERE status = 'active' GROUP BY category ORDER BY cnt DESC"
      )
      .all() as { category: string; cnt: number }[];

    const langRows = this.db
      .prepare(
        "SELECT language, COUNT(*) AS cnt FROM radio_stations WHERE status = 'active' AND TRIM(language) != '' GROUP BY language ORDER BY cnt DESC LIMIT 60"
      )
      .all() as { language: string; cnt: number }[];

    const genreRows = this.db
      .prepare(
        "SELECT genre, COUNT(*) AS cnt FROM radio_stations WHERE status = 'active' AND TRIM(genre) != '' GROUP BY genre ORDER BY cnt DESC LIMIT 60"
      )
      .all() as { genre: string; cnt: number }[];

    return {
      totalActive,
      continents: RADIO_CONTINENTS.map((name) => ({
        name,
        count: contMap.get(name)?.count ?? 0,
        countries: contMap.get(name)?.countries ?? [],
      })),
      categories: catRows.map((r) => ({ name: r.category, count: Number(r.cnt) })),
      languages: langRows.map((r) => ({ name: r.language, count: Number(r.cnt) })),
      genres: genreRows.map((r) => ({ name: r.genre, count: Number(r.cnt) })),
    };
  }

  getHighlights(userKey: string | null): RadioHighlights {
    const favSet = this.getFavoriteIdSet(userKey);
    const totalRow = this.db
      .prepare("SELECT COUNT(*) AS cnt FROM radio_stations WHERE status = 'active'")
      .get() as { cnt: number };

    const popularRows = this.db
      .prepare("SELECT * FROM radio_stations WHERE status = 'active' ORDER BY play_count DESC, added_at DESC LIMIT 12")
      .all() as Record<string, unknown>[];

    const recentRows = this.db
      .prepare("SELECT * FROM radio_stations WHERE status = 'active' ORDER BY added_at DESC LIMIT 12")
      .all() as Record<string, unknown>[];

    // Recommandations basées sur les catégories favorites / historiques de l'utilisateur
    let recommendedRows: Record<string, unknown>[] = [];
    if (userKey) {
      const topCats = this.db
        .prepare(
          `SELECT s.category, COUNT(*) AS cnt
           FROM radio_history h
           INNER JOIN radio_stations s ON s.id = h.station_id
           WHERE h.user_key = ?
           GROUP BY s.category
           ORDER BY cnt DESC
           LIMIT 3`
        )
        .all(userKey) as { category: string; cnt: number }[];

      if (topCats.length > 0) {
        const placeholders = topCats.map(() => '?').join(',');
        recommendedRows = this.db
          .prepare(
            `SELECT * FROM radio_stations
             WHERE status = 'active' AND category IN (${placeholders})
             ORDER BY play_count DESC, added_at DESC
             LIMIT 12`
          )
          .all(...topCats.map((c) => c.category)) as Record<string, unknown>[];
      }
    }

    if (recommendedRows.length === 0) {
      recommendedRows = this.db
        .prepare("SELECT * FROM radio_stations WHERE status = 'active' ORDER BY (play_count + 1) DESC, name ASC LIMIT 12")
        .all() as Record<string, unknown>[];
    }

    return {
      totalActive: Number(totalRow.cnt ?? 0),
      popular: popularRows.map((r) => this.mapStationRow(r, favSet)),
      recent: recentRows.map((r) => this.mapStationRow(r, favSet)),
      recommended: recommendedRows.map((r) => this.mapStationRow(r, favSet)),
    };
  }

  // ===================== ADMIN CRUD =====================

  private sanitizeStationInput(input: RadioStationInput): {
    name: string;
    country: string;
    city: string;
    continent: RadioContinent;
    language: string;
    category: RadioCategory;
    genre: string;
    logoUrl: string | null;
    streamUrl: string;
    streamUrlNorm: string;
    websiteUrl: string | null;
    description: string;
    status: RadioStatus;
  } {
    const name = String(input.name ?? '').trim();
    const country = String(input.country ?? '').trim();
    if (!name) throw new Error('Le nom de la radio est requis.');
    if (!country) throw new Error('Le pays de la radio est requis.');

    const streamUrl = validateHttpUrl(input.streamUrl);
    if (!streamUrl) {
      throw new Error('URL de flux audio invalide (doit commencer par http:// ou https://).');
    }

    const continent = normalizeContinent(input.continent);
    if (!continent) throw new Error('Continent invalide.');

    const logoUrl = input.logoUrl ? validateHttpUrl(input.logoUrl) : null;
    if (input.logoUrl && input.logoUrl.trim() && !logoUrl) {
      throw new Error('URL de logo invalide (http:// ou https:// uniquement).');
    }

    const websiteUrl = input.websiteUrl ? validateHttpUrl(input.websiteUrl) : null;
    if (input.websiteUrl && input.websiteUrl.trim() && !websiteUrl) {
      throw new Error('URL du site officiel invalide (http:// ou https:// uniquement).');
    }

    return {
      name,
      country,
      city: String(input.city ?? '').trim(),
      continent,
      language: String(input.language ?? '').trim(),
      category: normalizeCategory(input.category),
      genre: String(input.genre ?? '').trim(),
      logoUrl,
      streamUrl,
      streamUrlNorm: normalizeStreamUrl(streamUrl),
      websiteUrl,
      description: String(input.description ?? '').trim(),
      status: normalizeStatus(input.status),
    };
  }

  createStation(input: RadioStationInput): RadioStation {
    const clean = this.sanitizeStationInput(input);
    const dup = this.db
      .prepare('SELECT id, name FROM radio_stations WHERE stream_url_norm = ?')
      .get(clean.streamUrlNorm) as { id: string; name: string } | undefined;
    if (dup) {
      throw new Error(`Doublon détecté : ce flux existe déjà pour « ${dup.name} ».`);
    }

    const id = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare(`
        INSERT INTO radio_stations (
          id, name, country, city, continent, language, category, genre,
          logo_url, stream_url, stream_url_norm, website_url, description,
          status, added_at, updated_at, play_count
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
      `)
      .run(
        id,
        clean.name,
        clean.country,
        clean.city,
        clean.continent,
        clean.language,
        clean.category,
        clean.genre,
        clean.logoUrl,
        clean.streamUrl,
        clean.streamUrlNorm,
        clean.websiteUrl,
        clean.description,
        clean.status,
        now,
        now
      );
    return this.getStationById(id)!;
  }

  updateStation(id: string, patch: Partial<RadioStationInput>): RadioStation {
    const current = this.getStationById(id);
    if (!current) throw new Error('Station introuvable.');

    const merged: RadioStationInput = {
      name: patch.name ?? current.name,
      country: patch.country ?? current.country,
      city: patch.city !== undefined ? patch.city : current.city,
      continent: patch.continent ?? current.continent,
      language: patch.language !== undefined ? patch.language : current.language,
      category: patch.category ?? current.category,
      genre: patch.genre !== undefined ? patch.genre : current.genre,
      logoUrl: patch.logoUrl !== undefined ? patch.logoUrl : current.logoUrl,
      streamUrl: patch.streamUrl ?? current.streamUrl,
      websiteUrl: patch.websiteUrl !== undefined ? patch.websiteUrl : current.websiteUrl,
      description: patch.description !== undefined ? patch.description : current.description,
      status: patch.status ?? current.status,
    };

    const clean = this.sanitizeStationInput(merged);
    const dup = this.db
      .prepare('SELECT id, name FROM radio_stations WHERE stream_url_norm = ? AND id != ?')
      .get(clean.streamUrlNorm, id) as { id: string; name: string } | undefined;
    if (dup) {
      throw new Error(`Un autre flux identique existe déjà pour « ${dup.name} ».`);
    }

    this.db
      .prepare(`
        UPDATE radio_stations
        SET name = ?, country = ?, city = ?, continent = ?, language = ?,
            category = ?, genre = ?, logo_url = ?, stream_url = ?, stream_url_norm = ?,
            website_url = ?, description = ?, status = ?, updated_at = ?
        WHERE id = ?
      `)
      .run(
        clean.name,
        clean.country,
        clean.city,
        clean.continent,
        clean.language,
        clean.category,
        clean.genre,
        clean.logoUrl,
        clean.streamUrl,
        clean.streamUrlNorm,
        clean.websiteUrl,
        clean.description,
        clean.status,
        Date.now(),
        id
      );

    return this.getStationById(id)!;
  }

  deleteStation(id: string): void {
    this.db.prepare('DELETE FROM radio_stations WHERE id = ?').run(id);
  }

  // ===================== IMPORTATION EN MASSE (CSV & JSON) =====================

  bulkImport(format: 'csv' | 'json', content: string, defaultStatus: RadioStatus = 'to_verify'): RadioImportResult {
    const records: Record<string, unknown>[] = [];
    const errors: { row: number; reason: string }[] = [];

    if (format === 'json') {
      let parsed: unknown;
      try {
        parsed = JSON.parse(content.replace(/^\uFEFF/, ''));
      } catch {
        throw new Error('Fichier JSON invalide.');
      }
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { stations?: unknown[] }).stations)
          ? (parsed as { stations: unknown[] }).stations
          : null;
      if (!list) {
        throw new Error('Le JSON doit être un tableau de stations ou un objet { "stations": [...] }.');
      }
      list.forEach((item) => {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          records.push(item as Record<string, unknown>);
        } else {
          records.push({});
        }
      });
    } else {
      const rows = parseCsvRows(content);
      if (rows.length < 2) {
        throw new Error('Le CSV doit contenir une ligne d’en-tête et au moins une station.');
      }
      const headers = rows[0].map((h) => h.trim());
      for (let i = 1; i < rows.length; i++) {
        const obj: Record<string, unknown> = {};
        headers.forEach((h, colIdx) => {
          obj[h] = rows[i][colIdx] ?? '';
        });
        records.push(obj);
      }
    }

    const existingUrlRows = this.db
      .prepare('SELECT stream_url_norm FROM radio_stations')
      .all() as { stream_url_norm: string }[];
    const seenUrls = new Set<string>(existingUrlRows.map((r) => r.stream_url_norm));

    const existingNameCountryRows = this.db
      .prepare('SELECT LOWER(name) AS n, LOWER(country) AS c FROM radio_stations')
      .all() as { n: string; c: string }[];
    const seenNameCountry = new Set<string>(existingNameCountryRows.map((r) => `${r.n}::${r.c}`));

    const insertStmt = this.db.prepare(`
      INSERT INTO radio_stations (
        id, name, country, city, continent, language, category, genre,
        logo_url, stream_url, stream_url_norm, website_url, description,
        status, added_at, updated_at, play_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    `);

    let imported = 0;
    let duplicates = 0;
    let skipped = 0;
    const now = Date.now();

    this.db.exec('BEGIN TRANSACTION;');
    try {
      records.forEach((raw, idx) => {
        const rowNum = idx + (format === 'csv' ? 2 : 1);
        const name = pickField(raw, ['name', 'nom', 'radio', 'station', 'title', 'titre']);
        const country = pickField(raw, ['country', 'pays']);
        const streamRaw = pickField(raw, [
          'streamUrl',
          'stream_url',
          'stream',
          'url',
          'flux',
          'audio_url',
          'audioUrl',
          'url_flux',
        ]);
        const continentRaw = pickField(raw, ['continent', 'region']);
        const city = pickField(raw, ['city', 'ville']);
        const language = pickField(raw, ['language', 'langue', 'lang']);
        const categoryRaw = pickField(raw, ['category', 'categorie', 'cat']);
        const genre = pickField(raw, ['genre', 'genre_musical', 'style', 'tags']);
        const logoRaw = pickField(raw, ['logoUrl', 'logo_url', 'logo', 'image', 'favicon']);
        const websiteRaw = pickField(raw, ['websiteUrl', 'website_url', 'website', 'site', 'homepage']);
        const description = pickField(raw, ['description', 'desc', 'bio']);
        const statusRaw = pickField(raw, ['status', 'statut']);

        if (!name || !country || !streamRaw) {
          skipped++;
          if (errors.length < 50) {
            errors.push({ row: rowNum, reason: 'Champs requis manquants (nom, pays ou URL de flux).' });
          }
          return;
        }

        const streamUrl = validateHttpUrl(streamRaw);
        if (!streamUrl) {
          skipped++;
          if (errors.length < 50) {
            errors.push({ row: rowNum, reason: `URL de flux invalide : ${streamRaw.slice(0, 60)}` });
          }
          return;
        }

        const continent = normalizeContinent(continentRaw);
        if (!continent) {
          skipped++;
          if (errors.length < 50) {
            errors.push({
              row: rowNum,
              reason: `Continent manquant ou inconnu (« ${continentRaw || 'vide'} »).`,
            });
          }
          return;
        }

        const normUrl = normalizeStreamUrl(streamUrl);
        const nameCountryKey = `${name.toLowerCase()}::${country.toLowerCase()}`;
        if (seenUrls.has(normUrl) || seenNameCountry.has(nameCountryKey)) {
          duplicates++;
          return;
        }

        seenUrls.add(normUrl);
        seenNameCountry.add(nameCountryKey);

        const status = statusRaw ? normalizeStatus(statusRaw) : defaultStatus;
        insertStmt.run(
          crypto.randomUUID(),
          name,
          country,
          city,
          continent,
          language,
          normalizeCategory(categoryRaw),
          genre,
          validateHttpUrl(logoRaw),
          streamUrl,
          normUrl,
          validateHttpUrl(websiteRaw),
          description,
          status,
          now,
          now
        );
        imported++;
      });
      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }

    return {
      format,
      totalRows: records.length,
      imported,
      duplicates,
      skipped,
      errors,
    };
  }

  // ===================== DOUBLONS =====================

  detectDuplicates(): RadioDuplicateGroup[] {
    const all = this.db
      .prepare('SELECT * FROM radio_stations ORDER BY added_at ASC')
      .all() as Record<string, unknown>[];

    const byNameCountry = new Map<string, RadioStation[]>();
    const byUrl = new Map<string, RadioStation[]>();

    for (const row of all) {
      const s = this.mapStationRow(row);
      const ncKey = `${stripAccents(s.name.toLowerCase().trim())}::${stripAccents(s.country.toLowerCase().trim())}`;
      if (!byNameCountry.has(ncKey)) byNameCountry.set(ncKey, []);
      byNameCountry.get(ncKey)!.push(s);

      const urlKey = String(row.stream_url_norm);
      if (!byUrl.has(urlKey)) byUrl.set(urlKey, []);
      byUrl.get(urlKey)!.push(s);
    }

    const groups: RadioDuplicateGroup[] = [];
    for (const [key, stations] of byUrl.entries()) {
      if (stations.length > 1) {
        groups.push({ reason: 'stream_url', key, stations });
      }
    }
    for (const [key, stations] of byNameCountry.entries()) {
      if (stations.length > 1) {
        groups.push({ reason: 'name_country', key: key.replace('::', ' — '), stations });
      }
    }
    return groups;
  }

  // ===================== VÉRIFICATION SÉCURISÉE DES FLUX AUDIO =====================

  recordStreamCheck(
    stationId: string,
    result: { ok: boolean; httpCode: number | null; message: string; checkedAt?: number }
  ): void {
    const ts = result.checkedAt ?? Date.now();
    this.db
      .prepare(`
        UPDATE radio_stations
        SET last_checked_at = ?, last_check_ok = ?, last_check_code = ?, last_check_message = ?, updated_at = ?
        WHERE id = ?
      `)
      .run(ts, result.ok ? 1 : 0, result.httpCode, result.message, ts, stationId);
  }

  async verifyStationStream(stationId: string): Promise<RadioVerifyResult> {
    const station = this.getStationById(stationId);
    if (!station) throw new Error('Station introuvable.');

    const checkedAt = Date.now();
    let ok = false;
    let httpCode: number | null = null;
    let contentType: string | null = null;
    let message = '';

    const fetchWithSafeRedirects = async (
      startUrl: string,
      method: 'HEAD' | 'GET',
      signal: AbortSignal,
      useRange = true
    ): Promise<Response> => {
      let currentUrl = startUrl;
      for (let hop = 0; hop <= 3; hop++) {
        const target = await assertPublicHttpTarget(currentUrl);
        const headers: Record<string, string> = { 'User-Agent': 'RESONO-Radio-Checker/1.0' };
        if (method === 'GET' && useRange) {
          headers.Range = 'bytes=0-1024';
        }
        const resp = await fetch(target.toString(), {
          method,
          redirect: 'manual',
          signal,
          headers,
        });
        if (resp.status >= 300 && resp.status < 400) {
          const loc = resp.headers.get('location');
          try {
            resp.body?.cancel();
          } catch {
            // ignore
          }
          if (!loc || hop === 3) {
            throw new Error('Trop de redirections pour ce flux.');
          }
          currentUrl = new URL(loc, target.toString()).toString();
          continue;
        }
        return resp;
      }
      throw new Error('Trop de redirections pour ce flux.');
    };

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      try {
        let resp = await fetchWithSafeRedirects(station.streamUrl, 'HEAD', controller.signal, false).catch(
          () => null
        );

        if (
          !resp ||
          resp.status === 400 ||
          resp.status === 401 ||
          resp.status === 403 ||
          resp.status === 404 ||
          resp.status === 405 ||
          resp.status === 501
        ) {
          try {
            resp?.body?.cancel();
          } catch {
            // ignore
          }
          resp = await fetchWithSafeRedirects(station.streamUrl, 'GET', controller.signal, true);
          if (resp.status === 401 || resp.status === 403 || resp.status === 416) {
            try {
              resp.body?.cancel();
            } catch {
              // ignore
            }
            resp = await fetchWithSafeRedirects(station.streamUrl, 'GET', controller.signal, false);
          }
        }

        const finalUrl = new URL(resp.url || station.streamUrl);
        httpCode = resp.status;
        contentType = resp.headers.get('content-type');
        const ct = (contentType ?? '').toLowerCase();
        const isAudioLike =
          ct.includes('audio') ||
          ct.includes('mpegurl') ||
          ct.includes('ogg') ||
          ct.includes('aac') ||
          ct.includes('mp4') ||
          ct.includes('octet-stream') ||
          ct.includes('video/mp2t') ||
          /\.m3u8?(\?|$)/i.test(finalUrl.pathname);

        if (resp.ok || resp.status === 206) {
          ok = isAudioLike || !ct;
          message = ok
            ? `Flux joignable (${httpCode}${contentType ? ` · ${contentType.split(';')[0]}` : ''}).`
            : `Réponse HTTP ${httpCode} mais type non audio (${ct}).`;
        } else {
          ok = false;
          message = `Le serveur a répondu HTTP ${httpCode}.`;
        }
        try {
          resp.body?.cancel();
        } catch {
          // ignore
        }
      } finally {
        clearTimeout(timeout);
      }
    } catch (err) {
      ok = false;
      const errMsg = err instanceof Error ? err.message : 'Erreur réseau';
      message = errMsg.includes('aborted') ? 'Délai dépassé (timeout 7s).' : errMsg;
    }

    const nextStatus: RadioStatus = ok ? 'active' : 'to_verify';
    this.db
      .prepare(`
        UPDATE radio_stations
        SET status = ?, last_checked_at = ?, last_check_ok = ?, last_check_code = ?, last_check_message = ?, updated_at = ?
        WHERE id = ?
      `)
      .run(nextStatus, checkedAt, ok ? 1 : 0, httpCode, message, checkedAt, stationId);

    return {
      stationId,
      ok,
      status: nextStatus,
      httpCode,
      contentType,
      message,
      checkedAt,
    };
  }

  // ===================== PROPOSITIONS UTILISATEURS =====================

  createSubmission(
    user: { id: string; handle: string; displayName: string } | null,
    input: RadioStationInput
  ): RadioSubmission {
    const clean = this.sanitizeStationInput(input);
    const id = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare(`
        INSERT INTO radio_submissions (
          id, submitted_by_user_id, submitted_by_handle, submitted_by_name,
          name, country, city, continent, language, category, genre,
          logo_url, stream_url, website_url, description, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
      `)
      .run(
        id,
        user?.id ?? null,
        user?.handle ?? null,
        user?.displayName ?? null,
        clean.name,
        clean.country,
        clean.city,
        clean.continent,
        clean.language,
        clean.category,
        clean.genre,
        clean.logoUrl,
        clean.streamUrl,
        clean.websiteUrl,
        clean.description,
        now
      );
    return this.listSubmissions().find((s) => s.id === id)!;
  }

  listSubmissions(status?: 'pending' | 'approved' | 'rejected' | 'all'): RadioSubmission[] {
    const rows = (
      status && status !== 'all'
        ? this.db
            .prepare('SELECT * FROM radio_submissions WHERE status = ? ORDER BY created_at DESC')
            .all(status)
        : this.db.prepare('SELECT * FROM radio_submissions ORDER BY created_at DESC').all()
    ) as Record<string, unknown>[];

    return rows.map((r) => ({
      id: String(r.id),
      submittedByUserId: r.submitted_by_user_id !== null ? String(r.submitted_by_user_id) : null,
      submittedByHandle: r.submitted_by_handle !== null ? String(r.submitted_by_handle) : null,
      submittedByName: r.submitted_by_name !== null ? String(r.submitted_by_name) : null,
      name: String(r.name),
      country: String(r.country),
      city: String(r.city ?? ''),
      continent: String(r.continent) as RadioContinent,
      language: String(r.language ?? ''),
      category: String(r.category) as RadioCategory,
      genre: String(r.genre ?? ''),
      logoUrl: r.logo_url !== null ? String(r.logo_url) : null,
      streamUrl: String(r.stream_url),
      websiteUrl: r.website_url !== null ? String(r.website_url) : null,
      description: String(r.description ?? ''),
      status: String(r.status) as RadioSubmission['status'],
      adminNote: r.admin_note !== null ? String(r.admin_note) : null,
      createdAt: Number(r.created_at),
      reviewedAt: r.reviewed_at !== null ? Number(r.reviewed_at) : null,
    }));
  }

  approveSubmission(submissionId: string, adminNote = ''): RadioStation {
    const sub = this.listSubmissions().find((s) => s.id === submissionId);
    if (!sub) throw new Error('Proposition introuvable.');
    if (sub.status !== 'pending') throw new Error('Cette proposition a déjà été traitée.');

    const created = this.createStation({
      name: sub.name,
      country: sub.country,
      city: sub.city,
      continent: sub.continent,
      language: sub.language,
      category: sub.category,
      genre: sub.genre,
      logoUrl: sub.logoUrl,
      streamUrl: sub.streamUrl,
      websiteUrl: sub.websiteUrl,
      description: sub.description,
      status: 'active',
    });

    this.db
      .prepare("UPDATE radio_submissions SET status = 'approved', admin_note = ?, reviewed_at = ? WHERE id = ?")
      .run(adminNote.trim() || null, Date.now(), submissionId);

    return created;
  }

  rejectSubmission(submissionId: string, adminNote = ''): void {
    this.db
      .prepare("UPDATE radio_submissions SET status = 'rejected', admin_note = ?, reviewed_at = ? WHERE id = ?")
      .run(adminNote.trim() || null, Date.now(), submissionId);
  }

  // ===================== PLANS FREE & PREMIUM =====================

  getUserPlan(userId: string | null): RadioPlanTier {
    if (!userId) return 'free';
    const row = this.db
      .prepare('SELECT plan FROM radio_user_plans WHERE user_id = ?')
      .get(userId) as { plan: string } | undefined;
    return row?.plan === 'premium' ? 'premium' : 'free';
  }

  setUserPlan(userId: string, plan: RadioPlanTier): RadioAdminUserPlan {
    const now = Date.now();
    this.db
      .prepare(
        'INSERT INTO radio_user_plans (user_id, plan, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET plan = excluded.plan, updated_at = excluded.updated_at'
      )
      .run(userId, plan, now);
    return { userId, plan, updatedAt: now };
  }

  listUserPlans(): RadioAdminUserPlan[] {
    const rows = this.db
      .prepare('SELECT user_id, plan, updated_at FROM radio_user_plans ORDER BY updated_at DESC')
      .all() as { user_id: string; plan: string; updated_at: number }[];
    return rows.map((r) => ({
      userId: r.user_id,
      plan: r.plan === 'premium' ? 'premium' : 'free',
      updatedAt: Number(r.updated_at),
    }));
  }

  getAlarmConfig(userKey: string): RadioAlarmConfig {
    const row = this.db
      .prepare('SELECT * FROM radio_user_alarms WHERE user_key = ?')
      .get(userKey) as Record<string, unknown> | undefined;
    if (!row) {
      return {
        enabled: false,
        timeHHMM: '07:00',
        stationId: null,
        stationName: null,
        sleepMinutesDefault: 30,
      };
    }
    const stationId = row.station_id !== null ? String(row.station_id) : null;
    const station = stationId ? this.getStationById(stationId) : null;
    return {
      enabled: Number(row.enabled) === 1,
      timeHHMM: String(row.time_hhmm || '07:00'),
      stationId,
      stationName: station?.name ?? null,
      sleepMinutesDefault: Number(row.sleep_minutes_default ?? 30),
    };
  }

  saveAlarmConfig(userKey: string, userId: string | null, config: Partial<RadioAlarmConfig>): RadioAlarmConfig {
    const plan = this.getUserPlan(userId);
    if (plan !== 'premium') {
      throw new Error('Le réveil radio et le minuteur avancé sont réservés à l’offre Premium.');
    }
    const current = this.getAlarmConfig(userKey);
    const timeHHMM = /^\d{2}:\d{2}$/.test(config.timeHHMM ?? '')
      ? config.timeHHMM!
      : current.timeHHMM;
    const enabled = config.enabled !== undefined ? Boolean(config.enabled) : current.enabled;
    const stationId = config.stationId !== undefined ? config.stationId : current.stationId;
    const sleepMinutesDefault = Math.min(
      240,
      Math.max(5, Number(config.sleepMinutesDefault ?? current.sleepMinutesDefault))
    );
    this.db
      .prepare(`
        INSERT INTO radio_user_alarms (user_key, enabled, time_hhmm, station_id, sleep_minutes_default, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_key) DO UPDATE SET
          enabled = excluded.enabled,
          time_hhmm = excluded.time_hhmm,
          station_id = excluded.station_id,
          sleep_minutes_default = excluded.sleep_minutes_default,
          updated_at = excluded.updated_at
      `)
      .run(userKey, enabled ? 1 : 0, timeHHMM, stationId, sleepMinutesDefault, Date.now());
    return this.getAlarmConfig(userKey);
  }

  getPlanInfo(userKey: string, userId: string | null): RadioPlanInfo {
    const plan = this.getUserPlan(userId);
    const isPremium = plan === 'premium';
    const favCount = (
      this.db
        .prepare('SELECT COUNT(*) AS cnt FROM radio_favorites WHERE user_key = ?')
        .get(userKey) as { cnt: number }
    ).cnt;

    return {
      plan,
      favoritesCount: Number(favCount ?? 0),
      favoritesLimit: isPremium ? null : FREE_FAVORITES_LIMIT,
      canCreatePlaylists: isPremium,
      hasAdvancedHistory: isPremium,
      hasSleepTimer: isPremium,
      hasAlarm: isPremium,
      adFree: isPremium,
      alarm: this.getAlarmConfig(userKey),
    };
  }

  // ===================== FAVORIS =====================

  toggleFavorite(userKey: string, userId: string | null, stationId: string): { favorite: boolean; count: number } {
    const station = this.getStationById(stationId);
    if (!station) throw new Error('Station introuvable.');

    const existing = this.db
      .prepare('SELECT 1 FROM radio_favorites WHERE user_key = ? AND station_id = ?')
      .get(userKey, stationId);

    if (existing) {
      this.db
        .prepare('DELETE FROM radio_favorites WHERE user_key = ? AND station_id = ?')
        .run(userKey, stationId);
      const cnt = (
        this.db.prepare('SELECT COUNT(*) AS cnt FROM radio_favorites WHERE user_key = ?').get(userKey) as {
          cnt: number;
        }
      ).cnt;
      return { favorite: false, count: Number(cnt) };
    }

    const plan = this.getUserPlan(userId);
    const currentCnt = (
      this.db.prepare('SELECT COUNT(*) AS cnt FROM radio_favorites WHERE user_key = ?').get(userKey) as {
        cnt: number;
      }
    ).cnt;

    if (plan !== 'premium' && Number(currentCnt) >= FREE_FAVORITES_LIMIT) {
      throw new Error(
        `Limite de ${FREE_FAVORITES_LIMIT} radios favorites atteinte sur l’offre Free. Passez à Premium pour des favoris illimités.`
      );
    }

    this.db
      .prepare('INSERT INTO radio_favorites (user_key, station_id, created_at) VALUES (?, ?, ?)')
      .run(userKey, stationId, Date.now());
    return { favorite: true, count: Number(currentCnt) + 1 };
  }

  listFavorites(userKey: string): RadioStation[] {
    const rows = this.db
      .prepare(
        `SELECT s.* FROM radio_favorites f
         INNER JOIN radio_stations s ON s.id = f.station_id
         WHERE f.user_key = ?
         ORDER BY f.created_at DESC`
      )
      .all(userKey) as Record<string, unknown>[];
    const favSet = new Set(rows.map((r) => String(r.id)));
    return rows.map((r) => this.mapStationRow(r, favSet));
  }

  // ===================== LISTES PERSONNALISÉES (PREMIUM) =====================

  listPlaylists(userId: string): RadioPlaylist[] {
    const rows = this.db
      .prepare('SELECT * FROM radio_playlists WHERE user_id = ? ORDER BY updated_at DESC')
      .all(userId) as Record<string, unknown>[];

    return rows.map((r) => {
      const id = String(r.id);
      const countRow = this.db
        .prepare('SELECT COUNT(*) AS cnt FROM radio_playlist_items WHERE playlist_id = ?')
        .get(id) as { cnt: number };
      const logoRows = this.db
        .prepare(
          `SELECT s.logo_url FROM radio_playlist_items pi
           INNER JOIN radio_stations s ON s.id = pi.station_id
           WHERE pi.playlist_id = ? AND s.logo_url IS NOT NULL
           ORDER BY pi.position ASC LIMIT 4`
        )
        .all(id) as { logo_url: string }[];
      return {
        id,
        userId: String(r.user_id),
        name: String(r.name),
        description: String(r.description ?? ''),
        createdAt: Number(r.created_at),
        updatedAt: Number(r.updated_at),
        itemsCount: Number(countRow.cnt ?? 0),
        coverLogos: logoRows.map((l) => l.logo_url),
      };
    });
  }

  createPlaylist(userId: string, name: string, description = ''): RadioPlaylist {
    if (this.getUserPlan(userId) !== 'premium') {
      throw new Error('La création de listes de radios personnalisées est réservée à l’offre Premium.');
    }
    const cleanName = name.trim();
    if (!cleanName) throw new Error('Le nom de la liste est requis.');
    const id = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare(
        'INSERT INTO radio_playlists (id, user_id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(id, userId, cleanName, description.trim(), now, now);
    return this.listPlaylists(userId).find((p) => p.id === id)!;
  }

  deletePlaylist(userId: string, playlistId: string): void {
    this.db
      .prepare('DELETE FROM radio_playlists WHERE id = ? AND user_id = ?')
      .run(playlistId, userId);
  }

  getPlaylistStations(userId: string, playlistId: string): RadioStation[] {
    const owned = this.db
      .prepare('SELECT id FROM radio_playlists WHERE id = ? AND user_id = ?')
      .get(playlistId, userId);
    if (!owned) throw new Error('Liste introuvable.');
    const rows = this.db
      .prepare(
        `SELECT s.* FROM radio_playlist_items pi
         INNER JOIN radio_stations s ON s.id = pi.station_id
         WHERE pi.playlist_id = ?
         ORDER BY pi.position ASC, pi.added_at DESC`
      )
      .all(playlistId) as Record<string, unknown>[];
    const favSet = this.getFavoriteIdSet(userId);
    return rows.map((r) => this.mapStationRow(r, favSet));
  }

  addStationToPlaylist(userId: string, playlistId: string, stationId: string): void {
    if (this.getUserPlan(userId) !== 'premium') {
      throw new Error('Les listes personnalisées sont réservées à l’offre Premium.');
    }
    const owned = this.db
      .prepare('SELECT id FROM radio_playlists WHERE id = ? AND user_id = ?')
      .get(playlistId, userId);
    if (!owned) throw new Error('Liste introuvable.');
    const maxRow = this.db
      .prepare('SELECT COALESCE(MAX(position), -1) AS mp FROM radio_playlist_items WHERE playlist_id = ?')
      .get(playlistId) as { mp: number };
    this.db
      .prepare(
        'INSERT OR IGNORE INTO radio_playlist_items (playlist_id, station_id, position, added_at) VALUES (?, ?, ?, ?)'
      )
      .run(playlistId, stationId, Number(maxRow.mp) + 1, Date.now());
    this.db
      .prepare('UPDATE radio_playlists SET updated_at = ? WHERE id = ?')
      .run(Date.now(), playlistId);
  }

  removeStationFromPlaylist(userId: string, playlistId: string, stationId: string): void {
    const owned = this.db
      .prepare('SELECT id FROM radio_playlists WHERE id = ? AND user_id = ?')
      .get(playlistId, userId);
    if (!owned) throw new Error('Liste introuvable.');
    this.db
      .prepare('DELETE FROM radio_playlist_items WHERE playlist_id = ? AND station_id = ?')
      .run(playlistId, stationId);
  }

  // ===================== HISTORIQUE D'ÉCOUTE =====================

  recordPlay(userKey: string, stationId: string, listenedSec = 0): string {
    const station = this.getStationById(stationId);
    if (!station) throw new Error('Station introuvable.');
    const id = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare('UPDATE radio_stations SET play_count = play_count + 1 WHERE id = ?')
      .run(stationId);
    this.db
      .prepare('INSERT INTO radio_history (id, user_key, station_id, played_at, listened_sec) VALUES (?, ?, ?, ?, ?)')
      .run(id, userKey, stationId, now, Math.max(0, Math.round(listenedSec)));
    return id;
  }

  listHistory(userKey: string, limit = 80): RadioHistoryEntry[] {
    const safeLimit = Math.min(300, Math.max(1, limit));
    const rows = this.db
      .prepare(
        `SELECT h.id, h.user_key, h.station_id, h.played_at, h.listened_sec
         FROM radio_history h
         INNER JOIN radio_stations s ON s.id = h.station_id
         WHERE h.user_key = ?
         ORDER BY h.played_at DESC
         LIMIT ?`
      )
      .all(userKey, safeLimit) as Record<string, unknown>[];
    const favSet = this.getFavoriteIdSet(userKey);
    return rows.map((r) => {
      const sRow = this.db
        .prepare('SELECT * FROM radio_stations WHERE id = ?')
        .get(String(r.station_id)) as Record<string, unknown> | undefined;
      return {
        id: String(r.id),
        userKey: String(r.user_key),
        stationId: String(r.station_id),
        playedAt: Number(r.played_at),
        listenedSec: Number(r.listened_sec ?? 0),
        station: sRow ? this.mapStationRow(sRow, favSet) : undefined,
      };
    });
  }

  getHistoryStats(userKey: string): RadioHistoryStats {
    const summary = this.db
      .prepare(
        'SELECT COUNT(*) AS cnt, COALESCE(SUM(listened_sec), 0) AS total_sec FROM radio_history WHERE user_key = ?'
      )
      .get(userKey) as { cnt: number; total_sec: number };

    const topStationRows = this.db
      .prepare(
        `SELECT station_id, COUNT(*) AS cnt, COALESCE(SUM(listened_sec), 0) AS total_sec
         FROM radio_history
         WHERE user_key = ?
         GROUP BY station_id
         ORDER BY cnt DESC
         LIMIT 5`
      )
      .all(userKey) as { station_id: string; cnt: number; total_sec: number }[];

    const topCatRows = this.db
      .prepare(
        `SELECT s.category, COUNT(*) AS cnt
         FROM radio_history h
         INNER JOIN radio_stations s ON s.id = h.station_id
         WHERE h.user_key = ?
         GROUP BY s.category
         ORDER BY cnt DESC
         LIMIT 5`
      )
      .all(userKey) as { category: string; cnt: number }[];

    const topCountryRows = this.db
      .prepare(
        `SELECT s.country, COUNT(*) AS cnt
         FROM radio_history h
         INNER JOIN radio_stations s ON s.id = h.station_id
         WHERE h.user_key = ?
         GROUP BY s.country
         ORDER BY cnt DESC
         LIMIT 5`
      )
      .all(userKey) as { country: string; cnt: number }[];

    const favSet = this.getFavoriteIdSet(userKey);
    const topStations = topStationRows
      .map((r) => {
        const stRow = this.db
          .prepare('SELECT * FROM radio_stations WHERE id = ?')
          .get(r.station_id) as Record<string, unknown> | undefined;
        if (!stRow) return null;
        return {
          station: this.mapStationRow(stRow, favSet),
          count: Number(r.cnt),
          totalSec: Number(r.total_sec),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return {
      totalSessions: Number(summary.cnt ?? 0),
      totalListenedSec: Number(summary.total_sec ?? 0),
      topStations,
      topCategories: topCatRows.map((r) => ({ category: r.category, count: Number(r.cnt) })),
      topCountries: topCountryRows.map((r) => ({ country: r.country, count: Number(r.cnt) })),
    };
  }

  clearHistory(userKey: string): void {
    this.db.prepare('DELETE FROM radio_history WHERE user_key = ?').run(userKey);
  }

  // ===================== STATISTIQUES ADMIN =====================

  getAdminStats(): RadioAdminStats {
    const counts = this.db
      .prepare(`
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active,
          SUM(CASE WHEN status = 'inactive' THEN 1 ELSE 0 END) AS inactive,
          SUM(CASE WHEN status = 'to_verify' THEN 1 ELSE 0 END) AS to_verify,
          COALESCE(SUM(play_count), 0) AS plays,
          COUNT(DISTINCT LOWER(country)) AS countries,
          COUNT(DISTINCT continent) AS continents,
          COUNT(DISTINCT category) AS categories
        FROM radio_stations
      `)
      .get() as Record<string, number>;

    const pendingRow = this.db
      .prepare("SELECT COUNT(*) AS cnt FROM radio_submissions WHERE status = 'pending'")
      .get() as { cnt: number };

    const topCountries = this.db
      .prepare('SELECT country, COUNT(*) AS cnt FROM radio_stations GROUP BY country ORDER BY cnt DESC LIMIT 10')
      .all() as { country: string; cnt: number }[];

    const topCategories = this.db
      .prepare('SELECT category, COUNT(*) AS cnt FROM radio_stations GROUP BY category ORDER BY cnt DESC LIMIT 10')
      .all() as { category: string; cnt: number }[];

    return {
      totalStations: Number(counts.total ?? 0),
      activeStations: Number(counts.active ?? 0),
      inactiveStations: Number(counts.inactive ?? 0),
      toVerifyStations: Number(counts.to_verify ?? 0),
      pendingSubmissions: Number(pendingRow.cnt ?? 0),
      duplicateGroups: this.detectDuplicates().length,
      totalPlays: Number(counts.plays ?? 0),
      countriesCount: Number(counts.countries ?? 0),
      continentsCount: Number(counts.continents ?? 0),
      categoriesUsed: Number(counts.categories ?? 0),
      topCountries: topCountries.map((r) => ({ country: r.country, count: Number(r.cnt) })),
      topCategories: topCategories.map((r) => ({ category: r.category, count: Number(r.cnt) })),
    };
  }
}
