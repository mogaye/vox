import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { protocol } from 'electron';
import { LibraryDatabase } from './database.js';
import { isPathWithinAuthorizedFolders } from './permissions.js';
import { MIME_BY_EXT, ensurePlayableLocalPath } from './mediaUtils.js';

export function serveFileWithRange(filePath: string, request: Request, contentType: string): Response {
  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const rangeHeader = request.headers.get('range');

  if (rangeHeader) {
    const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
    if (match) {
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(Number.parseInt(match[2], 10), fileSize - 1) : fileSize - 1;
      if (start >= fileSize || start > end) {
        return new Response(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${fileSize}` },
        });
      }
      const chunkSize = end - start + 1;
      const nodeStream = fs.createReadStream(filePath, { start, end });
      const webStream = Readable.toWeb(nodeStream) as ReadableStream;
      return new Response(webStream, {
        status: 206,
        headers: {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(chunkSize),
          'Content-Type': contentType,
          'Cache-Control': 'no-cache',
        },
      });
    }
  }

  const nodeStream = fs.createReadStream(filePath);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream;
  return new Response(webStream, {
    status: 200,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Length': String(fileSize),
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
    },
  });
}

export function registerAetherMediaProtocol(
  db: LibraryDatabase,
  artworkCacheDir: string,
  transcodeCacheDir: string,
  voxMediaDir: string
): void {
  protocol.handle('aether-media', async (request) => {
    try {
      const url = new URL(request.url);
      const kind = url.hostname;
      const targetId = decodeURIComponent(url.pathname.replace(/^\/+/, ''));

      if (kind === 'artwork') {
        const safeName = path.basename(targetId);
        const fullArt = path.resolve(artworkCacheDir, safeName);
        if (!fullArt.startsWith(path.resolve(artworkCacheDir)) || !fs.existsSync(fullArt)) {
          return new Response('Not found', { status: 404 });
        }
        const ext = path.extname(fullArt).toLowerCase();
        return serveFileWithRange(fullArt, request, MIME_BY_EXT[ext] ?? 'image/jpeg');
      }

      if (kind === 'vox') {
        const resolved = path.resolve(voxMediaDir, targetId);
        const base = path.resolve(voxMediaDir);
        if (!resolved.startsWith(base + path.sep) || !fs.existsSync(resolved)) {
          return new Response('Not found', { status: 404 });
        }
        const ext = path.extname(resolved).toLowerCase();
        return serveFileWithRange(resolved, request, MIME_BY_EXT[ext] ?? 'application/octet-stream');
      }

      if (kind === 'track') {
        const track = db.getTrackById(targetId);
        if (!track || !fs.existsSync(track.path)) {
          return new Response('Audio file not found', { status: 404 });
        }
        const authorizedRoots = db
          .listAuthorizedFolders()
          .filter((f) => f.enabled)
          .map((f) => f.path);
        if (!isPathWithinAuthorizedFolders(track.path, authorizedRoots)) {
          return new Response('Unauthorized folder access', { status: 403 });
        }

        const playable = await ensurePlayableLocalPath(track.path, track.id, transcodeCacheDir);
        return serveFileWithRange(playable.path, request, playable.mime);
      }

      return new Response('Bad request', { status: 400 });
    } catch (err) {
      return new Response(err instanceof Error ? err.message : 'Media error', { status: 500 });
    }
  });
}
