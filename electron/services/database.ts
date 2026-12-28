import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AcousticProfile,
  AppSettings,
  AudioCategory,
  AudioSubcategory,
  AudioTrack,
  AuthorizedFolder,
  ClassificationSource,
  DuplicateGroup,
  PlayHistoryEntry,
  PlayState,
  Playlist,
  ScanErrorItem,
  SmartPlaylistKey,
  TranscriptSegment,
  TranscriptStatus,
} from '../../src/types/audio.js';

export const DEFAULT_SETTINGS: AppSettings = {
  onboardingCompleted: false,
  autoScanOnStart: true,
  analyzeAcoustics: true,
  whisperModel: 'Xenova/whisper-tiny',
  defaultTranscriptionLanguage: 'auto',
  externalTranscriptionEnabled: false,
  externalApiProvider: 'none',
  externalApiEndpoint: 'https://api.openai.com/v1/audio/transcriptions',
  externalApiKey: '',
  externalApiModel: 'whisper-1',
  playbackVolume: 0.9,
  playbackSpeed: 1,
  shuffle: false,
  repeatMode: 'off',
  subtitleDisplayMode: 'below',
  subtitlesEnabled: true,
  fluidPresetId: 'ocean_waves',
};

interface SmartPlaylistDef {
  key: SmartPlaylistKey;
  name: string;
  description: string;
}

const SMART_PLAYLIST_DEFS: SmartPlaylistDef[] = [
  { key: 'all', name: 'Tous les audios', description: 'Ensemble des fichiers audio disponibles dans la bibliothèque' },
  { key: 'music', name: 'Musiques', description: 'Morceaux musicaux détectés et classés' },
  { key: 'podcasts', name: 'Podcasts', description: 'Podcasts, émissions, interviews et débats' },
  { key: 'voice_notes', name: 'Notes vocales', description: 'Mémos vocaux, messages et dictées personnelles' },
  { key: 'conferences', name: 'Conférences', description: 'Conférences et exposés audio' },
  { key: 'courses', name: 'Cours audio', description: 'Cours, formations, leçons et tutoriels' },
  { key: 'audiobooks', name: 'Livres audio', description: 'Livres audio et lectures longues' },
  { key: 'recitations', name: 'Récitations', description: 'Récitations, poésies et textes lus à voix haute' },
  { key: 'recent_recordings', name: 'Enregistrements récents', description: 'Enregistrements vocaux des 14 derniers jours' },
  { key: 'recently_added', name: 'Derniers fichiers ajoutés', description: 'Nouveaux audios ajoutés récemment' },
  { key: 'most_played', name: 'Audios les plus écoutés', description: 'Fichiers classés par nombre d’écoutes' },
  { key: 'favorites', name: 'Favoris', description: 'Tous vos audios favoris' },
  { key: 'listen_later', name: 'À écouter plus tard', description: 'Audios mis de côté pour plus tard' },
  { key: 'unclassified', name: 'Non classés', description: 'Fichiers en attente d’identification manuelle' },
];

export class LibraryDatabase {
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
    this.ensureSmartPlaylists();
  }

  close(): void {
    this.db.close();
  }

  getConnection(): DatabaseSync {
    return this.db;
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS authorized_folders (
        id TEXT PRIMARY KEY,
        path TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        added_at INTEGER NOT NULL,
        last_scan_at INTEGER,
        enabled INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS tracks (
        id TEXT PRIMARY KEY,
        path TEXT NOT NULL UNIQUE,
        file_name TEXT NOT NULL,
        folder_path TEXT NOT NULL,
        authorized_root_id TEXT NOT NULL,
        extension TEXT NOT NULL,
        format TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        duration_sec REAL,
        bitrate INTEGER,
        sample_rate INTEGER,
        channels INTEGER,
        codec TEXT,
        content_hash TEXT,
        created_at_fs INTEGER NOT NULL,
        modified_at_fs INTEGER NOT NULL,
        added_at INTEGER NOT NULL,
        last_played_at INTEGER,
        play_count INTEGER NOT NULL DEFAULT 0,
        resume_position_sec REAL NOT NULL DEFAULT 0,
        play_state TEXT NOT NULL DEFAULT 'unplayed',
        is_favorite INTEGER NOT NULL DEFAULT 0,
        listen_later INTEGER NOT NULL DEFAULT 0,
        is_missing INTEGER NOT NULL DEFAULT 0,
        tag_title TEXT,
        tag_artist TEXT,
        tag_album TEXT,
        tag_genre TEXT,
        tag_year INTEGER,
        tag_comment TEXT,
        artwork_path TEXT,
        has_metadata INTEGER NOT NULL DEFAULT 0,
        detected_language TEXT,
        category TEXT NOT NULL DEFAULT 'unclassified',
        subcategory TEXT NOT NULL DEFAULT 'to_identify',
        classification_confidence REAL NOT NULL DEFAULT 0,
        classification_source TEXT NOT NULL DEFAULT 'heuristic',
        classification_reason TEXT,
        acoustic_profile_json TEXT,
        transcript_status TEXT NOT NULL DEFAULT 'none',
        transcript_language TEXT,
        transcript_error TEXT,
        transcript_preview TEXT,
        FOREIGN KEY (authorized_root_id) REFERENCES authorized_folders(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_tracks_path ON tracks(path);
      CREATE INDEX IF NOT EXISTS idx_tracks_hash ON tracks(content_hash);
      CREATE INDEX IF NOT EXISTS idx_tracks_category ON tracks(category);
      CREATE INDEX IF NOT EXISTS idx_tracks_added_at ON tracks(added_at);
      CREATE INDEX IF NOT EXISTS idx_tracks_missing ON tracks(is_missing);
      CREATE INDEX IF NOT EXISTS idx_tracks_folder ON tracks(folder_path);

      CREATE TABLE IF NOT EXISTS playlists (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        kind TEXT NOT NULL,
        smart_key TEXT UNIQUE,
        filter_rule_json TEXT,
        is_favorite INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS playlist_items (
        playlist_id TEXT NOT NULL,
        track_id TEXT NOT NULL,
        position INTEGER NOT NULL,
        added_at INTEGER NOT NULL,
        PRIMARY KEY (playlist_id, track_id),
        FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE,
        FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS play_history (
        id TEXT PRIMARY KEY,
        track_id TEXT NOT NULL,
        played_at INTEGER NOT NULL,
        listened_sec REAL NOT NULL DEFAULT 0,
        FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_history_played_at ON play_history(played_at DESC);

      CREATE TABLE IF NOT EXISTS transcript_segments (
        id TEXT PRIMARY KEY,
        track_id TEXT NOT NULL,
        idx INTEGER NOT NULL,
        start_sec REAL NOT NULL,
        end_sec REAL NOT NULL,
        text TEXT NOT NULL,
        language TEXT,
        edited INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_transcript_track ON transcript_segments(track_id, idx);

      CREATE TABLE IF NOT EXISTS scan_checkpoint (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        status TEXT NOT NULL,
        pending_files_json TEXT NOT NULL,
        root_ids_json TEXT NOT NULL,
        detected_count INTEGER NOT NULL,
        analyzed_count INTEGER NOT NULL,
        classified_count INTEGER NOT NULL,
        new_count INTEGER NOT NULL,
        updated_count INTEGER NOT NULL,
        duplicate_count INTEGER NOT NULL,
        missing_count INTEGER NOT NULL,
        errors_json TEXT NOT NULL,
        started_at INTEGER,
        updated_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL
      );
    `);
  }

  private ensureSmartPlaylists(): void {
    const now = Date.now();
    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO playlists (id, name, description, kind, smart_key, filter_rule_json, is_favorite, created_at, updated_at)
      VALUES (?, ?, ?, 'smart', ?, NULL, 0, ?, ?)
    `);
    for (const def of SMART_PLAYLIST_DEFS) {
      stmt.run(`smart_${def.key}`, def.name, def.description, def.key, now, now);
    }
  }

  // ===================== SETTINGS =====================

  getSettings(): AppSettings {
    const rows = this.db.prepare('SELECT key, value_json FROM app_settings').all() as {
      key: string;
      value_json: string;
    }[];
    const result: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    for (const row of rows) {
      try {
        result[row.key] = JSON.parse(row.value_json);
      } catch {
        // ignore invalid json
      }
    }
    return result as unknown as AppSettings;
  }

  updateSettings(partial: Partial<AppSettings>): AppSettings {
    const stmt = this.db.prepare(
      'INSERT INTO app_settings (key, value_json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json'
    );
    for (const [k, v] of Object.entries(partial)) {
      if (v !== undefined) {
        stmt.run(k, JSON.stringify(v));
      }
    }
    return this.getSettings();
  }

  // ===================== AUTHORIZED FOLDERS =====================

  listAuthorizedFolders(): AuthorizedFolder[] {
    const rows = this.db
      .prepare(`
        SELECT f.*, COUNT(t.id) AS track_count
        FROM authorized_folders f
        LEFT JOIN tracks t ON t.authorized_root_id = f.id AND t.is_missing = 0
        GROUP BY f.id
        ORDER BY f.added_at ASC
      `)
      .all() as Record<string, unknown>[];

    return rows.map((r) => ({
      id: String(r.id),
      path: String(r.path),
      name: String(r.name),
      addedAt: Number(r.added_at),
      lastScanAt: r.last_scan_at !== null ? Number(r.last_scan_at) : null,
      enabled: Number(r.enabled) === 1,
      existsOnDisk: fs.existsSync(String(r.path)),
      trackCount: Number(r.track_count ?? 0),
    }));
  }

  addAuthorizedFolder(folderPath: string): AuthorizedFolder {
    const resolved = path.resolve(folderPath);
    const existing = this.db
      .prepare('SELECT * FROM authorized_folders WHERE LOWER(path) = LOWER(?)')
      .get(resolved) as Record<string, unknown> | undefined;
    if (existing) {
      this.db.prepare('UPDATE authorized_folders SET enabled = 1 WHERE id = ?').run(String(existing.id));
      return this.listAuthorizedFolders().find((f) => f.id === String(existing.id))!;
    }
    const id = crypto.randomUUID();
    const name = path.basename(resolved) || resolved;
    const now = Date.now();
    this.db
      .prepare('INSERT INTO authorized_folders (id, path, name, added_at, last_scan_at, enabled) VALUES (?, ?, ?, ?, NULL, 1)')
      .run(id, resolved, name, now);
    return {
      id,
      path: resolved,
      name,
      addedAt: now,
      lastScanAt: null,
      enabled: true,
      existsOnDisk: true,
      trackCount: 0,
    };
  }

  removeAuthorizedFolder(folderId: string): void {
    this.db.prepare('DELETE FROM authorized_folders WHERE id = ?').run(folderId);
  }

  setFolderEnabled(folderId: string, enabled: boolean): void {
    this.db.prepare('UPDATE authorized_folders SET enabled = ? WHERE id = ?').run(enabled ? 1 : 0, folderId);
  }

  markFolderScanned(folderId: string, timestamp: number): void {
    this.db.prepare('UPDATE authorized_folders SET last_scan_at = ? WHERE id = ?').run(timestamp, folderId);
  }

  // ===================== TRACKS =====================

  private mapTrackRow(r: Record<string, unknown>): AudioTrack {
    let acousticProfile: AcousticProfile | null = null;
    if (typeof r.acoustic_profile_json === 'string' && r.acoustic_profile_json.length > 0) {
      try {
        acousticProfile = JSON.parse(r.acoustic_profile_json) as AcousticProfile;
      } catch {
        acousticProfile = null;
      }
    }

    return {
      id: String(r.id),
      path: String(r.path),
      fileName: String(r.file_name),
      folderPath: String(r.folder_path),
      authorizedRootId: String(r.authorized_root_id),
      extension: String(r.extension),
      format: String(r.format),
      sizeBytes: Number(r.size_bytes),
      durationSec: r.duration_sec !== null ? Number(r.duration_sec) : null,
      bitrate: r.bitrate !== null ? Number(r.bitrate) : null,
      sampleRate: r.sample_rate !== null ? Number(r.sample_rate) : null,
      channels: r.channels !== null ? Number(r.channels) : null,
      codec: r.codec !== null ? String(r.codec) : null,
      contentHash: r.content_hash !== null ? String(r.content_hash) : null,
      createdAtFs: Number(r.created_at_fs),
      modifiedAtFs: Number(r.modified_at_fs),
      addedAt: Number(r.added_at),
      lastPlayedAt: r.last_played_at !== null ? Number(r.last_played_at) : null,
      playCount: Number(r.play_count ?? 0),
      resumePositionSec: Number(r.resume_position_sec ?? 0),
      playState: String(r.play_state) as PlayState,
      isFavorite: Number(r.is_favorite) === 1,
      listenLater: Number(r.listen_later) === 1,
      isMissing: Number(r.is_missing) === 1,
      tagTitle: r.tag_title !== null ? String(r.tag_title) : null,
      tagArtist: r.tag_artist !== null ? String(r.tag_artist) : null,
      tagAlbum: r.tag_album !== null ? String(r.tag_album) : null,
      tagGenre: r.tag_genre !== null ? String(r.tag_genre) : null,
      tagYear: r.tag_year !== null ? Number(r.tag_year) : null,
      tagComment: r.tag_comment !== null ? String(r.tag_comment) : null,
      artworkPath: r.artwork_path !== null ? String(r.artwork_path) : null,
      hasMetadata: Number(r.has_metadata) === 1,
      detectedLanguage: r.detected_language !== null ? String(r.detected_language) : null,
      category: String(r.category) as AudioCategory,
      subcategory: String(r.subcategory) as AudioSubcategory,
      classificationConfidence: Number(r.classification_confidence ?? 0),
      classificationSource: String(r.classification_source) as ClassificationSource,
      classificationReason: r.classification_reason !== null ? String(r.classification_reason) : null,
      acousticProfile,
      transcriptStatus: String(r.transcript_status) as TranscriptStatus,
      transcriptLanguage: r.transcript_language !== null ? String(r.transcript_language) : null,
      transcriptError: r.transcript_error !== null ? String(r.transcript_error) : null,
      transcriptPreview: r.transcript_preview !== null ? String(r.transcript_preview) : null,
    };
  }

  getAllTracks(includeMissing = false): AudioTrack[] {
    const rows = (includeMissing
      ? this.db.prepare('SELECT * FROM tracks ORDER BY added_at DESC').all()
      : this.db.prepare('SELECT * FROM tracks WHERE is_missing = 0 ORDER BY added_at DESC').all()) as Record<
      string,
      unknown
    >[];
    return rows.map((r) => this.mapTrackRow(r));
  }

  getTrackById(id: string): AudioTrack | null {
    const row = this.db.prepare('SELECT * FROM tracks WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    return row ? this.mapTrackRow(row) : null;
  }

  getTrackByPath(filePath: string): AudioTrack | null {
    const row = this.db.prepare('SELECT * FROM tracks WHERE path = ?').get(path.resolve(filePath)) as
      | Record<string, unknown>
      | undefined;
    return row ? this.mapTrackRow(row) : null;
  }

  findMissingTrackByHashAndSize(contentHash: string, sizeBytes: number): AudioTrack | null {
    const row = this.db
      .prepare('SELECT * FROM tracks WHERE content_hash = ? AND size_bytes = ? AND is_missing = 1 LIMIT 1')
      .get(contentHash, sizeBytes) as Record<string, unknown> | undefined;
    return row ? this.mapTrackRow(row) : null;
  }

  upsertTrack(track: AudioTrack): void {
    this.db
      .prepare(`
        INSERT INTO tracks (
          id, path, file_name, folder_path, authorized_root_id, extension, format, size_bytes,
          duration_sec, bitrate, sample_rate, channels, codec, content_hash,
          created_at_fs, modified_at_fs, added_at, last_played_at, play_count, resume_position_sec,
          play_state, is_favorite, listen_later, is_missing,
          tag_title, tag_artist, tag_album, tag_genre, tag_year, tag_comment, artwork_path, has_metadata, detected_language,
          category, subcategory, classification_confidence, classification_source, classification_reason, acoustic_profile_json,
          transcript_status, transcript_language, transcript_error, transcript_preview
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?
        )
        ON CONFLICT(id) DO UPDATE SET
          path = excluded.path,
          file_name = excluded.file_name,
          folder_path = excluded.folder_path,
          authorized_root_id = excluded.authorized_root_id,
          extension = excluded.extension,
          format = excluded.format,
          size_bytes = excluded.size_bytes,
          duration_sec = excluded.duration_sec,
          bitrate = excluded.bitrate,
          sample_rate = excluded.sample_rate,
          channels = excluded.channels,
          codec = excluded.codec,
          content_hash = excluded.content_hash,
          created_at_fs = excluded.created_at_fs,
          modified_at_fs = excluded.modified_at_fs,
          is_missing = excluded.is_missing,
          tag_title = excluded.tag_title,
          tag_artist = excluded.tag_artist,
          tag_album = excluded.tag_album,
          tag_genre = excluded.tag_genre,
          tag_year = excluded.tag_year,
          tag_comment = excluded.tag_comment,
          artwork_path = excluded.artwork_path,
          has_metadata = excluded.has_metadata,
          detected_language = COALESCE(excluded.detected_language, tracks.detected_language),
          category = CASE WHEN tracks.classification_source = 'manual' THEN tracks.category ELSE excluded.category END,
          subcategory = CASE WHEN tracks.classification_source = 'manual' THEN tracks.subcategory ELSE excluded.subcategory END,
          classification_confidence = CASE WHEN tracks.classification_source = 'manual' THEN tracks.classification_confidence ELSE excluded.classification_confidence END,
          classification_source = CASE WHEN tracks.classification_source = 'manual' THEN tracks.classification_source ELSE excluded.classification_source END,
          classification_reason = CASE WHEN tracks.classification_source = 'manual' THEN tracks.classification_reason ELSE excluded.classification_reason END,
          acoustic_profile_json = COALESCE(excluded.acoustic_profile_json, tracks.acoustic_profile_json)
      `)
      .run(
        track.id,
        track.path,
        track.fileName,
        track.folderPath,
        track.authorizedRootId,
        track.extension,
        track.format,
        track.sizeBytes,
        track.durationSec,
        track.bitrate,
        track.sampleRate,
        track.channels,
        track.codec,
        track.contentHash,
        track.createdAtFs,
        track.modifiedAtFs,
        track.addedAt,
        track.lastPlayedAt,
        track.playCount,
        track.resumePositionSec,
        track.playState,
        track.isFavorite ? 1 : 0,
        track.listenLater ? 1 : 0,
        track.isMissing ? 1 : 0,
        track.tagTitle,
        track.tagArtist,
        track.tagAlbum,
        track.tagGenre,
        track.tagYear,
        track.tagComment,
        track.artworkPath,
        track.hasMetadata ? 1 : 0,
        track.detectedLanguage,
        track.category,
        track.subcategory,
        track.classificationConfidence,
        track.classificationSource,
        track.classificationReason,
        track.acousticProfile ? JSON.stringify(track.acousticProfile) : null,
        track.transcriptStatus,
        track.transcriptLanguage,
        track.transcriptError,
        track.transcriptPreview
      );
  }

  markTracksMissingExcept(authorizedRootId: string, existingPathsSet: Set<string>): number {
    const rows = this.db
      .prepare('SELECT id, path, is_missing FROM tracks WHERE authorized_root_id = ?')
      .all(authorizedRootId) as { id: string; path: string; is_missing: number }[];
    let missingCount = 0;
    const markMissing = this.db.prepare('UPDATE tracks SET is_missing = 1 WHERE id = ?');
    const markFound = this.db.prepare('UPDATE tracks SET is_missing = 0 WHERE id = ?');
    for (const row of rows) {
      if (!existingPathsSet.has(row.path)) {
        if (row.is_missing === 0) markMissing.run(row.id);
        missingCount++;
      } else if (row.is_missing === 1) {
        markFound.run(row.id);
      }
    }
    return missingCount;
  }

  updateTrackClassification(
    trackId: string,
    category: AudioCategory,
    subcategory: AudioSubcategory,
    source: ClassificationSource,
    confidence: number,
    reason: string | null
  ): void {
    this.db
      .prepare(`
        UPDATE tracks
        SET category = ?, subcategory = ?, classification_source = ?, classification_confidence = ?, classification_reason = ?
        WHERE id = ?
      `)
      .run(category, subcategory, source, confidence, reason, trackId);
  }

  toggleFavorite(trackId: string): boolean {
    const row = this.db.prepare('SELECT is_favorite FROM tracks WHERE id = ?').get(trackId) as
      | { is_favorite: number }
      | undefined;
    if (!row) return false;
    const next = row.is_favorite === 1 ? 0 : 1;
    this.db.prepare('UPDATE tracks SET is_favorite = ? WHERE id = ?').run(next, trackId);
    return next === 1;
  }

  toggleListenLater(trackId: string): boolean {
    const row = this.db.prepare('SELECT listen_later FROM tracks WHERE id = ?').get(trackId) as
      | { listen_later: number }
      | undefined;
    if (!row) return false;
    const next = row.listen_later === 1 ? 0 : 1;
    this.db.prepare('UPDATE tracks SET listen_later = ? WHERE id = ?').run(next, trackId);
    return next === 1;
  }

  updatePlaybackProgress(trackId: string, positionSec: number, durationSec: number | null, markComplete = false): void {
    const track = this.getTrackById(trackId);
    if (!track) return;
    let playState: PlayState = track.playState;
    if (markComplete || (durationSec && durationSec > 0 && positionSec / durationSec >= 0.92)) {
      playState = 'played';
    } else if (positionSec > 2) {
      if (playState !== 'played') playState = 'in_progress';
    }
    this.db
      .prepare('UPDATE tracks SET resume_position_sec = ?, play_state = ? WHERE id = ?')
      .run(markComplete ? 0 : positionSec, playState, trackId);
  }

  recordPlayStart(trackId: string): void {
    const now = Date.now();
    this.db
      .prepare(`
        UPDATE tracks
        SET play_count = play_count + 1,
            last_played_at = ?,
            play_state = CASE WHEN play_state = 'unplayed' THEN 'in_progress' ELSE play_state END
        WHERE id = ?
      `)
      .run(now, trackId);
    this.db
      .prepare('INSERT INTO play_history (id, track_id, played_at, listened_sec) VALUES (?, ?, ?, 0)')
      .run(crypto.randomUUID(), trackId, now);
  }

  removeTrackFromLibrary(trackId: string): void {
    this.db.prepare('DELETE FROM tracks WHERE id = ?').run(trackId);
  }

  renameTrackOnDisk(trackId: string, newPath: string, newFileName: string): void {
    this.db
      .prepare('UPDATE tracks SET path = ?, file_name = ? WHERE id = ?')
      .run(newPath, newFileName, trackId);
  }

  getDuplicateGroups(): DuplicateGroup[] {
    const dupHashes = this.db
      .prepare(`
        SELECT content_hash, size_bytes, COUNT(*) AS cnt
        FROM tracks
        WHERE is_missing = 0 AND content_hash IS NOT NULL
        GROUP BY content_hash, size_bytes
        HAVING cnt > 1
      `)
      .all() as { content_hash: string; size_bytes: number; cnt: number }[];

    return dupHashes.map((d) => {
      const rows = this.db
        .prepare('SELECT * FROM tracks WHERE content_hash = ? AND size_bytes = ? AND is_missing = 0 ORDER BY added_at ASC')
        .all(d.content_hash, d.size_bytes) as Record<string, unknown>[];
      return {
        contentHash: d.content_hash,
        sizeBytes: d.size_bytes,
        tracks: rows.map((r) => this.mapTrackRow(r)),
      };
    });
  }

  // ===================== PLAYLISTS =====================

  listRawPlaylists(): {
    id: string;
    name: string;
    description: string | null;
    kind: 'smart' | 'custom' | 'filtered';
    smartKey: SmartPlaylistKey | null;
    filterRuleJson: string | null;
    isFavorite: boolean;
    createdAt: number;
    updatedAt: number;
  }[] {
    const rows = this.db
      .prepare('SELECT * FROM playlists ORDER BY kind = \'smart\' DESC, is_favorite DESC, updated_at DESC')
      .all() as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      description: r.description !== null ? String(r.description) : null,
      kind: String(r.kind) as 'smart' | 'custom' | 'filtered',
      smartKey: r.smart_key !== null ? (String(r.smart_key) as SmartPlaylistKey) : null,
      filterRuleJson: r.filter_rule_json !== null ? String(r.filter_rule_json) : null,
      isFavorite: Number(r.is_favorite) === 1,
      createdAt: Number(r.created_at),
      updatedAt: Number(r.updated_at),
    }));
  }

  createPlaylist(
    name: string,
    description: string | null,
    kind: 'custom' | 'filtered',
    filterRuleJson: string | null
  ): string {
    const id = crypto.randomUUID();
    const now = Date.now();
    this.db
      .prepare(
        'INSERT INTO playlists (id, name, description, kind, smart_key, filter_rule_json, is_favorite, created_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?, 0, ?, ?)'
      )
      .run(id, name.trim(), description, kind, filterRuleJson, now, now);
    return id;
  }

  renamePlaylist(playlistId: string, newName: string): void {
    this.db
      .prepare('UPDATE playlists SET name = ?, updated_at = ? WHERE id = ? AND kind != \'smart\'')
      .run(newName.trim(), Date.now(), playlistId);
  }

  deletePlaylist(playlistId: string): void {
    this.db.prepare('DELETE FROM playlists WHERE id = ? AND kind != \'smart\'').run(playlistId);
  }

  togglePlaylistFavorite(playlistId: string): boolean {
    const row = this.db.prepare('SELECT is_favorite FROM playlists WHERE id = ?').get(playlistId) as
      | { is_favorite: number }
      | undefined;
    if (!row) return false;
    const next = row.is_favorite === 1 ? 0 : 1;
    this.db.prepare('UPDATE playlists SET is_favorite = ?, updated_at = ? WHERE id = ?').run(next, Date.now(), playlistId);
    return next === 1;
  }

  getCustomPlaylistTrackIds(playlistId: string): string[] {
    const rows = this.db
      .prepare('SELECT track_id FROM playlist_items WHERE playlist_id = ? ORDER BY position ASC, added_at ASC')
      .all(playlistId) as { track_id: string }[];
    return rows.map((r) => r.track_id);
  }

  addTracksToPlaylist(playlistId: string, trackIds: string[]): void {
    const maxRow = this.db
      .prepare('SELECT COALESCE(MAX(position), -1) AS max_pos FROM playlist_items WHERE playlist_id = ?')
      .get(playlistId) as { max_pos: number };
    let pos = maxRow.max_pos + 1;
    const now = Date.now();
    const stmt = this.db.prepare(
      'INSERT OR IGNORE INTO playlist_items (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)'
    );
    for (const trackId of trackIds) {
      stmt.run(playlistId, trackId, pos++, now);
    }
    this.db.prepare('UPDATE playlists SET updated_at = ? WHERE id = ?').run(now, playlistId);
  }

  removeTrackFromPlaylist(playlistId: string, trackId: string): void {
    this.db.prepare('DELETE FROM playlist_items WHERE playlist_id = ? AND track_id = ?').run(playlistId, trackId);
    this.db.prepare('UPDATE playlists SET updated_at = ? WHERE id = ?').run(Date.now(), playlistId);
  }

  reorderPlaylistTracks(playlistId: string, orderedTrackIds: string[]): void {
    const stmt = this.db.prepare('UPDATE playlist_items SET position = ? WHERE playlist_id = ? AND track_id = ?');
    orderedTrackIds.forEach((trackId, idx) => {
      stmt.run(idx, playlistId, trackId);
    });
    this.db.prepare('UPDATE playlists SET updated_at = ? WHERE id = ?').run(Date.now(), playlistId);
  }

  // ===================== HISTORY =====================

  getPlayHistory(limit = 100): PlayHistoryEntry[] {
    const rows = this.db
      .prepare(`
        SELECT h.id, h.track_id, h.played_at, h.listened_sec
        FROM play_history h
        INNER JOIN tracks t ON t.id = h.track_id
        WHERE t.is_missing = 0
        ORDER BY h.played_at DESC
        LIMIT ?
      `)
      .all(limit) as { id: string; track_id: string; played_at: number; listened_sec: number }[];
    return rows.map((r) => ({
      id: r.id,
      trackId: r.track_id,
      playedAt: r.played_at,
      listenedSec: r.listened_sec,
      track: this.getTrackById(r.track_id) ?? undefined,
    }));
  }

  clearPlayHistory(): void {
    this.db.prepare('DELETE FROM play_history').run();
  }

  // ===================== TRANSCRIPTS =====================

  setTrackTranscriptState(
    trackId: string,
    status: TranscriptStatus,
    language: string | null,
    error: string | null,
    preview: string | null
  ): void {
    this.db
      .prepare(`
        UPDATE tracks
        SET transcript_status = ?,
            transcript_language = COALESCE(?, transcript_language),
            transcript_error = ?,
            transcript_preview = COALESCE(?, transcript_preview),
            detected_language = COALESCE(?, detected_language)
        WHERE id = ?
      `)
      .run(status, language, error, preview, language, trackId);
  }

  replaceTranscriptSegments(
    trackId: string,
    segments: Omit<TranscriptSegment, 'id' | 'trackId'>[]
  ): TranscriptSegment[] {
    this.db.prepare('DELETE FROM transcript_segments WHERE track_id = ?').run(trackId);
    const stmt = this.db.prepare(`
      INSERT INTO transcript_segments (id, track_id, idx, start_sec, end_sec, text, language, edited)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const created: TranscriptSegment[] = [];
    for (const seg of segments) {
      const id = crypto.randomUUID();
      stmt.run(id, trackId, seg.idx, seg.startSec, seg.endSec, seg.text, seg.language, seg.edited ? 1 : 0);
      created.push({ id, trackId, ...seg });
    }
    const preview = segments
      .map((s) => s.text.trim())
      .join(' ')
      .slice(0, 600);
    const mainLang = segments.find((s) => s.language)?.language ?? null;
    this.setTrackTranscriptState(trackId, 'done', mainLang, null, preview);
    return created;
  }

  getTranscriptSegments(trackId: string): TranscriptSegment[] {
    const rows = this.db
      .prepare('SELECT * FROM transcript_segments WHERE track_id = ? ORDER BY idx ASC')
      .all(trackId) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      trackId: String(r.track_id),
      idx: Number(r.idx),
      startSec: Number(r.start_sec),
      endSec: Number(r.end_sec),
      text: String(r.text),
      language: r.language !== null ? String(r.language) : null,
      edited: Number(r.edited) === 1,
    }));
  }

  updateTranscriptSegmentText(segmentId: string, newText: string): void {
    const row = this.db
      .prepare('SELECT track_id FROM transcript_segments WHERE id = ?')
      .get(segmentId) as { track_id: string } | undefined;
    if (!row) return;
    this.db
      .prepare('UPDATE transcript_segments SET text = ?, edited = 1 WHERE id = ?')
      .run(newText, segmentId);
    const allSegs = this.getTranscriptSegments(row.track_id);
    const preview = allSegs.map((s) => s.text.trim()).join(' ').slice(0, 600);
    this.db.prepare('UPDATE tracks SET transcript_preview = ? WHERE id = ?').run(preview, row.track_id);
  }

  searchTranscriptSnippets(query: string): Record<string, { startSec: number; text: string }> {
    const q = `%${query.trim()}%`;
    const rows = this.db
      .prepare(`
        SELECT track_id, start_sec, text
        FROM transcript_segments
        WHERE text LIKE ?
        ORDER BY idx ASC
      `)
      .all(q) as { track_id: string; start_sec: number; text: string }[];
    const map: Record<string, { startSec: number; text: string }> = {};
    for (const r of rows) {
      if (!map[r.track_id]) {
        map[r.track_id] = { startSec: r.start_sec, text: r.text };
      }
    }
    return map;
  }

  // ===================== SCAN CHECKPOINT (RESUME AFTER INTERRUPTION) =====================

  saveScanCheckpoint(data: {
    status: string;
    pendingFiles: { path: string; rootId: string }[];
    rootIds: string[];
    detectedCount: number;
    analyzedCount: number;
    classifiedCount: number;
    newCount: number;
    updatedCount: number;
    duplicateCount: number;
    missingCount: number;
    errors: ScanErrorItem[];
    startedAt: number | null;
  }): void {
    this.db
      .prepare(`
        INSERT INTO scan_checkpoint (
          id, status, pending_files_json, root_ids_json,
          detected_count, analyzed_count, classified_count,
          new_count, updated_count, duplicate_count, missing_count,
          errors_json, started_at, updated_at
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          status = excluded.status,
          pending_files_json = excluded.pending_files_json,
          root_ids_json = excluded.root_ids_json,
          detected_count = excluded.detected_count,
          analyzed_count = excluded.analyzed_count,
          classified_count = excluded.classified_count,
          new_count = excluded.new_count,
          updated_count = excluded.updated_count,
          duplicate_count = excluded.duplicate_count,
          missing_count = excluded.missing_count,
          errors_json = excluded.errors_json,
          started_at = excluded.started_at,
          updated_at = excluded.updated_at
      `)
      .run(
        data.status,
        JSON.stringify(data.pendingFiles),
        JSON.stringify(data.rootIds),
        data.detectedCount,
        data.analyzedCount,
        data.classifiedCount,
        data.newCount,
        data.updatedCount,
        data.duplicateCount,
        data.missingCount,
        JSON.stringify(data.errors),
        data.startedAt,
        Date.now()
      );
  }

  getScanCheckpoint(): {
    status: string;
    pendingFiles: { path: string; rootId: string }[];
    rootIds: string[];
    detectedCount: number;
    analyzedCount: number;
    classifiedCount: number;
    newCount: number;
    updatedCount: number;
    duplicateCount: number;
    missingCount: number;
    errors: ScanErrorItem[];
    startedAt: number | null;
  } | null {
    const row = this.db.prepare('SELECT * FROM scan_checkpoint WHERE id = 1').get() as
      | Record<string, unknown>
      | undefined;
    if (!row) return null;
    try {
      return {
        status: String(row.status),
        pendingFiles: JSON.parse(String(row.pending_files_json)),
        rootIds: JSON.parse(String(row.root_ids_json)),
        detectedCount: Number(row.detected_count),
        analyzedCount: Number(row.analyzed_count),
        classifiedCount: Number(row.classified_count),
        newCount: Number(row.new_count),
        updatedCount: Number(row.updated_count),
        duplicateCount: Number(row.duplicate_count),
        missingCount: Number(row.missing_count),
        errors: JSON.parse(String(row.errors_json)),
        startedAt: row.started_at !== null ? Number(row.started_at) : null,
      };
    } catch {
      return null;
    }
  }
}
