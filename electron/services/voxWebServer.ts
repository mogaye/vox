import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import type { LibraryDatabase } from './database.js';
import type { RadioDatabase } from './radioDatabase.js';
import type { VoxSocialService } from './voxSocial.js';
import type { RadioPlanTier, RadioStationInput, RadioStatus } from '../../src/types/radio.js';
import { MIME_BY_EXT, ensurePlayableLocalPath } from './mediaUtils.js';
import { isPathWithinAuthorizedFolders } from './permissions.js';
import { buildPlaylistList, getPlaylistTracks } from './smartPlaylists.js';
import { applyFilters, parseNaturalSearchQuery, sortTracks } from './searchEngine.js';

function sendJson(res: http.ServerResponse, status: number, data: unknown): void {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function sendError(res: http.ServerResponse, status: number, message: string): void {
  sendJson(res, status, { error: message });
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > 35 * 1024 * 1024) {
        reject(new Error('Charge utile trop volumineuse (max 35 Mo).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8').trim();
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        reject(new Error('Corps JSON invalide.'));
      }
    });
    req.on('error', reject);
  });
}

function streamNodeFileWithRange(
  filePath: string,
  req: http.IncomingMessage,
  res: http.ServerResponse,
  contentType: string,
  cacheControl = 'no-cache'
): void {
  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    if (match) {
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(Number.parseInt(match[2], 10), fileSize - 1) : fileSize - 1;
      if (start >= fileSize || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': String(end - start + 1),
        'Content-Type': contentType,
        'Cache-Control': cacheControl,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }
  }

  const headers: http.OutgoingHttpHeaders = {
    'Accept-Ranges': 'bytes',
    'Content-Length': String(fileSize),
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
  };
  if (cacheControl.includes('no-store')) {
    headers.Pragma = 'no-cache';
    headers.Expires = '0';
  }

  res.writeHead(200, headers);
  fs.createReadStream(filePath).pipe(res);
}

export class VoxWebServer {
  private server: http.Server | null = null;
  private boundPort: number | null = null;

  constructor(
    private db: LibraryDatabase,
    private vox: VoxSocialService,
    private distDir: string,
    private voxMediaDir: string,
    private artworkCacheDir: string,
    private transcodeCacheDir: string,
    private radioDb?: RadioDatabase
  ) {}

  getPort(): number | null {
    return this.boundPort;
  }

  async start(preferredPort = 3000, host = '127.0.0.1'): Promise<number> {
    if (this.server) return this.boundPort ?? preferredPort;

    const handler = async (req: http.IncomingMessage, res: http.ServerResponse) => {
      try {
        const url = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`);
        let rawPathname: string;
        try {
          rawPathname = decodeURIComponent(url.pathname);
        } catch {
          sendError(res, 400, 'URL invalide.');
          return;
        }
        const collapsed = rawPathname.replace(/\/{2,}/g, '/');
        const pathname = collapsed.length > 1 ? collapsed.replace(/\/+$/, '') : collapsed;
        const method = (req.method ?? 'GET').toUpperCase();
        const authHeader = req.headers.authorization;
        const token =
          authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : url.searchParams.get('token');
        const viewer = this.vox.getUserFromToken(token);

        // ---- Médias sociaux VOX ----
        if (pathname.startsWith('/media/vox/')) {
          const rel = pathname.slice('/media/vox/'.length);
          const resolved = path.resolve(this.voxMediaDir, rel);
          const base = path.resolve(this.voxMediaDir);
          if (!resolved.startsWith(base + path.sep) || !fs.existsSync(resolved)) {
            res.writeHead(404);
            res.end('Not found');
            return;
          }
          const ext = path.extname(resolved).toLowerCase();
          streamNodeFileWithRange(resolved, req, res, MIME_BY_EXT[ext] ?? 'application/octet-stream');
          return;
        }

        if (pathname.startsWith('/media/artwork/')) {
          const safeName = path.basename(pathname.slice('/media/artwork/'.length));
          const fullArt = path.resolve(this.artworkCacheDir, safeName);
          if (!fullArt.startsWith(path.resolve(this.artworkCacheDir)) || !fs.existsSync(fullArt)) {
            res.writeHead(404);
            res.end('Not found');
            return;
          }
          const ext = path.extname(fullArt).toLowerCase();
          streamNodeFileWithRange(fullArt, req, res, MIME_BY_EXT[ext] ?? 'image/jpeg');
          return;
        }

        if (pathname.startsWith('/media/track/')) {
          const trackId = path.basename(pathname.slice('/media/track/'.length));
          const track = this.db.getTrackById(trackId);
          if (!track || !fs.existsSync(track.path)) {
            res.writeHead(404);
            res.end('Audio file not found');
            return;
          }
          const authorized = this.db
            .listAuthorizedFolders()
            .filter((f) => f.enabled)
            .map((f) => f.path);
          if (!isPathWithinAuthorizedFolders(track.path, authorized)) {
            res.writeHead(403);
            res.end('Forbidden');
            return;
          }
          const playable = await ensurePlayableLocalPath(track.path, track.id, this.transcodeCacheDir);
          streamNodeFileWithRange(playable.path, req, res, playable.mime);
          return;
        }

        // ---- API REST VOX ----
        if (pathname.startsWith('/api/')) {
          if (method === 'OPTIONS') {
            res.writeHead(204, {
              'Cache-Control': 'no-store',
              Allow: 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
            });
            res.end();
            return;
          }

          if (pathname === '/api/health' && method === 'GET') {
            sendJson(res, 200, { ok: true, service: 'vox', usersCount: this.vox.getRegisteredUsersCount() });
            return;
          }

          // Auth
          if (pathname === '/api/auth/status') {
            if (method !== 'GET') return sendError(res, 405, 'Méthode non autorisée.');
            sendJson(res, 200, { user: viewer, usersCount: this.vox.getRegisteredUsersCount() });
            return;
          }
          if (pathname === '/api/auth/register') {
            if (method !== 'POST') return sendError(res, 405, 'Méthode non autorisée.');
            try {
              const b = await readJsonBody(req);
              const result = this.vox.registerUser({
                handle: String(b.handle ?? ''),
                displayName: String(b.displayName ?? ''),
                email: typeof b.email === 'string' && b.email.trim() ? b.email : undefined,
                password: String(b.password ?? ''),
                country: typeof b.country === 'string' ? b.country : '',
                language: typeof b.language === 'string' ? b.language : 'fr',
                bio: typeof b.bio === 'string' ? b.bio : '',
              });
              sendJson(res, 201, result);
            } catch (authErr) {
              const msg = authErr instanceof Error ? authErr.message : 'Erreur lors de la création du compte.';
              const lower = msg.toLowerCase();
              const status = lower.includes('déjà utilisé') ? 409 : 400;
              sendError(res, status, msg);
            }
            return;
          }
          if (pathname === '/api/auth/login') {
            if (method !== 'POST') return sendError(res, 405, 'Méthode non autorisée.');
            try {
              const b = await readJsonBody(req);
              const result = this.vox.loginUser(String(b.identifier ?? ''), String(b.password ?? ''));
              sendJson(res, 200, result);
            } catch (authErr) {
              const msg = authErr instanceof Error ? authErr.message : 'Identifiant ou mot de passe incorrect.';
              const lower = msg.toLowerCase();
              const status = lower.includes('suspendu') ? 403 : 401;
              sendError(res, status, msg);
            }
            return;
          }
          if (pathname === '/api/auth/logout') {
            if (method !== 'POST') return sendError(res, 405, 'Méthode non autorisée.');
            if (token) this.vox.logoutSession(token);
            sendJson(res, 200, { ok: true });
            return;
          }

          // Users & Profiles
          if (pathname === '/api/users' && method === 'GET') {
            const q = url.searchParams.get('q') ?? '';
            sendJson(res, 200, this.vox.listUsers(viewer?.id ?? null, q));
            return;
          }
          if (pathname === '/api/users/me' && method === 'PATCH') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const b = await readJsonBody(req);
            const updated = this.vox.updateUserProfile(viewer.id, b as Parameters<VoxSocialService['updateUserProfile']>[1]);
            sendJson(res, 200, updated);
            return;
          }
          if (pathname.startsWith('/api/users/') && pathname.endsWith('/follow') && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const targetId = pathname.slice('/api/users/'.length, -'/follow'.length);
            const following = this.vox.toggleFollow(viewer.id, targetId);
            sendJson(res, 200, { following });
            return;
          }
          if (pathname === '/api/users/blocked' && method === 'GET') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            sendJson(res, 200, this.vox.listBlockedUsers(viewer.id));
            return;
          }
          if (pathname.startsWith('/api/users/by-handle/') && method === 'GET') {
            const handle = pathname.slice('/api/users/by-handle/'.length);
            const user = this.vox.getUserByHandle(handle, viewer?.id ?? null);
            if (!user) return sendError(res, 404, 'Utilisateur introuvable.');
            sendJson(res, 200, user);
            return;
          }
          if (pathname.startsWith('/api/users/') && pathname.endsWith('/followers') && method === 'GET') {
            const uid = pathname.slice('/api/users/'.length, -'/followers'.length);
            sendJson(res, 200, this.vox.listFollowers(uid, viewer?.id ?? null));
            return;
          }
          if (pathname.startsWith('/api/users/') && pathname.endsWith('/following') && method === 'GET') {
            const uid = pathname.slice('/api/users/'.length, -'/following'.length);
            sendJson(res, 200, this.vox.listFollowing(uid, viewer?.id ?? null));
            return;
          }
          if (pathname.startsWith('/api/users/') && method === 'GET') {
            const uid = pathname.slice('/api/users/'.length);
            const user = this.vox.getUserById(uid, viewer?.id ?? null);
            if (!user) return sendError(res, 404, 'Utilisateur introuvable.');
            sendJson(res, 200, user);
            return;
          }
          if (pathname === '/api/stats/me' && method === 'GET') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            sendJson(res, 200, this.vox.getPersonalStats(viewer.id));
            return;
          }

          // Media upload for social posts
          if (pathname === '/api/media/upload' && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const b = await readJsonBody(req);
            const rel = this.vox.saveMediaBase64(
              String(b.dataUrl ?? ''),
              String(b.ext ?? 'png'),
              String(b.subfolder ?? 'uploads')
            );
            sendJson(res, 201, { path: rel });
            return;
          }

          // Feed & Posts
          if (pathname === '/api/posts' && method === 'GET') {
            const posts = this.vox.listFeedPosts({
              viewerId: viewer?.id ?? null,
              tab: (url.searchParams.get('tab') as 'for_you' | 'following' | 'trending' | 'world') || 'for_you',
              kind: (url.searchParams.get('kind') as 'all') || 'all',
              category: url.searchParams.get('category') || 'all',
              language: url.searchParams.get('language') || 'all',
              authorId: url.searchParams.get('authorId') || undefined,
              query: url.searchParams.get('q') || '',
              status: (url.searchParams.get('status') as 'published' | 'draft') || 'published',
            });
            sendJson(res, 200, posts);
            return;
          }
          if (pathname === '/api/posts' && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const b = await readJsonBody(req);
            const created = this.vox.createPost(viewer.id, b as unknown as Parameters<VoxSocialService['createPost']>[1]);
            sendJson(res, 201, created);
            return;
          }
          if (pathname.startsWith('/api/posts/') && pathname.endsWith('/like') && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const postId = pathname.slice('/api/posts/'.length, -'/like'.length);
            sendJson(res, 200, { liked: this.vox.togglePostLike(postId, viewer.id) });
            return;
          }
          if (pathname.startsWith('/api/posts/') && pathname.endsWith('/save') && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const postId = pathname.slice('/api/posts/'.length, -'/save'.length);
            const b = await readJsonBody(req);
            sendJson(res, 200, {
              saved: this.vox.toggleSavePost(viewer.id, postId, typeof b.collectionId === 'string' ? b.collectionId : undefined),
            });
            return;
          }
          if (pathname.startsWith('/api/posts/') && pathname.endsWith('/comments') && method === 'GET') {
            const postId = pathname.slice('/api/posts/'.length, -'/comments'.length);
            sendJson(res, 200, this.vox.listComments(postId, viewer?.id ?? null));
            return;
          }
          if (pathname.startsWith('/api/posts/') && pathname.endsWith('/comments') && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const postId = pathname.slice('/api/posts/'.length, -'/comments'.length);
            const b = await readJsonBody(req);
            const comment = this.vox.addComment(
              postId,
              viewer.id,
              String(b.body ?? ''),
              typeof b.parentId === 'string' ? b.parentId : null
            );
            sendJson(res, 201, comment);
            return;
          }
          if (pathname.startsWith('/api/posts/') && method === 'GET') {
            const postId = pathname.slice('/api/posts/'.length);
            const post = this.vox.getPostById(postId, viewer?.id ?? null);
            if (!post) return sendError(res, 404, 'Publication introuvable.');
            sendJson(res, 200, post);
            return;
          }
          if (pathname.startsWith('/api/posts/') && method === 'DELETE') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const postId = pathname.slice('/api/posts/'.length);
            this.vox.deletePost(postId, viewer.id, viewer.role === 'admin');
            sendJson(res, 200, { ok: true });
            return;
          }

          // Comments actions
          if (pathname.startsWith('/api/comments/') && pathname.endsWith('/like') && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const cid = pathname.slice('/api/comments/'.length, -'/like'.length);
            sendJson(res, 200, { liked: this.vox.toggleCommentLike(cid, viewer.id) });
            return;
          }
          if (pathname.startsWith('/api/comments/') && method === 'DELETE') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const cid = pathname.slice('/api/comments/'.length);
            this.vox.deleteComment(cid, viewer.id, viewer.role === 'admin');
            sendJson(res, 200, { ok: true });
            return;
          }

          // Collections
          if (pathname === '/api/collections' && method === 'GET') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            sendJson(res, 200, this.vox.listCollections(viewer.id));
            return;
          }
          if (pathname === '/api/collections' && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const b = await readJsonBody(req);
            sendJson(res, 201, this.vox.createCollection(viewer.id, String(b.name ?? '')));
            return;
          }
          if (pathname === '/api/collections/posts' && method === 'GET') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const cid = url.searchParams.get('collectionId') || undefined;
            sendJson(res, 200, this.vox.getCollectionPosts(viewer.id, cid));
            return;
          }

          // Messaging
          if (pathname === '/api/conversations' && method === 'GET') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const includeArchived = url.searchParams.get('archived') === '1';
            sendJson(res, 200, this.vox.listConversations(viewer.id, includeArchived));
            return;
          }
          if (pathname === '/api/conversations/direct' && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const b = await readJsonBody(req);
            sendJson(res, 200, this.vox.getOrCreateDirectConversation(viewer.id, String(b.otherUserId ?? '')));
            return;
          }
          if (pathname.startsWith('/api/conversations/') && pathname.endsWith('/messages') && method === 'GET') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const convId = pathname.slice('/api/conversations/'.length, -'/messages'.length);
            sendJson(res, 200, this.vox.listMessages(convId, viewer.id));
            return;
          }
          if (pathname.startsWith('/api/conversations/') && pathname.endsWith('/messages') && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const convId = pathname.slice('/api/conversations/'.length, -'/messages'.length);
            const b = await readJsonBody(req);
            sendJson(
              res,
              201,
              this.vox.sendMessage(convId, viewer.id, b as unknown as Parameters<VoxSocialService['sendMessage']>[2])
            );
            return;
          }
          if (pathname.startsWith('/api/conversations/') && pathname.endsWith('/archive') && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const convId = pathname.slice('/api/conversations/'.length, -'/archive'.length);
            sendJson(res, 200, { archived: this.vox.toggleArchiveConversation(convId, viewer.id) });
            return;
          }
          if (pathname.startsWith('/api/users/') && pathname.endsWith('/block') && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const targetId = pathname.slice('/api/users/'.length, -'/block'.length);
            sendJson(res, 200, { blocked: this.vox.toggleBlockUser(viewer.id, targetId) });
            return;
          }

          // Notifications
          if (pathname === '/api/notifications' && method === 'GET') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            sendJson(res, 200, this.vox.listNotifications(viewer.id));
            return;
          }
          if (pathname === '/api/notifications/read' && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const b = await readJsonBody(req);
            this.vox.markNotificationRead(viewer.id, typeof b.notifId === 'string' ? b.notifId : undefined);
            sendJson(res, 200, { ok: true });
            return;
          }

          // Reports & Admin
          if (pathname === '/api/reports' && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const b = await readJsonBody(req);
            sendJson(
              res,
              201,
              this.vox.createReport(
                viewer.id,
                b.targetType as 'post' | 'comment' | 'user',
                String(b.targetId ?? ''),
                String(b.reason ?? '')
              )
            );
            return;
          }
          if (pathname === '/api/admin/stats' && method === 'GET') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            sendJson(res, 200, this.vox.getAdminStats(viewer.id));
            return;
          }
          if (pathname === '/api/admin/users' && method === 'GET') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            sendJson(res, 200, this.vox.adminListAllUsers(viewer.id));
            return;
          }
          if (pathname.startsWith('/api/admin/users/') && pathname.endsWith('/suspend') && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const uid = pathname.slice('/api/admin/users/'.length, -'/suspend'.length);
            sendJson(res, 200, { suspended: this.vox.adminToggleSuspendUser(viewer.id, uid) });
            return;
          }
          if (pathname === '/api/admin/reports' && method === 'GET') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            sendJson(res, 200, this.vox.adminListReports(viewer.id));
            return;
          }
          if (pathname.startsWith('/api/admin/reports/') && pathname.endsWith('/resolve') && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const rid = pathname.slice('/api/admin/reports/'.length, -'/resolve'.length);
            const b = await readJsonBody(req);
            this.vox.adminResolveReport(
              viewer.id,
              rid,
              b.action as 'remove_target' | 'dismiss',
              typeof b.note === 'string' ? b.note : ''
            );
            sendJson(res, 200, { ok: true });
            return;
          }

          // Stories 24h
          if (pathname === '/api/stories' && method === 'GET') {
            sendJson(res, 200, this.vox.listActiveStories(viewer?.id ?? null));
            return;
          }
          if (pathname === '/api/stories' && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const b = await readJsonBody(req);
            const created = this.vox.createStory(viewer.id, {
              kind: (b.kind as 'image' | 'text' | 'audio') || 'text',
              mediaPath: typeof b.mediaPath === 'string' ? b.mediaPath : null,
              caption: typeof b.caption === 'string' ? b.caption : '',
              bgGradient: typeof b.bgGradient === 'string' ? b.bgGradient : undefined,
              durationSec: typeof b.durationSec === 'number' ? b.durationSec : null,
            });
            sendJson(res, 201, created);
            return;
          }
          if (pathname.startsWith('/api/stories/') && pathname.endsWith('/view') && method === 'POST') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const sid = pathname.slice('/api/stories/'.length, -'/view'.length);
            this.vox.markStoryViewed(sid, viewer.id);
            sendJson(res, 200, { ok: true });
            return;
          }
          if (pathname.startsWith('/api/stories/') && method === 'DELETE') {
            if (!viewer) return sendError(res, 401, 'Connexion requise.');
            const sid = pathname.slice('/api/stories/'.length);
            this.vox.deleteStory(sid, viewer.id);
            sendJson(res, 200, { ok: true });
            return;
          }

          // Groupes communautaires
          if (pathname.startsWith('/api/groups')) {
            try {
              if (pathname === '/api/groups' && method === 'GET') {
                sendJson(res, 200, this.vox.listGroups(viewer?.id ?? null, url.searchParams.get('q') ?? ''));
                return;
              }
              if (pathname === '/api/groups' && method === 'POST') {
                if (!viewer) return sendError(res, 401, 'Connexion requise pour créer un groupe.');
                const b = await readJsonBody(req);
                sendJson(
                  res,
                  201,
                  this.vox.createGroup(viewer.id, {
                    name: String(b.name ?? ''),
                    description: String(b.description ?? ''),
                    category: String(b.category ?? 'Général'),
                    privacy: b.privacy === 'private' ? 'private' : 'public',
                  })
                );
                return;
              }
              if (pathname.startsWith('/api/groups/') && pathname.endsWith('/join') && method === 'POST') {
                if (!viewer) return sendError(res, 401, 'Connexion requise.');
                const gid = pathname.slice('/api/groups/'.length, -'/join'.length);
                sendJson(res, 200, this.vox.toggleGroupMembership(gid, viewer.id));
                return;
              }
              if (pathname.startsWith('/api/groups/') && pathname.endsWith('/posts') && method === 'GET') {
                const gid = pathname.slice('/api/groups/'.length, -'/posts'.length);
                sendJson(res, 200, this.vox.listGroupPosts(gid, viewer?.id ?? null));
                return;
              }
              if (pathname.startsWith('/api/groups/') && pathname.endsWith('/posts') && method === 'POST') {
                if (!viewer) return sendError(res, 401, 'Connexion requise.');
                const gid = pathname.slice('/api/groups/'.length, -'/posts'.length);
                const b = await readJsonBody(req);
                sendJson(res, 201, this.vox.createGroupPost(gid, viewer.id, String(b.body ?? '')));
                return;
              }
              return sendError(res, 404, 'Route groupe introuvable.');
            } catch (grpErr) {
              const msg = grpErr instanceof Error ? grpErr.message : 'Erreur groupe';
              const lower = msg.toLowerCase();
              const status = lower.includes('introuvable') ? 404 : lower.includes('rejoignez') ? 403 : 400;
              return sendError(res, status, msg);
            }
          }

          // Pages suivies / publiques
          if (pathname.startsWith('/api/pages')) {
            try {
              if (pathname === '/api/pages' && method === 'GET') {
                const onlyFollowed = url.searchParams.get('followed') === '1';
                sendJson(res, 200, this.vox.listPages(viewer?.id ?? null, url.searchParams.get('q') ?? '', onlyFollowed));
                return;
              }
              if (pathname === '/api/pages' && method === 'POST') {
                if (!viewer) return sendError(res, 401, 'Connexion requise pour créer une page.');
                const b = await readJsonBody(req);
                sendJson(
                  res,
                  201,
                  this.vox.createPage(viewer.id, {
                    name: String(b.name ?? ''),
                    category: String(b.category ?? 'Général'),
                    description: String(b.description ?? ''),
                  })
                );
                return;
              }
              if (pathname.startsWith('/api/pages/') && pathname.endsWith('/follow') && method === 'POST') {
                if (!viewer) return sendError(res, 401, 'Connexion requise.');
                const pid = pathname.slice('/api/pages/'.length, -'/follow'.length);
                sendJson(res, 200, this.vox.togglePageFollow(pid, viewer.id));
                return;
              }
              if (pathname.startsWith('/api/pages/') && pathname.endsWith('/posts') && method === 'GET') {
                const pid = pathname.slice('/api/pages/'.length, -'/posts'.length);
                sendJson(res, 200, this.vox.listPagePosts(pid, viewer?.id ?? null));
                return;
              }
              if (pathname.startsWith('/api/pages/') && pathname.endsWith('/posts') && method === 'POST') {
                if (!viewer) return sendError(res, 401, 'Connexion requise.');
                const pid = pathname.slice('/api/pages/'.length, -'/posts'.length);
                const b = await readJsonBody(req);
                sendJson(res, 201, this.vox.createPagePost(pid, viewer.id, String(b.body ?? '')));
                return;
              }
              return sendError(res, 404, 'Route page introuvable.');
            } catch (pageErr) {
              const msg = pageErr instanceof Error ? pageErr.message : 'Erreur page';
              const lower = msg.toLowerCase();
              const status = lower.includes('introuvable') ? 404 : lower.includes('seul le créateur') ? 403 : 400;
              return sendError(res, status, msg);
            }
          }

          // Local audio read endpoints for Web browser synchronized view
          if (pathname === '/api/library/tracks' && method === 'GET') {
            sendJson(res, 200, this.db.getAllTracks(false));
            return;
          }
          if (pathname === '/api/library/playlists' && method === 'GET') {
            sendJson(res, 200, buildPlaylistList(this.db));
            return;
          }
          if (pathname.startsWith('/api/library/playlists/') && method === 'GET') {
            const plId = pathname.slice('/api/library/playlists/'.length);
            sendJson(res, 200, getPlaylistTracks(this.db, plId));
            return;
          }
          if (pathname === '/api/library/query' && method === 'POST') {
            const b = await readJsonBody(req);
            const filters = b.filters as Parameters<typeof applyFilters>[1];
            const sort = b.sort as Parameters<typeof sortTracks>[1];
            const allTracks = this.db.getAllTracks(false);
            const natural = parseNaturalSearchQuery(filters.searchQuery);
            const qSnip = natural.textTokens.join(' ').trim();
            const snips = qSnip.length >= 2 ? this.db.searchTranscriptSnippets(qSnip) : {};
            const filtered = applyFilters(allTracks, filters, snips);
            const sorted = sortTracks(filtered, sort);
            sendJson(res, 200, {
              tracks: sorted,
              matchedTranscriptSnippets: snips,
              interpretedFiltersSummary: natural.summaryParts.length > 0 ? natural.summaryParts.join(' • ') : null,
            });
            return;
          }
          if (pathname === '/api/settings' && method === 'GET') {
            sendJson(res, 200, this.db.getSettings());
            return;
          }
          if (pathname === '/api/settings' && method === 'PATCH') {
            const b = await readJsonBody(req);
            sendJson(res, 200, this.db.updateSettings(b));
            return;
          }

          // ---- RESONO RADIO (catalogue indépendant sans API externe) ----
          if (pathname.startsWith('/api/radio/')) {
            if (!this.radioDb) {
              return sendError(res, 503, 'Base de données RESONO RADIO indisponible.');
            }
            try {
            const radioUserKey = viewer?.id ?? (url.searchParams.get('guestKey')?.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'guest');
            const bodyGuestHeader = typeof req.headers['x-radio-client'] === 'string'
              ? req.headers['x-radio-client'].replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
              : '';
            const userKey = viewer?.id ?? (bodyGuestHeader || radioUserKey);

            // Lecture publique du catalogue
            if (pathname === '/api/radio/facets' && method === 'GET') {
              sendJson(res, 200, this.radioDb.getFacets());
              return;
            }
            if (pathname === '/api/radio/highlights' && method === 'GET') {
              sendJson(res, 200, this.radioDb.getHighlights(userKey));
              return;
            }
            if (pathname === '/api/radio/stations' && method === 'GET') {
              sendJson(
                res,
                200,
                this.radioDb.listStations(
                  {
                    query: url.searchParams.get('q') ?? '',
                    continent: url.searchParams.get('continent') ?? 'all',
                    country: url.searchParams.get('country') ?? 'all',
                    city: url.searchParams.get('city') ?? '',
                    language: url.searchParams.get('language') ?? 'all',
                    category: url.searchParams.get('category') ?? 'all',
                    genre: url.searchParams.get('genre') ?? 'all',
                    sort: (url.searchParams.get('sort') as 'popular' | 'recent' | 'name_asc' | 'country_asc') || 'popular',
                    limit: Number(url.searchParams.get('limit') || 48),
                    offset: Number(url.searchParams.get('offset') || 0),
                  },
                  userKey,
                  false
                )
              );
              return;
            }
            if (pathname.startsWith('/api/radio/stations/') && pathname.endsWith('/play') && method === 'POST') {
              const sid = pathname.slice('/api/radio/stations/'.length, -'/play'.length);
              const b = await readJsonBody(req);
              const historyId = this.radioDb.recordPlay(userKey, sid, Number(b.listenedSec ?? 0));
              sendJson(res, 201, { ok: true, historyId });
              return;
            }
            if (pathname.startsWith('/api/radio/stations/') && method === 'GET') {
              const sid = pathname.slice('/api/radio/stations/'.length);
              const st = this.radioDb.getStationById(sid, userKey);
              if (!st) return sendError(res, 404, 'Station introuvable.');
              sendJson(res, 200, st);
              return;
            }

            // Favoris
            if (pathname === '/api/radio/favorites' && method === 'GET') {
              sendJson(res, 200, this.radioDb.listFavorites(userKey));
              return;
            }
            if (pathname.startsWith('/api/radio/favorites/') && pathname.endsWith('/toggle') && method === 'POST') {
              const sid = pathname.slice('/api/radio/favorites/'.length, -'/toggle'.length);
              sendJson(res, 200, this.radioDb.toggleFavorite(userKey, viewer?.id ?? null, sid));
              return;
            }

            // Historique
            if (pathname === '/api/radio/history' && method === 'GET') {
              const isPremium = this.radioDb.getUserPlan(viewer?.id ?? null) === 'premium';
              const entries = this.radioDb.listHistory(userKey, isPremium ? 200 : 25);
              const stats = isPremium ? this.radioDb.getHistoryStats(userKey) : null;
              sendJson(res, 200, { entries, stats, advanced: isPremium });
              return;
            }
            if (pathname === '/api/radio/history' && method === 'DELETE') {
              this.radioDb.clearHistory(userKey);
              sendJson(res, 200, { ok: true });
              return;
            }

            // Listes personnalisées (Premium + connecté)
            if (pathname === '/api/radio/playlists' && method === 'GET') {
              if (!viewer) return sendError(res, 401, 'Connexion requise pour accéder à vos listes.');
              sendJson(res, 200, this.radioDb.listPlaylists(viewer.id));
              return;
            }
            if (pathname === '/api/radio/playlists' && method === 'POST') {
              if (!viewer) return sendError(res, 401, 'Connexion requise.');
              const b = await readJsonBody(req);
              sendJson(
                res,
                201,
                this.radioDb.createPlaylist(viewer.id, String(b.name ?? ''), String(b.description ?? ''))
              );
              return;
            }
            if (pathname.startsWith('/api/radio/playlists/') && pathname.endsWith('/items') && method === 'POST') {
              if (!viewer) return sendError(res, 401, 'Connexion requise.');
              const pid = pathname.slice('/api/radio/playlists/'.length, -'/items'.length);
              const b = await readJsonBody(req);
              this.radioDb.addStationToPlaylist(viewer.id, pid, String(b.stationId ?? ''));
              sendJson(res, 200, { ok: true });
              return;
            }
            if (pathname.startsWith('/api/radio/playlists/') && pathname.includes('/items/') && method === 'DELETE') {
              if (!viewer) return sendError(res, 401, 'Connexion requise.');
              const rest = pathname.slice('/api/radio/playlists/'.length);
              const [pid, , sid] = rest.split('/');
              this.radioDb.removeStationFromPlaylist(viewer.id, pid, sid);
              sendJson(res, 200, { ok: true });
              return;
            }
            if (pathname.startsWith('/api/radio/playlists/') && method === 'GET') {
              if (!viewer) return sendError(res, 401, 'Connexion requise.');
              const pid = pathname.slice('/api/radio/playlists/'.length);
              sendJson(res, 200, this.radioDb.getPlaylistStations(viewer.id, pid));
              return;
            }
            if (pathname.startsWith('/api/radio/playlists/') && method === 'DELETE') {
              if (!viewer) return sendError(res, 401, 'Connexion requise.');
              const pid = pathname.slice('/api/radio/playlists/'.length);
              this.radioDb.deletePlaylist(viewer.id, pid);
              sendJson(res, 200, { ok: true });
              return;
            }

            // Plan Free / Premium & Réveil
            if (pathname === '/api/radio/plan' && method === 'GET') {
              sendJson(res, 200, this.radioDb.getPlanInfo(userKey, viewer?.id ?? null));
              return;
            }
            if (pathname === '/api/radio/plan/alarm' && method === 'POST') {
              if (!viewer) return sendError(res, 401, 'Connexion requise pour configurer le réveil radio.');
              const b = await readJsonBody(req);
              const saved = this.radioDb.saveAlarmConfig(userKey, viewer.id, {
                enabled: typeof b.enabled === 'boolean' ? b.enabled : undefined,
                timeHHMM: typeof b.timeHHMM === 'string' ? b.timeHHMM : undefined,
                stationId: b.stationId === null || typeof b.stationId === 'string' ? b.stationId : undefined,
                sleepMinutesDefault:
                  typeof b.sleepMinutesDefault === 'number' ? b.sleepMinutesDefault : undefined,
              });
              sendJson(res, 200, saved);
              return;
            }

            // Proposition utilisateur (soumise à validation admin)
            if (pathname === '/api/radio/submissions' && method === 'POST') {
              if (!viewer) return sendError(res, 401, 'Connectez-vous pour proposer une nouvelle radio.');
              const b = await readJsonBody(req);
              const created = this.radioDb.createSubmission(
                { id: viewer.id, handle: viewer.handle, displayName: viewer.displayName },
                b as unknown as RadioStationInput
              );
              sendJson(res, 201, created);
              return;
            }

            // Routes réservées aux administrateurs
            if (pathname.startsWith('/api/radio/admin/')) {
              if (!viewer) return sendError(res, 401, 'Connexion requise.');
              if (viewer.role !== 'admin') return sendError(res, 403, 'Accès réservé à l’administration RESONO.');

              if (pathname === '/api/radio/admin/stats' && method === 'GET') {
                sendJson(res, 200, this.radioDb.getAdminStats());
                return;
              }
              if (pathname === '/api/radio/admin/stations' && method === 'GET') {
                sendJson(
                  res,
                  200,
                  this.radioDb.listStations(
                    {
                      query: url.searchParams.get('q') ?? '',
                      continent: url.searchParams.get('continent') ?? 'all',
                      country: url.searchParams.get('country') ?? 'all',
                      category: url.searchParams.get('category') ?? 'all',
                      status: (url.searchParams.get('status') as RadioStatus | 'all') || 'all',
                      sort: (url.searchParams.get('sort') as 'popular' | 'recent' | 'name_asc' | 'country_asc') || 'recent',
                      limit: Number(url.searchParams.get('limit') || 100),
                      offset: Number(url.searchParams.get('offset') || 0),
                    },
                    viewer.id,
                    true
                  )
                );
                return;
              }
              if (pathname === '/api/radio/admin/stations' && method === 'POST') {
                const b = await readJsonBody(req);
                sendJson(res, 201, this.radioDb.createStation(b as unknown as RadioStationInput));
                return;
              }
              if (pathname.startsWith('/api/radio/admin/stations/') && method === 'PATCH') {
                const sid = pathname.slice('/api/radio/admin/stations/'.length);
                const b = await readJsonBody(req);
                sendJson(res, 200, this.radioDb.updateStation(sid, b as unknown as Partial<RadioStationInput>));
                return;
              }
              if (pathname.startsWith('/api/radio/admin/stations/') && method === 'DELETE') {
                const sid = pathname.slice('/api/radio/admin/stations/'.length);
                this.radioDb.deleteStation(sid);
                sendJson(res, 200, { ok: true });
                return;
              }
              if (pathname === '/api/radio/admin/import' && method === 'POST') {
                const b = await readJsonBody(req);
                const format = b.format === 'csv' ? 'csv' : 'json';
                const content = String(b.content ?? '');
                const defaultStatus = (b.defaultStatus as RadioStatus) || 'to_verify';
                if (!content.trim()) return sendError(res, 400, 'Contenu d’importation vide.');
                sendJson(res, 200, this.radioDb.bulkImport(format, content, defaultStatus));
                return;
              }
              if (pathname === '/api/radio/admin/duplicates' && method === 'GET') {
                sendJson(res, 200, this.radioDb.detectDuplicates());
                return;
              }
              if (pathname.startsWith('/api/radio/admin/verify/') && method === 'POST') {
                const sid = pathname.slice('/api/radio/admin/verify/'.length);
                const result = await this.radioDb.verifyStationStream(sid);
                sendJson(res, 200, result);
                return;
              }
              if (pathname === '/api/radio/admin/verify-batch' && method === 'POST') {
                const b = await readJsonBody(req);
                const ids = Array.isArray(b.stationIds)
                  ? b.stationIds.map(String).slice(0, 20)
                  : [];
                const results = [];
                for (const id of ids) {
                  try {
                    results.push(await this.radioDb.verifyStationStream(id));
                  } catch (err) {
                    results.push({
                      stationId: id,
                      ok: false,
                      status: 'to_verify' as RadioStatus,
                      httpCode: null,
                      contentType: null,
                      message: err instanceof Error ? err.message : 'Erreur',
                      checkedAt: Date.now(),
                    });
                  }
                }
                sendJson(res, 200, { results });
                return;
              }
              if (pathname === '/api/radio/admin/submissions' && method === 'GET') {
                const st = (url.searchParams.get('status') as 'pending' | 'approved' | 'rejected' | 'all') || 'all';
                sendJson(res, 200, this.radioDb.listSubmissions(st));
                return;
              }
              if (pathname.startsWith('/api/radio/admin/submissions/') && pathname.endsWith('/approve') && method === 'POST') {
                const subId = pathname.slice('/api/radio/admin/submissions/'.length, -'/approve'.length);
                const b = await readJsonBody(req);
                sendJson(res, 200, this.radioDb.approveSubmission(subId, String(b.note ?? '')));
                return;
              }
              if (pathname.startsWith('/api/radio/admin/submissions/') && pathname.endsWith('/reject') && method === 'POST') {
                const subId = pathname.slice('/api/radio/admin/submissions/'.length, -'/reject'.length);
                const b = await readJsonBody(req);
                this.radioDb.rejectSubmission(subId, String(b.note ?? ''));
                sendJson(res, 200, { ok: true });
                return;
              }
              if (pathname === '/api/radio/admin/plans' && method === 'GET') {
                sendJson(res, 200, {
                  users: this.vox.adminListAllUsers(viewer.id),
                  plans: this.radioDb.listUserPlans(),
                });
                return;
              }
              if (pathname.startsWith('/api/radio/admin/users/') && pathname.endsWith('/plan') && method === 'POST') {
                const uid = pathname.slice('/api/radio/admin/users/'.length, -'/plan'.length);
                const b = await readJsonBody(req);
                const plan: RadioPlanTier = b.plan === 'premium' ? 'premium' : 'free';
                sendJson(res, 200, this.radioDb.setUserPlan(uid, plan));
                return;
              }
              return sendError(res, 404, 'Route admin radio introuvable.');
            }

            return sendError(res, 404, 'Route radio introuvable.');
            } catch (radioErr) {
              const msg = radioErr instanceof Error ? radioErr.message : 'Erreur radio';
              const lower = msg.toLowerCase();
              const status =
                lower.includes('réservé') || lower.includes('limitée') || lower.includes('offre free')
                  ? 403
                  : lower.includes('introuvable')
                    ? 404
                    : lower.includes('existe déjà') || lower.includes('doublon')
                      ? 409
                      : 400;
              return sendError(res, status, msg);
            }
          }

          return sendError(res, 404, 'Route API introuvable.');
        }

        // ---- Fichiers statiques du site Web responsive (dist/) ----
        const relStatic = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
        let staticPath = path.resolve(this.distDir, relStatic);
        if (!staticPath.startsWith(path.resolve(this.distDir)) || !fs.existsSync(staticPath) || fs.statSync(staticPath).isDirectory()) {
          staticPath = path.resolve(this.distDir, 'index.html');
        }
        if (fs.existsSync(staticPath)) {
          const ext = path.extname(staticPath).toLowerCase();
          const isHtml = ext === '.html';
          const isHashedAsset = pathname.startsWith('/assets/');
          const cacheHeader = isHtml
            ? 'no-store, no-cache, must-revalidate, max-age=0'
            : isHashedAsset
              ? 'public, max-age=31536000, immutable'
              : 'no-cache';
          streamNodeFileWithRange(staticPath, req, res, MIME_BY_EXT[ext] ?? 'application/octet-stream', cacheHeader);
          return;
        }
        res.writeHead(404);
        res.end('Build web introuvable (npm run build:web)');
      } catch (err) {
        sendError(res, 500, err instanceof Error ? err.message : 'Erreur serveur');
      }
    };

    const tryListen = (port: number): Promise<number> =>
      new Promise((resolve, reject) => {
        const srv = http.createServer(handler);
        srv.once('error', (err: NodeJS.ErrnoException) => {
          if (err.code === 'EADDRINUSE' && port !== 0) {
            resolve(tryListen(0));
          } else {
            reject(err);
          }
        });
        srv.listen(port, host, () => {
          this.server = srv;
          const addr = srv.address();
          this.boundPort = typeof addr === 'object' && addr ? addr.port : port;
          resolve(this.boundPort);
        });
      });

    return tryListen(preferredPort);
  }

  stop(): void {
    this.server?.close();
    this.server = null;
    this.boundPort = null;
  }
}
