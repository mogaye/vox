import type { AudioTrack, FilterState, Playlist, SmartPlaylistKey } from '../../src/types/audio.js';
import { LibraryDatabase } from './database.js';
import { applyFilters } from './searchEngine.js';

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export function getTracksForSmartPlaylist(key: SmartPlaylistKey, allTracks: AudioTrack[]): AudioTrack[] {
  const now = Date.now();
  switch (key) {
    case 'all':
      return allTracks;
    case 'music':
      return allTracks.filter((t) => t.category === 'music');
    case 'podcasts':
      return allTracks.filter((t) => t.category === 'podcast');
    case 'voice_notes':
      return allTracks.filter((t) => t.category === 'voice');
    case 'conferences':
      return allTracks.filter(
        (t) => t.subcategory === 'conference' || (t.category === 'learning' && /conf[eé]rence|talk|keynote/i.test(t.fileName))
      );
    case 'courses':
      return allTracks.filter((t) => t.category === 'learning' && t.subcategory !== 'conference');
    case 'audiobooks':
      return allTracks.filter(
        (t) => t.subcategory === 'audiobook' || (t.category === 'books' && (t.durationSec ?? 0) >= 1200)
      );
    case 'recitations':
      return allTracks.filter((t) => t.category === 'books' && t.subcategory !== 'audiobook');
    case 'recent_recordings':
      return allTracks
        .filter((t) => t.category === 'voice' && now - Math.max(t.addedAt, t.modifiedAtFs) <= FOURTEEN_DAYS_MS)
        .sort((a, b) => b.modifiedAtFs - a.modifiedAtFs);
    case 'recently_added':
      return [...allTracks].sort((a, b) => b.addedAt - a.addedAt).slice(0, 60);
    case 'most_played':
      return allTracks.filter((t) => t.playCount > 0).sort((a, b) => b.playCount - a.playCount);
    case 'favorites':
      return allTracks.filter((t) => t.isFavorite);
    case 'listen_later':
      return allTracks.filter((t) => t.listenLater);
    case 'unclassified':
      return allTracks.filter((t) => t.category === 'unclassified');
    default:
      return [];
  }
}

export function buildPlaylistList(db: LibraryDatabase): Playlist[] {
  const allTracks = db.getAllTracks(false);
  const trackMap = new Map<string, AudioTrack>();
  for (const t of allTracks) trackMap.set(t.id, t);

  const rawPlaylists = db.listRawPlaylists();
  return rawPlaylists.map((p) => {
    let tracks: AudioTrack[] = [];
    let filterRule: FilterState | null = null;

    if (p.kind === 'smart' && p.smartKey) {
      tracks = getTracksForSmartPlaylist(p.smartKey, allTracks);
    } else if (p.kind === 'filtered' && p.filterRuleJson) {
      try {
        filterRule = JSON.parse(p.filterRuleJson) as FilterState;
        tracks = applyFilters(allTracks, filterRule, {});
      } catch {
        tracks = [];
      }
    } else if (p.kind === 'custom') {
      const ids = db.getCustomPlaylistTrackIds(p.id);
      tracks = ids.map((id) => trackMap.get(id)).filter((t): t is AudioTrack => Boolean(t));
    }

    const totalDurationSec = tracks.reduce((sum, t) => sum + (t.durationSec ?? 0), 0);
    const coverArtworks: string[] = [];
    for (const t of tracks) {
      if (t.artworkPath && !coverArtworks.includes(t.artworkPath)) {
        coverArtworks.push(t.artworkPath);
        if (coverArtworks.length >= 4) break;
      }
    }

    return {
      id: p.id,
      name: p.name,
      description: p.description,
      kind: p.kind,
      smartKey: p.smartKey,
      filterRule,
      isFavorite: p.isFavorite,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      trackCount: tracks.length,
      totalDurationSec,
      coverArtworks,
    };
  });
}

export function getPlaylistTracks(db: LibraryDatabase, playlistId: string): AudioTrack[] {
  const allTracks = db.getAllTracks(false);
  const trackMap = new Map<string, AudioTrack>();
  for (const t of allTracks) trackMap.set(t.id, t);

  const p = db.listRawPlaylists().find((item) => item.id === playlistId);
  if (!p) return [];

  if (p.kind === 'smart' && p.smartKey) {
    return getTracksForSmartPlaylist(p.smartKey, allTracks);
  }
  if (p.kind === 'filtered' && p.filterRuleJson) {
    try {
      const rule = JSON.parse(p.filterRuleJson) as FilterState;
      return applyFilters(allTracks, rule, {});
    } catch {
      return [];
    }
  }
  const ids = db.getCustomPlaylistTrackIds(p.id);
  return ids.map((id) => trackMap.get(id)).filter((t): t is AudioTrack => Boolean(t));
}
