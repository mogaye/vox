import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LibraryDatabase } from '../electron/services/database.js';
import {
  isPathWithinAuthorizedFolders,
  validateFolderForAuthorization,
} from '../electron/services/permissions.js';
import { LibraryScanner } from '../electron/services/scanner.js';
import { buildPlaylistList, getPlaylistTracks } from '../electron/services/smartPlaylists.js';
import { applyFilters, parseNaturalSearchQuery, sortTracks } from '../electron/services/searchEngine.js';
import {
  detectSegmentLanguage,
  exportTranscriptAsSrt,
  exportTranscriptAsTxt,
  exportTranscriptAsVtt,
  TranscriptionService,
} from '../electron/services/transcriber.js';
import { DEFAULT_FILTERS } from '../src/types/audio.js';
import { VoxSocialService } from '../electron/services/voxSocial.js';
import { VoxWebServer } from '../electron/services/voxWebServer.js';

let tempRoot: string;
let authorizedDir: string;
let unauthorizedDir: string;
let dbPath: string;
let artworkDir: string;
let modelsDir: string;
let db: LibraryDatabase;

function runFfmpeg(args: string[]): void {
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...args], { windowsHide: true });
}

beforeAll(() => {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aether-test-'));
  authorizedDir = path.join(tempRoot, 'authorized');
  unauthorizedDir = path.join(tempRoot, 'unauthorized');
  artworkDir = path.join(tempRoot, 'artworks');
  modelsDir = path.join(tempRoot, 'models');
  dbPath = path.join(tempRoot, 'library.sqlite');

  fs.mkdirSync(authorizedDir, { recursive: true });
  fs.mkdirSync(path.join(authorizedDir, 'Podcasts'), { recursive: true });
  fs.mkdirSync(path.join(authorizedDir, 'Cours'), { recursive: true });
  fs.mkdirSync(unauthorizedDir, { recursive: true });

  // 1. Vrai fichier musical stéréo avec métadonnées ID3
  runFfmpeg([
    '-f', 'lavfi', '-i', 'sine=frequency=220:duration=4',
    '-f', 'lavfi', '-i', 'sine=frequency=330:duration=4',
    '-filter_complex', '[0:a][1:a]amerge=inputs=2[a]',
    '-map', '[a]',
    '-metadata', 'title=Nuit Stellaire',
    '-metadata', 'artist=Atelier Sonore',
    '-metadata', 'album=Horizons',
    '-metadata', 'genre=Electronic',
    path.join(authorizedDir, 'nuit_stellaire.mp3'),
  ]);

  // 2. Fichier .mp3 SANS métadonnées musicales, simulant un podcast parlé (mono 16kHz + pauses)
  runFfmpeg([
    '-f', 'lavfi', '-i', 'sine=frequency=480:duration=1.2',
    '-f', 'lavfi', '-i', 'anullsrc=r=16000:cl=mono:d=0.6',
    '-f', 'lavfi', '-i', 'sine=frequency=520:duration=1.4',
    '-filter_complex', '[0:a][1:a][2:a]concat=n=3:v=0:a=1[a]',
    '-map', '[a]',
    '-ac', '1', '-ar', '16000',
    path.join(authorizedDir, 'Podcasts', 'ep04_interview_ia.mp3'),
  ]);
  // Compagnon SRT réel
  fs.writeFileSync(
    path.join(authorizedDir, 'Podcasts', 'ep04_interview_ia.srt'),
    '1\n00:00:00,000 --> 00:00:01,200\nBonjour et bienvenue dans cet épisode sur l’intelligence locale.\n\n2\n00:00:01,800 --> 00:00:03,200\nNous parlons aujourd’hui de confidentialité.\n',
    'utf-8'
  );

  // 3. Notification courte WAV (< 2 s)
  runFfmpeg([
    '-f', 'lavfi', '-i', 'sine=frequency=880:duration=0.8',
    path.join(authorizedDir, 'notification_ping.wav'),
  ]);

  // 4. Fichier ambigu sans métadonnées ni indice lexical (.mp3 neutre)
  runFfmpeg([
    '-f', 'lavfi', '-i', 'sine=frequency=350:duration=6',
    '-ac', '1', '-ar', '44100',
    path.join(authorizedDir, 'fichier_inconnu_01.mp3'),
  ]);

  // 5. Doublon exact d'un fichier dans un autre sous-dossier
  fs.copyFileSync(
    path.join(authorizedDir, 'notification_ping.wav'),
    path.join(authorizedDir, 'Cours', 'notification_ping_copie.wav')
  );

  // 6. Fichier hors dossier autorisé (ne doit JAMAIS être scanné)
  runFfmpeg([
    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2',
    path.join(unauthorizedDir, 'secret_hors_zone.mp3'),
  ]);

  db = new LibraryDatabase(dbPath);
});

afterAll(() => {
  db?.close();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

describe('Étape 1 : Sécurité d’accès local & base SQLite', () => {
  it('valide les dossiers autorisés et bloque les traversées de chemin', () => {
    const check = validateFolderForAuthorization(authorizedDir);
    expect(check.valid).toBe(true);

    const inside = path.join(authorizedDir, 'Podcasts', 'ep04_interview_ia.mp3');
    const traversal = path.join(authorizedDir, '..', 'unauthorized', 'secret_hors_zone.mp3');

    expect(isPathWithinAuthorizedFolders(inside, [authorizedDir])).toBe(true);
    expect(isPathWithinAuthorizedFolders(traversal, [authorizedDir])).toBe(false);
    expect(isPathWithinAuthorizedFolders(path.join(unauthorizedDir, 'secret_hors_zone.mp3'), [authorizedDir])).toBe(false);
  });

  it('enregistre les dossiers autorisés et les paramètres par défaut', () => {
    const folder = db.addAuthorizedFolder(authorizedDir);
    expect(folder.path).toBe(path.resolve(authorizedDir));
    const settings = db.getSettings();
    expect(settings.externalTranscriptionEnabled).toBe(false);
    expect(settings.analyzeAcoustics).toBe(true);
  });
});

describe('Étapes 2, 3 & 4 : Scan réel, métadonnées honnêtes, doublons et classification', () => {
  it('analyse uniquement les dossiers autorisés et classe sans inventer de métadonnées', async () => {
    const scanner = new LibraryScanner(db, artworkDir);
    const progress = await scanner.startScan({ analyzeAcoustics: true });

    expect(progress.status).toBe('completed');
    expect(progress.detectedCount).toBe(5);
    expect(progress.analyzedCount).toBe(5);
    expect(progress.duplicateCount).toBe(1);

    const tracks = db.getAllTracks(false);
    expect(tracks.length).toBe(5);
    expect(tracks.some((t) => t.path.includes('unauthorized'))).toBe(false);

    // Vérifier les métadonnées réelles vs absentes
    const musicTrack = tracks.find((t) => t.fileName === 'nuit_stellaire.mp3')!;
    expect(musicTrack.hasMetadata).toBe(true);
    expect(musicTrack.tagTitle).toBe('Nuit Stellaire');
    expect(musicTrack.tagArtist).toBe('Atelier Sonore');
    expect(musicTrack.category).toBe('music');
    expect(musicTrack.subcategory).toBe('electronic');

    const unknownTrack = tracks.find((t) => t.fileName === 'fichier_inconnu_01.mp3')!;
    expect(unknownTrack.hasMetadata).toBe(false);
    expect(unknownTrack.tagTitle).toBeNull();
    expect(unknownTrack.tagArtist).toBeNull();
    // Ne doit PAS être classé en musique juste à cause de .mp3
    expect(unknownTrack.category).not.toBe('music');

    const podcastTrack = tracks.find((t) => t.fileName === 'ep04_interview_ia.mp3')!;
    expect(podcastTrack.category).toBe('podcast');
    // Le .srt compagnon réel a été importé automatiquement !
    expect(podcastTrack.transcriptStatus).toBe('done');
    expect(podcastTrack.transcriptPreview).toContain('intelligence locale');

    const notifTrack = tracks.find((t) => t.fileName === 'notification_ping.wav')!;
    expect(notifTrack.category).toBe('sfx');

    // Doublons détectés
    const dups = db.getDuplicateGroups();
    expect(dups.length).toBe(1);
    expect(dups[0].tracks.length).toBe(2);
  });

  it('préserve la classification manuelle lors d’un nouveau scan et détecte les fichiers manquants', async () => {
    const unknownTrack = db.getAllTracks().find((t) => t.fileName === 'fichier_inconnu_01.mp3')!;
    db.updateTrackClassification(unknownTrack.id, 'learning', 'conference', 'manual', 1, 'Correction manuelle');

    // Supprimer temporairement la copie doublon pour tester la détection de suppression
    const copyPath = path.join(authorizedDir, 'Cours', 'notification_ping_copie.wav');
    fs.unlinkSync(copyPath);

    const scanner = new LibraryScanner(db, artworkDir);
    const res = await scanner.startScan({ analyzeAcoustics: false });
    expect(res.missingCount).toBe(1);

    const updated = db.getTrackById(unknownTrack.id)!;
    expect(updated.category).toBe('learning');
    expect(updated.subcategory).toBe('conference');
    expect(updated.classificationSource).toBe('manual');
  });
});

describe('Étapes 5 & 7 : Playlists intelligentes, filtres combinés et recherche naturelle', () => {
  it('construit les playlists automatiques et gère les playlists personnalisées', () => {
    const playlists = buildPlaylistList(db);
    const allPl = playlists.find((p) => p.smartKey === 'all')!;
    const musicPl = playlists.find((p) => p.smartKey === 'music')!;
    const podPl = playlists.find((p) => p.smartKey === 'podcasts')!;
    expect(allPl.trackCount).toBe(4);
    expect(musicPl.trackCount).toBe(1);
    expect(podPl.trackCount).toBe(1);

    const tracks = db.getAllTracks(false);
    const customId = db.createPlaylist('Ma Sélection', 'Test', 'custom', null);
    db.addTracksToPlaylist(customId, [tracks[0].id, tracks[1].id]);
    expect(getPlaylistTracks(db, customId).length).toBe(2);
    db.reorderPlaylistTracks(customId, [tracks[1].id, tracks[0].id]);
    expect(getPlaylistTracks(db, customId)[0].id).toBe(tracks[1].id);
    db.removeTrackFromPlaylist(customId, tracks[0].id);
    expect(getPlaylistTracks(db, customId).length).toBe(1);
  });

  it('combine plusieurs filtres et interprète les requêtes en français naturel', () => {
    const nat = parseNaturalSearchQuery("Les conférences de plus d'une heure en français jamais écoutées");
    expect(nat.categories).toContain('learning');
    expect(nat.subcategoryMatch).toBe('conference');
    expect(nat.minDurationSec).toBe(3600);
    expect(nat.languages).toContain('fr');
    expect(nat.playStates).toContain('unplayed');

    const tracks = db.getAllTracks(false);
    const snippetMatches = db.searchTranscriptSnippets('confidentialité');
    const filtered = applyFilters(
      tracks,
      { ...DEFAULT_FILTERS, searchQuery: 'confidentialité', formats: ['MP3'], transcriptFilter: 'with' },
      snippetMatches
    );
    expect(filtered.length).toBe(1);
    expect(filtered[0].fileName).toBe('ep04_interview_ia.mp3');

    const sorted = sortTracks(tracks, { field: 'title', direction: 'asc' });
    expect(sorted.length).toBe(tracks.length);
  });
});

describe('Étape 8 : Exportation TXT/SRT/VTT, multilingue et garde musique sans paroles', () => {
  it('exporte fidèlement en TXT, SRT et VTT et détecte la langue des segments', () => {
    const pod = db.getAllTracks(false).find((t) => t.fileName === 'ep04_interview_ia.mp3')!;
    const segs = db.getTranscriptSegments(pod.id);
    expect(segs.length).toBe(2);

    const txt = exportTranscriptAsTxt(segs);
    const srt = exportTranscriptAsSrt(segs);
    const vtt = exportTranscriptAsVtt(segs);
    expect(txt).toContain('[00:00] Bonjour');
    expect(srt).toContain('00:00:00,000 --> 00:00:01,200');
    expect(vtt.startsWith('WEBVTT')).toBe(true);

    expect(detectSegmentLanguage('Bonjour, nous sommes très heureux de vous parler.', null)).toBe('fr');
    expect(detectSegmentLanguage('Hello and welcome to this session with our team.', null)).toBe('en');
  });

  it('refuse de fabriquer de faux sous-titres pour un effet sonore ou une musique instrumentale', async () => {
    const sfx = db.getAllTracks(false).find((t) => t.fileName === 'notification_ping.wav')!;
    const transcriber = new TranscriptionService(db, modelsDir);
    const res = await transcriber.transcribeTrack(sfx.id);
    expect(res.status).toBe('no_speech');
    expect(res.segments.length).toBe(0);
  });
});

describe('Étape 9 : Réseau social VOX, zéro compte par défaut, médias sociaux, DMs, admin & Web REST', () => {
  it('démarre sans aucun compte par défaut et attribue le rôle admin uniquement au premier compte créé', async () => {
    const voxMediaDir = path.join(tempRoot, 'vox-media');
    const vox = new VoxSocialService(db.getConnection(), voxMediaDir);

    // Zéro compte par défaut et zéro post factice
    expect(vox.getRegisteredUsersCount()).toBe(0);
    expect(vox.listFeedPosts({ tab: 'world', viewerId: null })).toEqual([]);

    // Inscription explicite du premier utilisateur (devient admin)
    const reg1 = vox.registerUser({
      handle: 'ines_vox',
      displayName: 'Inès',
      email: 'ines@vox.test',
      password: 'Password123!',
      country: 'France',
      language: 'fr',
      bio: 'Créatrice sonore',
    });
    expect(reg1.user.role).toBe('admin');
    expect(vox.getRegisteredUsersCount()).toBe(1);

    // Second utilisateur (role = 'user')
    const reg2 = vox.registerUser({
      handle: 'tarek_studio',
      displayName: 'Tarek',
      email: 'tarek@vox.test',
      password: 'Password456!',
      country: 'Maroc',
      language: 'fr',
    });
    expect(reg2.user.role).toBe('user');

    // Abonnement, Cercle (abonnés/abonnements), handle & stats personnelles
    const followed = vox.toggleFollow(reg2.user.id, reg1.user.id);
    expect(followed).toBe(true);
    expect(vox.getUserByHandle('ines_vox', reg2.user.id)?.id).toBe(reg1.user.id);
    expect(vox.listFollowers(reg1.user.id, reg1.user.id).some((u) => u.id === reg2.user.id)).toBe(true);
    expect(vox.listFollowing(reg2.user.id, reg2.user.id).some((u) => u.id === reg1.user.id)).toBe(true);
    const notifs1 = vox.listNotifications(reg1.user.id);
    expect(notifs1.some((n) => n.type === 'follow' && n.actorId === reg2.user.id)).toBe(true);

    // Brouillon non visible publiquement puis publication réelle texte + poster + audio social
    const draft = vox.createPost(reg1.user.id, {
      kind: 'text',
      status: 'draft',
      visibility: 'public',
      body: 'Brouillon privé #atelier',
      media: {},
    });
    expect(vox.listFeedPosts({ tab: 'world', viewerId: reg2.user.id }).some((p) => p.id === draft.id)).toBe(false);

    // Import explicite d'un audio et sauvegarde d'une image PNG minimale en média social
    const pngTiny =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const posterPath = vox.saveMediaBase64(pngTiny, 'png', 'posters');
    const audioSocialPath = vox.copyExplicitLocalFileToSocialMedia(
      path.join(authorizedDir, 'nuit_stellaire.mp3'),
      'audio'
    );
    expect(fs.existsSync(path.join(voxMediaDir, posterPath))).toBe(true);
    expect(fs.existsSync(path.join(voxMediaDir, audioSocialPath))).toBe(true);

    const postCombined = vox.createPost(reg1.user.id, {
      kind: 'combined',
      status: 'published',
      visibility: 'public',
      title: 'Conférence VOX Internationale',
      body: 'Retrouvez mon poster et mon audio VOX #Culture @tarek_studio',
      category: 'Voix & Récits',
      media: {
        poster: { path: posterPath, templateId: 'aurora_poster', headline: 'VOX Live' },
        audio: {
          path: audioSocialPath,
          title: 'Voix VOX 01',
          category: 'Voix & Récits',
          durationSec: 4,
        },
      },
    });
    expect(postCombined.hashtags).toContain('culture');
    expect(postCombined.mentions).toContain('tarek_studio');

    // Fil abonnements & mentions
    const followingFeed = vox.listFeedPosts({ tab: 'following', viewerId: reg2.user.id });
    expect(followingFeed.some((p) => p.id === postCombined.id)).toBe(true);
    const notifs2 = vox.listNotifications(reg2.user.id);
    expect(notifs2.some((n) => n.type === 'mention' || n.type === 'new_post')).toBe(true);

    // Like, commentaire, réponse et collection
    expect(vox.togglePostLike(postCombined.id, reg2.user.id)).toBe(true);
    const comment = vox.addComment(postCombined.id, reg2.user.id, 'Magnifique affiche !');
    const reply = vox.addComment(postCombined.id, reg1.user.id, 'Merci beaucoup !', comment.id);
    expect(vox.listComments(postCombined.id, reg2.user.id)[0].replies?.length).toBe(1);
    expect(vox.toggleCommentLike(reply.id, reg2.user.id)).toBe(true);

    const col = vox.createCollection(reg2.user.id, 'À revoir');
    expect(vox.toggleSavePost(reg2.user.id, postCombined.id, col.id)).toBe(true);
    expect(vox.getCollectionPosts(reg2.user.id, col.id).length).toBe(1);

    // Messagerie privée, archivage & blocage
    const conv = vox.getOrCreateDirectConversation(reg1.user.id, reg2.user.id);
    const dm = vox.sendMessage(conv.id, reg1.user.id, {
      body: 'Salut Tarek, voici le lien VOX',
      attachmentType: 'post',
      sharedPostId: postCombined.id,
    });
    expect(dm.sharedPostId).toBe(postCombined.id);
    expect(vox.listMessages(conv.id, reg2.user.id).length).toBe(1);

    expect(vox.toggleArchiveConversation(conv.id, reg2.user.id)).toBe(true);
    expect(vox.listConversations(reg2.user.id, true).some((c) => c.id === conv.id && c.archived)).toBe(true);

    expect(vox.toggleBlockUser(reg2.user.id, reg1.user.id)).toBe(true);
    expect(() => vox.sendMessage(conv.id, reg1.user.id, { body: 'Bloqué' })).toThrow();
    expect(vox.toggleBlockUser(reg2.user.id, reg1.user.id)).toBe(false);

    // Signalement + modération Admin
    const report = vox.createReport(reg2.user.id, 'post', postCombined.id, 'Vérification modération');
    const statsBefore = vox.getAdminStats(reg1.user.id);
    expect(statsBefore.openReportsCount).toBe(1);
    expect(statsBefore.postersCount).toBe(1);
    expect(statsBefore.audiosCount).toBe(1);
    expect(() => vox.getAdminStats(reg2.user.id)).toThrow();

    vox.adminResolveReport(reg1.user.id, report.id, 'dismiss', 'RAS');
    expect(vox.getAdminStats(reg1.user.id).openReportsCount).toBe(0);

    // Serveur Web REST & streaming média VOX
    const distFake = path.join(tempRoot, 'dist-web');
    fs.mkdirSync(distFake, { recursive: true });
    fs.writeFileSync(path.join(distFake, 'index.html'), '<!doctype html><title>VOX Web</title>', 'utf-8');
    const webServer = new VoxWebServer(
      db,
      vox,
      distFake,
      voxMediaDir,
      artworkDir,
      path.join(tempRoot, 'transcode')
    );
    const webPort = await webServer.start(0);
    try {
      const authStatusResp = await fetch(`http://127.0.0.1:${webPort}/api/auth/status`);
      const authStatusJson = (await authStatusResp.json()) as { user: unknown; usersCount: number };
      expect(authStatusJson.user).toBeNull();
      expect(authStatusJson.usersCount).toBe(2);

      const postsResp = await fetch(`http://127.0.0.1:${webPort}/api/posts?tab=world`);
      const postsJson = (await postsResp.json()) as Array<{ id: string }>;
      expect(postsJson.some((p) => p.id === postCombined.id)).toBe(true);

      const singlePostResp = await fetch(`http://127.0.0.1:${webPort}/api/posts/${postCombined.id}`);
      const singlePost = (await singlePostResp.json()) as { id: string; title: string };
      expect(singlePost.id).toBe(postCombined.id);

      const byHandleResp = await fetch(`http://127.0.0.1:${webPort}/api/users/by-handle/ines_vox`);
      const byHandle = (await byHandleResp.json()) as { id: string };
      expect(byHandle.id).toBe(reg1.user.id);

      const statsResp = await fetch(`http://127.0.0.1:${webPort}/api/stats/me`, {
        headers: { Authorization: `Bearer ${reg1.token}` },
      });
      const statsJson = (await statsResp.json()) as { postsCount: number; followersCount: number };
      expect(statsJson.postsCount).toBe(1);
      expect(statsJson.followersCount).toBe(1);

      const mediaResp = await fetch(`http://127.0.0.1:${webPort}/media/vox/${posterPath}`);
      expect(mediaResp.status).toBe(200);
      expect(mediaResp.headers.get('content-type')).toContain('image/png');
    } finally {
      webServer.stop();
    }
  });
});
