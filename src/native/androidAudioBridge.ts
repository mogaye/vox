import type {
  AudioCategory,
  AudioTrack,
  AuthorizedFolder,
  FilterState,
  PlayHistoryEntry,
  ScanProgress,
  SearchResult,
  SortState,
  StorageStats,
} from '../types/audio';

export interface NativeAndroidAudioItem {
  id: string;
  uri: string;
  streamUrl?: string;
  path: string;
  fileName: string;
  folderName: string;
  folderPath: string;
  title?: string | null;
  artist?: string | null;
  album?: string | null;
  durationMs?: number | null;
  sizeBytes?: number | null;
  mimeType?: string | null;
  dateAddedSec?: number | null;
  dateModifiedSec?: number | null;
}

export interface VoxAndroidAudioBridge {
  hasPermission: () => Promise<{ granted: boolean }>;
  requestPermission: () => Promise<{ granted: boolean }>;
  scanDeviceAudios: () => Promise<{ tracks: NativeAndroidAudioItem[] }>;
}

declare global {
  interface Window {
    VoxAndroidAudio?: VoxAndroidAudioBridge;
    Capacitor?: {
      Plugins?: {
        VoxAudio?: VoxAndroidAudioBridge;
      };
      isNativePlatform?: () => boolean;
      convertFileSrc?: (path: string) => string;
    };
  }
}

const FAVS_KEY = 'vox_native_favs';
const LATER_KEY = 'vox_native_later';
const STATS_KEY = 'vox_native_playstats';

const nativeStreamUrls = new Map<string, string>();
let cachedTracks: AudioTrack[] = [];
let cachedFolders: AuthorizedFolder[] = [];
let lastScanAt: number | null = null;

function getBridge(): VoxAndroidAudioBridge | null {
  if (typeof window === 'undefined') return null;
  if (window.VoxAndroidAudio) return window.VoxAndroidAudio;
  if (window.Capacitor?.Plugins?.VoxAudio) return window.Capacitor.Plugins.VoxAudio;
  return null;
}

export function isAndroidNativeAudioAvailable(): boolean {
  return getBridge() !== null;
}

export function getNativeTrackStreamUrl(trackId: string): string | null {
  return nativeStreamUrls.get(trackId) ?? null;
}

function readSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function writeSet(key: string, set: Set<string>): void {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {
    // ignore storage quota errors
  }
}

type PlayStatsMap = Record<string, { playCount: number; lastPlayedAt: number; resumeSec: number }>;

function readPlayStats(): PlayStatsMap {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    return raw ? (JSON.parse(raw) as PlayStatsMap) : {};
  } catch {
    return {};
  }
}

function writePlayStats(map: PlayStatsMap): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function inferCategory(item: NativeAndroidAudioItem): AudioCategory {
  const hay = `${item.folderPath} ${item.folderName} ${item.fileName} ${item.title ?? ''}`.toLowerCase();
  if (/record|voix|voice|memo|dict|call|appel|whatsapp audio|telegram/.test(hay)) return 'voice';
  if (/podcast|emission|radio|interview/.test(hay)) return 'podcast';
  if (/cours|course|lecture|lesson|conf|formation/.test(hay)) return 'learning';
  if (/book|livre|audiobook|quran|coran|recit/.test(hay)) return 'books';
  if (/ringtone|notif|alarm|sfx|sound/.test(hay)) return 'sfx';
  return 'music';
}

function mapNativeItem(item: NativeAndroidAudioItem, favs: Set<string>, later: Set<string>, stats: PlayStatsMap): AudioTrack {
  const id = `android-${item.id}`;
  const playableUrl =
    item.streamUrl ||
    (typeof window !== 'undefined' && window.Capacitor?.convertFileSrc && item.path
      ? window.Capacitor.convertFileSrc(item.path)
      : item.uri);
  nativeStreamUrls.set(id, playableUrl);

  const dotIdx = item.fileName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? item.fileName.slice(dotIdx).toLowerCase() : '.mp3';
  const baseName = dotIdx > 0 ? item.fileName.slice(0, dotIdx) : item.fileName;
  const st = stats[id];
  const now = Date.now();
  const durSec = typeof item.durationMs === 'number' && item.durationMs > 0 ? item.durationMs / 1000 : null;
  const category = inferCategory(item);

  return {
    id,
    path: item.path || item.uri,
    fileName: item.fileName,
    folderPath: item.folderPath || item.folderName || 'Appareil',
    authorizedRootId: item.folderPath || 'android-media-store',
    extension: ext,
    format: ext.replace('.', '').toUpperCase() || 'AUDIO',
    sizeBytes: item.sizeBytes ?? 0,
    durationSec: durSec,
    bitrate: null,
    sampleRate: null,
    channels: null,
    codec: item.mimeType ?? null,
    contentHash: null,
    createdAtFs: (item.dateAddedSec ?? Math.floor(now / 1000)) * 1000,
    modifiedAtFs: (item.dateModifiedSec ?? Math.floor(now / 1000)) * 1000,
    addedAt: (item.dateAddedSec ?? Math.floor(now / 1000)) * 1000,
    lastPlayedAt: st?.lastPlayedAt ?? null,
    playCount: st?.playCount ?? 0,
    resumePositionSec: st?.resumeSec ?? 0,
    playState: st?.playCount ? 'played' : 'unplayed',
    isFavorite: favs.has(id),
    listenLater: later.has(id),
    isMissing: false,
    tagTitle: item.title || baseName,
    tagArtist: item.artist && item.artist !== '<unknown>' ? item.artist : null,
    tagAlbum: item.album && item.album !== '<unknown>' ? item.album : null,
    tagGenre: null,
    tagYear: null,
    tagComment: null,
    artworkPath: null,
    hasMetadata: Boolean(item.title || item.artist || item.album),
    detectedLanguage: null,
    category,
    subcategory: category === 'music' ? 'other_music' : 'to_identify',
    classificationConfidence: 0.75,
    classificationSource: 'heuristic',
    classificationReason: 'Détecté automatiquement via MediaStore Android',
    acousticProfile: null,
    transcriptStatus: 'none',
    transcriptLanguage: null,
    transcriptError: null,
    transcriptPreview: null,
  };
}

export async function scanAndroidMediaStore(force = false): Promise<ScanProgress> {
  const bridge = getBridge();
  const now = Date.now();
  if (!bridge) {
    return {
      status: 'idle',
      detectedCount: 0,
      analyzedCount: 0,
      classifiedCount: 0,
      newCount: 0,
      updatedCount: 0,
      duplicateCount: 0,
      missingCount: 0,
      errorCount: 0,
      currentFile: null,
      errors: [],
      startedAt: null,
      finishedAt: null,
    };
  }

  if (!force && cachedTracks.length > 0 && lastScanAt && now - lastScanAt < 15_000) {
    return {
      status: 'completed',
      detectedCount: cachedTracks.length,
      analyzedCount: cachedTracks.length,
      classifiedCount: cachedTracks.length,
      newCount: 0,
      updatedCount: 0,
      duplicateCount: 0,
      missingCount: 0,
      errorCount: 0,
      currentFile: null,
      errors: [],
      startedAt: lastScanAt,
      finishedAt: lastScanAt,
    };
  }

  const perm = await bridge.hasPermission().catch(() => ({ granted: false }));
  if (!perm.granted) {
    const requested = await bridge.requestPermission().catch(() => ({ granted: false }));
    if (!requested.granted) {
      return {
        status: 'error',
        detectedCount: 0,
        analyzedCount: 0,
        classifiedCount: 0,
        newCount: 0,
        updatedCount: 0,
        duplicateCount: 0,
        missingCount: 0,
        errorCount: 1,
        currentFile: null,
        errors: [{ path: 'MediaStore', message: 'Autorisation Musique et audio refusée sur l’appareil.' }],
        startedAt: now,
        finishedAt: Date.now(),
      };
    }
  }

  const res = await bridge.scanDeviceAudios();
  const favs = readSet(FAVS_KEY);
  const later = readSet(LATER_KEY);
  const stats = readPlayStats();
  const tracks = (res.tracks ?? []).map((item) => mapNativeItem(item, favs, later, stats));

  const folderMap = new Map<string, AuthorizedFolder>();
  for (const t of tracks) {
    const existing = folderMap.get(t.folderPath);
    if (existing) {
      existing.trackCount = (existing.trackCount ?? 0) + 1;
    } else {
      const parts = t.folderPath.split('/').filter(Boolean);
      folderMap.set(t.folderPath, {
        id: t.folderPath,
        path: t.folderPath,
        name: parts[parts.length - 1] || 'Appareil',
        addedAt: now,
        lastScanAt: now,
        enabled: true,
        existsOnDisk: true,
        trackCount: 1,
      });
    }
  }

  cachedTracks = tracks;
  cachedFolders = Array.from(folderMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  lastScanAt = Date.now();

  return {
    status: 'completed',
    detectedCount: tracks.length,
    analyzedCount: tracks.length,
    classifiedCount: tracks.length,
    newCount: tracks.length,
    updatedCount: 0,
    duplicateCount: 0,
    missingCount: 0,
    errorCount: 0,
    currentFile: null,
    errors: [],
    startedAt: now,
    finishedAt: lastScanAt,
  };
}

export async function getAndroidTracks(): Promise<AudioTrack[]> {
  if (cachedTracks.length === 0) {
    await scanAndroidMediaStore(true);
  }
  return cachedTracks;
}

export async function getAndroidFolders(): Promise<AuthorizedFolder[]> {
  if (cachedFolders.length === 0) {
    await scanAndroidMediaStore(true);
  }
  return cachedFolders;
}

export async function queryAndroidTracks(filters: FilterState, sort: SortState): Promise<SearchResult> {
  const all = await getAndroidTracks();
  const q = filters.searchQuery.trim().toLowerCase();

  let list = all.filter((t) => {
    if (filters.categories.length > 0 && !filters.categories.includes(t.category)) return false;
    if (filters.onlyFavorites && !t.isFavorite) return false;
    if (filters.playStates.length > 0 && !filters.playStates.includes(t.playState)) return false;
    if (filters.folderPaths.length > 0 && !filters.folderPaths.includes(t.folderPath)) return false;
    if (q) {
      const hay = `${t.tagTitle ?? ''} ${t.tagArtist ?? ''} ${t.tagAlbum ?? ''} ${t.fileName} ${t.folderPath}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const dir = sort.direction === 'asc' ? 1 : -1;
  list = [...list].sort((a, b) => {
    switch (sort.field) {
      case 'title':
        return ((a.tagTitle ?? a.fileName).localeCompare(b.tagTitle ?? b.fileName)) * dir;
      case 'durationSec':
        return (((a.durationSec ?? 0) - (b.durationSec ?? 0)) * dir);
      case 'sizeBytes':
        return (a.sizeBytes - b.sizeBytes) * dir;
      case 'playCount':
        return (a.playCount - b.playCount) * dir;
      case 'lastPlayedAt':
        return (((a.lastPlayedAt ?? 0) - (b.lastPlayedAt ?? 0)) * dir);
      default:
        return (a.addedAt - b.addedAt) * dir;
    }
  });

  return {
    tracks: list,
    matchedTranscriptSnippets: {},
    interpretedFiltersSummary: null,
  };
}

export function toggleAndroidFavorite(trackId: string): boolean {
  const favs = readSet(FAVS_KEY);
  const next = !favs.has(trackId);
  if (next) favs.add(trackId);
  else favs.delete(trackId);
  writeSet(FAVS_KEY, favs);
  cachedTracks = cachedTracks.map((t) => (t.id === trackId ? { ...t, isFavorite: next } : t));
  return next;
}

export function toggleAndroidListenLater(trackId: string): boolean {
  const later = readSet(LATER_KEY);
  const next = !later.has(trackId);
  if (next) later.add(trackId);
  else later.delete(trackId);
  writeSet(LATER_KEY, later);
  cachedTracks = cachedTracks.map((t) => (t.id === trackId ? { ...t, listenLater: next } : t));
  return next;
}

export function recordAndroidPlayStart(trackId: string): void {
  const map = readPlayStats();
  const prev = map[trackId] ?? { playCount: 0, lastPlayedAt: 0, resumeSec: 0 };
  const updated = { playCount: prev.playCount + 1, lastPlayedAt: Date.now(), resumeSec: prev.resumeSec };
  map[trackId] = updated;
  writePlayStats(map);
  cachedTracks = cachedTracks.map((t) =>
    t.id === trackId
      ? { ...t, playCount: updated.playCount, lastPlayedAt: updated.lastPlayedAt, playState: 'played' }
      : t
  );
}

export function updateAndroidPlaybackProgress(trackId: string, positionSec: number): void {
  const map = readPlayStats();
  const prev = map[trackId] ?? { playCount: 0, lastPlayedAt: Date.now(), resumeSec: 0 };
  map[trackId] = { ...prev, resumeSec: positionSec };
  writePlayStats(map);
}

export function getAndroidPlayHistory(limit = 50): PlayHistoryEntry[] {
  const stats = readPlayStats();
  return cachedTracks
    .filter((t) => Boolean(stats[t.id]?.lastPlayedAt))
    .sort((a, b) => (stats[b.id]?.lastPlayedAt ?? 0) - (stats[a.id]?.lastPlayedAt ?? 0))
    .slice(0, limit)
    .map((t, i) => ({
      id: `${t.id}-${i}`,
      trackId: t.id,
      playedAt: stats[t.id].lastPlayedAt,
      listenedSec: stats[t.id].resumeSec ?? 0,
      track: t,
    }));
}

export function clearAndroidPlayHistory(): void {
  writePlayStats({});
  cachedTracks = cachedTracks.map((t) => ({ ...t, playCount: 0, lastPlayedAt: null, resumePositionSec: 0, playState: 'unplayed' }));
}

export async function getAndroidStorageStats(): Promise<StorageStats> {
  const tracks = await getAndroidTracks();
  const formatMap = new Map<string, { count: number; sizeBytes: number }>();
  const catMap = new Map<AudioCategory, { count: number; durationSec: number }>();
  let totalSizeBytes = 0;
  let totalDurationSec = 0;

  for (const t of tracks) {
    totalSizeBytes += t.sizeBytes;
    totalDurationSec += t.durationSec ?? 0;
    const f = formatMap.get(t.format) ?? { count: 0, sizeBytes: 0 };
    f.count += 1;
    f.sizeBytes += t.sizeBytes;
    formatMap.set(t.format, f);

    const c = catMap.get(t.category) ?? { count: 0, durationSec: 0 };
    c.count += 1;
    c.durationSec += t.durationSec ?? 0;
    catMap.set(t.category, c);
  }

  return {
    totalFiles: tracks.length,
    missingFiles: 0,
    totalSizeBytes,
    totalDurationSec,
    cacheSizeBytes: 0,
    whisperModelSizeBytes: 0,
    duplicateGroupCount: 0,
    duplicateWastedBytes: 0,
    formatBreakdown: Array.from(formatMap.entries()).map(([format, v]) => ({ format, ...v })),
    categoryBreakdown: Array.from(catMap.entries()).map(([category, v]) => ({ category, ...v })),
  };
}
