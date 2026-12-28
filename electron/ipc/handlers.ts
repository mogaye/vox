import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import type {
  AppSettings,
  AudioCategory,
  AudioSubcategory,
  AudioTrack,
  FilterState,
  SortState,
  StorageStats,
} from '../../src/types/audio.js';
import { LibraryDatabase } from '../services/database.js';
import { LibraryScanner } from '../services/scanner.js';
import {
  isPathWithinAuthorizedFolders,
  validateFolderForAuthorization,
} from '../services/permissions.js';
import { buildPlaylistList, getPlaylistTracks } from '../services/smartPlaylists.js';
import { applyFilters, parseNaturalSearchQuery, sortTracks } from '../services/searchEngine.js';
import {
  TranscriptionService,
  exportTranscriptAsSrt,
  exportTranscriptAsTxt,
  exportTranscriptAsVtt,
} from '../services/transcriber.js';
import { VoxSocialService } from '../services/voxSocial.js';
import type { VoxPostKind, VoxPostMedia, VoxPostStatus, VoxVisibility } from '../../src/types/vox.js';

function getDirSize(dirPath: string): number {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const p = path.join(dirPath, entry.name);
    if (entry.isDirectory()) total += getDirSize(p);
    else total += fs.statSync(p).size;
  }
  return total;
}

export function registerIpcHandlers(params: {
  db: LibraryDatabase;
  vox: VoxSocialService;
  scanner: LibraryScanner;
  transcriber: TranscriptionService;
  artworkCacheDir: string;
  transcodeCacheDir: string;
  modelsCacheDir: string;
  getWebPort: () => number | null;
  getWindow: () => BrowserWindow | null;
}): void {
  const { db, vox, scanner, transcriber, artworkCacheDir, transcodeCacheDir, modelsCacheDir, getWebPort, getWindow } = params;

  scanner.onProgress((progress) => {
    const win = getWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send('scan:progress', progress);
    }
  });

  // ---- Dossiers & Permissions ----
  ipcMain.handle('folders:pick', async () => {
    const win = getWindow();
    const opts: Electron.OpenDialogOptions = {
      title: 'Autoriser des dossiers audio',
      buttonLabel: 'Autoriser ces dossiers',
      properties: ['openDirectory', 'multiSelections'],
    };
    const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
    return res.canceled ? [] : res.filePaths;
  });

  ipcMain.handle('folders:list', () => db.listAuthorizedFolders());

  ipcMain.handle('folders:add', (_e, folderPaths: string[]) => {
    const added = [];
    const errors: string[] = [];
    for (const p of folderPaths) {
      const check = validateFolderForAuthorization(p);
      if (!check.valid) {
        errors.push(`${p} : ${check.error}`);
      } else {
        added.push(db.addAuthorizedFolder(check.resolvedPath));
      }
    }
    return { added, errors };
  });

  ipcMain.handle('folders:remove', (_e, folderId: string) => {
    db.removeAuthorizedFolder(folderId);
  });

  ipcMain.handle('folders:setEnabled', (_e, folderId: string, enabled: boolean) => {
    db.setFolderEnabled(folderId, enabled);
  });

  // ---- Scanner ----
  ipcMain.handle('scan:start', (_e, options?: { resume?: boolean; analyzeAcoustics?: boolean }) =>
    scanner.startScan(options ?? {})
  );
  ipcMain.handle('scan:pause', () => scanner.pause());
  ipcMain.handle('scan:cancel', () => scanner.cancel());
  ipcMain.handle('scan:progress', () => scanner.getProgress());
  ipcMain.handle('scan:hasPending', () => scanner.hasPendingCheckpoint());

  // ---- Bibliothèque & Recherche ----
  ipcMain.handle('library:getAllTracks', (_e, includeMissing = false) =>
    db.getAllTracks(includeMissing)
  );

  ipcMain.handle('library:query', (_e, filters: FilterState, sort: SortState) => {
    const allTracks = db.getAllTracks(false);
    const natural = parseNaturalSearchQuery(filters.searchQuery);
    const queryForSnippets = natural.textTokens.join(' ').trim();
    const snippetMatches =
      queryForSnippets.length >= 2 ? db.searchTranscriptSnippets(queryForSnippets) : {};

    // Mapper les playlists d'appartenance pour que la recherche trouve aussi par nom de playlist
    const playlists = buildPlaylistList(db);
    const trackPlaylistsMap = new Map<string, string[]>();
    for (const pl of playlists) {
      if (pl.smartKey === 'all') continue;
      const plTracks = getPlaylistTracks(db, pl.id);
      for (const tr of plTracks) {
        const list = trackPlaylistsMap.get(tr.id) ?? [];
        list.push(pl.name);
        trackPlaylistsMap.set(tr.id, list);
      }
    }

    const filtered = applyFilters(allTracks, filters, snippetMatches, trackPlaylistsMap);
    const sorted = sortTracks(filtered, sort);

    return {
      tracks: sorted,
      matchedTranscriptSnippets: snippetMatches,
      interpretedFiltersSummary:
        natural.summaryParts.length > 0 ? natural.summaryParts.join(' • ') : null,
    };
  });

  ipcMain.handle(
    'library:updateClassification',
    (_e, trackId: string, category: AudioCategory, subcategory: AudioSubcategory): AudioTrack | null => {
      db.updateTrackClassification(
        trackId,
        category,
        subcategory,
        'manual',
        1,
        'Classé manuellement par l’utilisateur'
      );
      return db.getTrackById(trackId);
    }
  );

  ipcMain.handle('library:toggleFavorite', (_e, trackId: string) => db.toggleFavorite(trackId));
  ipcMain.handle('library:toggleListenLater', (_e, trackId: string) => db.toggleListenLater(trackId));
  ipcMain.handle('library:recordPlayStart', (_e, trackId: string) => db.recordPlayStart(trackId));
  ipcMain.handle(
    'library:updatePlaybackProgress',
    (_e, trackId: string, positionSec: number, durationSec: number | null, markComplete = false) =>
      db.updatePlaybackProgress(trackId, positionSec, durationSec, markComplete)
  );
  ipcMain.handle('library:getHistory', (_e, limit = 120) => db.getPlayHistory(limit));
  ipcMain.handle('library:clearHistory', () => db.clearPlayHistory());
  ipcMain.handle('library:removeTrack', (_e, trackId: string) => db.removeTrackFromLibrary(trackId));
  ipcMain.handle('library:getDuplicates', () => db.getDuplicateGroups());

  ipcMain.handle('library:revealInFolder', (_e, trackId: string) => {
    const track = db.getTrackById(trackId);
    if (!track) return { ok: false, error: 'Piste introuvable dans la bibliothèque.' };
    const authorized = db.listAuthorizedFolders().map((f) => f.path);
    if (!isPathWithinAuthorizedFolders(track.path, authorized)) {
      return { ok: false, error: 'Dossier non autorisé.' };
    }
    if (!fs.existsSync(track.path)) {
      return { ok: false, error: 'Le fichier n’existe plus à cet emplacement.' };
    }
    shell.showItemInFolder(track.path);
    return { ok: true };
  });

  ipcMain.handle('library:renameTrack', (_e, trackId: string, newBaseName: string) => {
    const track = db.getTrackById(trackId);
    if (!track) return { ok: false, error: 'Piste introuvable.' };
    const authorized = db.listAuthorizedFolders().map((f) => f.path);
    if (!isPathWithinAuthorizedFolders(track.path, authorized)) {
      return { ok: false, error: 'Dossier non autorisé.' };
    }
    if (!fs.existsSync(track.path)) {
      return { ok: false, error: 'Fichier introuvable sur le disque.' };
    }
    const sanitized = newBaseName.trim().replace(/[<>:"/\\|?*]/g, '');
    if (!sanitized || sanitized.includes('/') || sanitized.includes('\\')) {
      return { ok: false, error: 'Nom de fichier invalide.' };
    }
    const ext = path.extname(track.fileName);
    const targetName = sanitized.toLowerCase().endsWith(ext.toLowerCase())
      ? sanitized
      : `${sanitized}${ext}`;
    const newPath = path.join(path.dirname(track.path), targetName);
    if (newPath === track.path) {
      return { ok: true, track };
    }
    if (fs.existsSync(newPath)) {
      return { ok: false, error: 'Un fichier portant ce nom existe déjà dans le dossier.' };
    }
    try {
      fs.renameSync(track.path, newPath);
      db.renameTrackOnDisk(track.id, newPath, targetName);
      return { ok: true, track: db.getTrackById(track.id) ?? undefined };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Échec du renommage.' };
    }
  });

  // ---- Playlists ----
  ipcMain.handle('playlists:list', () => buildPlaylistList(db));
  ipcMain.handle('playlists:getTracks', (_e, playlistId: string) => getPlaylistTracks(db, playlistId));
  ipcMain.handle(
    'playlists:create',
    (
      _e,
      name: string,
      description: string | null,
      kind: 'custom' | 'filtered',
      filterRule?: FilterState | null,
      initialTrackIds?: string[]
    ) => {
      const id = db.createPlaylist(
        name,
        description,
        kind,
        filterRule ? JSON.stringify(filterRule) : null
      );
      if (kind === 'custom' && initialTrackIds && initialTrackIds.length > 0) {
        db.addTracksToPlaylist(id, initialTrackIds);
      }
      return id;
    }
  );
  ipcMain.handle('playlists:rename', (_e, playlistId: string, newName: string) =>
    db.renamePlaylist(playlistId, newName)
  );
  ipcMain.handle('playlists:delete', (_e, playlistId: string) => db.deletePlaylist(playlistId));
  ipcMain.handle('playlists:toggleFavorite', (_e, playlistId: string) =>
    db.togglePlaylistFavorite(playlistId)
  );
  ipcMain.handle('playlists:addTracks', (_e, playlistId: string, trackIds: string[]) =>
    db.addTracksToPlaylist(playlistId, trackIds)
  );
  ipcMain.handle('playlists:removeTrack', (_e, playlistId: string, trackId: string) =>
    db.removeTrackFromPlaylist(playlistId, trackId)
  );
  ipcMain.handle('playlists:reorder', (_e, playlistId: string, orderedIds: string[]) =>
    db.reorderPlaylistTracks(playlistId, orderedIds)
  );

  // ---- Transcriptions ----
  ipcMain.handle('transcript:getSegments', (_e, trackId: string) => db.getTranscriptSegments(trackId));

  ipcMain.handle(
    'transcript:run',
    async (
      _e,
      trackId: string,
      options?: { language?: string; force?: boolean; useExternal?: boolean }
    ) => {
      const win = getWindow();
      return transcriber.transcribeTrack(trackId, {
        ...options,
        onProgress: (ev) => {
          if (win && !win.isDestroyed()) {
            win.webContents.send('transcript:progress', ev);
          }
        },
      });
    }
  );

  ipcMain.handle('transcript:updateSegment', (_e, segmentId: string, newText: string) =>
    db.updateTranscriptSegmentText(segmentId, newText)
  );

  ipcMain.handle(
    'transcript:export',
    async (_e, trackId: string, format: 'txt' | 'srt' | 'vtt') => {
      const track = db.getTrackById(trackId);
      const segments = db.getTranscriptSegments(trackId);
      if (!track || segments.length === 0) {
        return { ok: false, error: 'Aucune transcription disponible à exporter.' };
      }
      const base = (track.tagTitle ?? track.fileName.replace(/\.[^.]+$/, '')).replace(
        /[<>:"/\\|?*]/g,
        '_'
      );
      const win = getWindow();
      const saveOpts: Electron.SaveDialogOptions = {
        title: `Exporter la transcription (${format.toUpperCase()})`,
        defaultPath: path.join(app.getPath('documents'), `${base}.${format}`),
        filters: [{ name: format.toUpperCase(), extensions: [format] }],
      };
      const res = win
        ? await dialog.showSaveDialog(win, saveOpts)
        : await dialog.showSaveDialog(saveOpts);
      if (res.canceled || !res.filePath) {
        return { ok: false };
      }
      const content =
        format === 'srt'
          ? exportTranscriptAsSrt(segments)
          : format === 'vtt'
            ? exportTranscriptAsVtt(segments)
            : exportTranscriptAsTxt(segments);
      fs.writeFileSync(res.filePath, content, 'utf-8');
      return { ok: true, savedPath: res.filePath };
    }
  );

  ipcMain.handle('transcript:modelStatus', () => {
    const settings = db.getSettings();
    const downloaded = transcriber.isModelDownloaded(settings.whisperModel);
    return {
      modelId: settings.whisperModel,
      downloaded,
      downloading: false,
      progress: downloaded ? 100 : 0,
      message: downloaded
        ? 'Modèle local prêt (hors-ligne)'
        : 'Modèle local non téléchargé (téléchargement requis une seule fois)',
      localCacheDir: modelsCacheDir,
    };
  });

  ipcMain.handle('transcript:downloadModel', async (_e, modelId: string) => {
    try {
      const win = getWindow();
      await transcriber.ensureModelReady(modelId, (pct, msg) => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('transcript:progress', {
            trackId: '__model__',
            stage: 'downloading_model',
            progress: pct,
            message: msg,
          });
        }
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Erreur de téléchargement' };
    }
  });

  // ---- Paramètres & Stockage ----
  ipcMain.handle('settings:get', () => db.getSettings());
  ipcMain.handle('settings:update', (_e, partial: Partial<AppSettings>) => db.updateSettings(partial));

  ipcMain.handle('storage:stats', (): StorageStats => {
    const all = db.getAllTracks(true);
    const active = all.filter((t) => !t.isMissing);
    const missing = all.filter((t) => t.isMissing);
    const dups = db.getDuplicateGroups();
    const duplicateWastedBytes = dups.reduce(
      (sum, g) => sum + g.sizeBytes * Math.max(0, g.tracks.length - 1),
      0
    );

    const fmtMap = new Map<string, { count: number; sizeBytes: number }>();
    const catMap = new Map<AudioCategory, { count: number; durationSec: number }>();

    for (const t of active) {
      const f = fmtMap.get(t.format) ?? { count: 0, sizeBytes: 0 };
      f.count++;
      f.sizeBytes += t.sizeBytes;
      fmtMap.set(t.format, f);

      const c = catMap.get(t.category) ?? { count: 0, durationSec: 0 };
      c.count++;
      c.durationSec += t.durationSec ?? 0;
      catMap.set(t.category, c);
    }

    return {
      totalFiles: active.length,
      missingFiles: missing.length,
      totalSizeBytes: active.reduce((s, t) => s + t.sizeBytes, 0),
      totalDurationSec: active.reduce((s, t) => s + (t.durationSec ?? 0), 0),
      cacheSizeBytes: getDirSize(artworkCacheDir) + getDirSize(transcodeCacheDir),
      whisperModelSizeBytes: transcriber.getModelsDirSizeBytes(),
      duplicateGroupCount: dups.length,
      duplicateWastedBytes,
      formatBreakdown: Array.from(fmtMap.entries())
        .map(([format, v]) => ({ format, ...v }))
        .sort((a, b) => b.sizeBytes - a.sizeBytes),
      categoryBreakdown: Array.from(catMap.entries())
        .map(([category, v]) => ({ category, ...v }))
        .sort((a, b) => b.count - a.count),
    };
  });

  ipcMain.handle('storage:clearTranscodeCache', () => {
    if (fs.existsSync(transcodeCacheDir)) {
      for (const f of fs.readdirSync(transcodeCacheDir)) {
        fs.rmSync(path.join(transcodeCacheDir, f), { recursive: true, force: true });
      }
    }
  });

  // ===================== RÉSEAU SOCIAL VOX =====================

  ipcMain.handle('vox:webInfo', () => {
    const port = getWebPort();
    return { port, url: port ? `http://127.0.0.1:${port}` : null };
  });

  ipcMain.handle('vox:openExternalUrl', async (_e, url: string) => {
    if (url.startsWith('http://127.0.0.1:') || url.startsWith('https://')) {
      await shell.openExternal(url);
    }
  });

  ipcMain.handle('vox:pickSocialMedia', async (_e, kind: 'image' | 'audio') => {
    const win = getWindow();
    const opts: Electron.OpenDialogOptions =
      kind === 'image'
        ? {
            title: 'Sélectionner des images ou affiches',
            properties: ['openFile', 'multiSelections'],
            filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
          }
        : {
            title: 'Sélectionner un fichier audio à publier sur VOX',
            properties: ['openFile'],
            filters: [
              {
                name: 'Audio',
                extensions: ['mp3', 'wav', 'ogg', 'opus', 'm4a', 'aac', 'flac', 'webm'],
              },
            ],
          };
    const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
    return res.canceled ? [] : res.filePaths;
  });

  ipcMain.handle('vox:uploadBase64', (_e, token: string, dataUrl: string, ext: string, subfolder: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.saveMediaBase64(dataUrl, ext, subfolder);
  });

  ipcMain.handle('vox:importFileToSocial', (_e, token: string, filePath: string, subfolder: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.copyExplicitLocalFileToSocialMedia(filePath, subfolder);
  });

  ipcMain.handle('vox:authStatus', (_e, token?: string | null) => ({
    user: vox.getUserFromToken(token),
    usersCount: vox.getRegisteredUsersCount(),
  }));

  ipcMain.handle(
    'vox:register',
    (
      _e,
      input: {
        handle: string;
        displayName: string;
        email?: string;
        password: string;
        country?: string;
        language?: string;
        bio?: string;
      }
    ) => vox.registerUser(input)
  );

  ipcMain.handle('vox:login', (_e, identifier: string, password: string) =>
    vox.loginUser(identifier, password)
  );

  ipcMain.handle('vox:logout', (_e, token: string) => {
    vox.logoutSession(token);
    return { ok: true };
  });

  ipcMain.handle('vox:listUsers', (_e, token: string | null, query = '') => {
    const viewer = vox.getUserFromToken(token);
    return vox.listUsers(viewer?.id ?? null, query);
  });

  ipcMain.handle('vox:getUser', (_e, token: string | null, userId: string) => {
    const viewer = vox.getUserFromToken(token);
    return vox.getUserById(userId, viewer?.id ?? null);
  });

  ipcMain.handle('vox:getUserByHandle', (_e, token: string | null, handle: string) => {
    const viewer = vox.getUserFromToken(token);
    return vox.getUserByHandle(handle, viewer?.id ?? null);
  });

  ipcMain.handle('vox:listFollowers', (_e, token: string | null, userId: string) => {
    const viewer = vox.getUserFromToken(token);
    return vox.listFollowers(userId, viewer?.id ?? null);
  });

  ipcMain.handle('vox:listFollowing', (_e, token: string | null, userId: string) => {
    const viewer = vox.getUserFromToken(token);
    return vox.listFollowing(userId, viewer?.id ?? null);
  });

  ipcMain.handle('vox:listBlockedUsers', (_e, token: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) return [];
    return vox.listBlockedUsers(user.id);
  });

  ipcMain.handle(
    'vox:updateProfile',
    (
      _e,
      token: string,
      patch: {
        displayName?: string;
        bio?: string;
        country?: string;
        language?: string;
        avatarBase64?: string | null;
        coverBase64?: string | null;
      }
    ) => {
      const user = vox.getUserFromToken(token);
      if (!user) throw new Error('Connexion requise.');
      return vox.updateUserProfile(user.id, patch);
    }
  );

  ipcMain.handle('vox:toggleFollow', (_e, token: string, targetUserId: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.toggleFollow(user.id, targetUserId);
  });

  ipcMain.handle(
    'vox:listFeed',
    (
      _e,
      token: string | null,
      paramsArg: {
        tab: 'for_you' | 'following' | 'trending' | 'world';
        kind?: VoxPostKind | 'all';
        category?: string;
        language?: string;
        authorId?: string;
        query?: string;
        status?: 'published' | 'draft';
      }
    ) => {
      const viewer = vox.getUserFromToken(token);
      return vox.listFeedPosts({ viewerId: viewer?.id ?? null, ...paramsArg });
    }
  );

  ipcMain.handle(
    'vox:createPost',
    (
      _e,
      token: string,
      input: {
        id?: string;
        kind: VoxPostKind;
        status: VoxPostStatus;
        visibility: VoxVisibility;
        title?: string | null;
        body: string;
        category?: string;
        hashtags?: string[];
        mentions?: string[];
        allowComments?: boolean;
        repostOfId?: string | null;
        language?: string;
        country?: string;
        media: VoxPostMedia;
      }
    ) => {
      const user = vox.getUserFromToken(token);
      if (!user) throw new Error('Connexion requise.');
      return vox.createPost(user.id, input);
    }
  );

  ipcMain.handle('vox:getPost', (_e, token: string | null, postId: string) => {
    const viewer = vox.getUserFromToken(token);
    return vox.getPostById(postId, viewer?.id ?? null);
  });

  ipcMain.handle('vox:getPersonalStats', (_e, token: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.getPersonalStats(user.id);
  });

  ipcMain.handle('vox:deletePost', (_e, token: string, postId: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    vox.deletePost(postId, user.id, user.role === 'admin');
  });

  ipcMain.handle('vox:toggleLike', (_e, token: string, postId: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.togglePostLike(postId, user.id);
  });

  ipcMain.handle('vox:listComments', (_e, token: string | null, postId: string) => {
    const viewer = vox.getUserFromToken(token);
    return vox.listComments(postId, viewer?.id ?? null);
  });

  ipcMain.handle(
    'vox:addComment',
    (_e, token: string, postId: string, body: string, parentId?: string | null) => {
      const user = vox.getUserFromToken(token);
      if (!user) throw new Error('Connexion requise.');
      return vox.addComment(postId, user.id, body, parentId ?? null);
    }
  );

  ipcMain.handle('vox:deleteComment', (_e, token: string, commentId: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    vox.deleteComment(commentId, user.id, user.role === 'admin');
  });

  ipcMain.handle('vox:toggleCommentLike', (_e, token: string, commentId: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.toggleCommentLike(commentId, user.id);
  });

  ipcMain.handle('vox:listCollections', (_e, token: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) return [];
    return vox.listCollections(user.id);
  });

  ipcMain.handle('vox:createCollection', (_e, token: string, name: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.createCollection(user.id, name);
  });

  ipcMain.handle('vox:toggleSavePost', (_e, token: string, postId: string, collectionId?: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.toggleSavePost(user.id, postId, collectionId);
  });

  ipcMain.handle('vox:getCollectionPosts', (_e, token: string, collectionId?: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) return [];
    return vox.getCollectionPosts(user.id, collectionId);
  });

  ipcMain.handle('vox:listConversations', (_e, token: string, includeArchived = false) => {
    const user = vox.getUserFromToken(token);
    if (!user) return [];
    return vox.listConversations(user.id, includeArchived);
  });

  ipcMain.handle('vox:getOrCreateDirectConversation', (_e, token: string, otherUserId: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.getOrCreateDirectConversation(user.id, otherUserId);
  });

  ipcMain.handle('vox:listMessages', (_e, token: string, conversationId: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) return [];
    return vox.listMessages(conversationId, user.id);
  });

  ipcMain.handle(
    'vox:sendMessage',
    (
      _e,
      token: string,
      conversationId: string,
      input: {
        body: string;
        attachmentType?: 'none' | 'image' | 'poster' | 'post' | 'audio';
        attachmentPath?: string | null;
        sharedPostId?: string | null;
      }
    ) => {
      const user = vox.getUserFromToken(token);
      if (!user) throw new Error('Connexion requise.');
      return vox.sendMessage(conversationId, user.id, input);
    }
  );

  ipcMain.handle('vox:toggleArchiveConversation', (_e, token: string, conversationId: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.toggleArchiveConversation(conversationId, user.id);
  });

  ipcMain.handle('vox:toggleBlockUser', (_e, token: string, targetUserId: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.toggleBlockUser(user.id, targetUserId);
  });

  ipcMain.handle('vox:listNotifications', (_e, token: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) return [];
    return vox.listNotifications(user.id);
  });

  ipcMain.handle('vox:markNotificationRead', (_e, token: string, notifId?: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) return;
    vox.markNotificationRead(user.id, notifId);
  });

  ipcMain.handle(
    'vox:createReport',
    (_e, token: string, targetType: 'post' | 'comment' | 'user', targetId: string, reason: string) => {
      const user = vox.getUserFromToken(token);
      if (!user) throw new Error('Connexion requise.');
      return vox.createReport(user.id, targetType, targetId, reason);
    }
  );

  ipcMain.handle('vox:adminStats', (_e, token: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.getAdminStats(user.id);
  });

  ipcMain.handle('vox:adminUsers', (_e, token: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.adminListAllUsers(user.id);
  });

  ipcMain.handle('vox:adminToggleSuspend', (_e, token: string, targetUserId: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.adminToggleSuspendUser(user.id, targetUserId);
  });

  ipcMain.handle('vox:adminReports', (_e, token: string) => {
    const user = vox.getUserFromToken(token);
    if (!user) throw new Error('Connexion requise.');
    return vox.adminListReports(user.id);
  });

  ipcMain.handle(
    'vox:adminResolveReport',
    (_e, token: string, reportId: string, action: 'remove_target' | 'dismiss', note = '') => {
      const user = vox.getUserFromToken(token);
      if (!user) throw new Error('Connexion requise.');
      vox.adminResolveReport(user.id, reportId, action, note);
    }
  );
}
