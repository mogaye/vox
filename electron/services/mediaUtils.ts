import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const CHROMIUM_NATIVE_EXTS = new Set(['.mp3', '.wav', '.flac', '.ogg', '.opus', '.m4a', '.aac', '.webm']);

export const MIME_BY_EXT: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg; codecs=opus',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.webm': 'audio/webm',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

export async function ensurePlayableLocalPath(
  originalPath: string,
  trackId: string,
  transcodeCacheDir: string
): Promise<{ path: string; mime: string }> {
  const ext = path.extname(originalPath).toLowerCase();
  if (CHROMIUM_NATIVE_EXTS.has(ext)) {
    return { path: originalPath, mime: MIME_BY_EXT[ext] ?? 'application/octet-stream' };
  }

  if (!fs.existsSync(transcodeCacheDir)) {
    fs.mkdirSync(transcodeCacheDir, { recursive: true });
  }
  const cachedMp3 = path.join(transcodeCacheDir, `${trackId}.mp3`);
  if (!fs.existsSync(cachedMp3)) {
    const tmpMp3 = `${cachedMp3}.tmp.mp3`;
    await execFileAsync(
      'ffmpeg',
      ['-y', '-v', 'error', '-i', originalPath, '-vn', '-c:a', 'libmp3lame', '-q:a', '2', tmpMp3],
      { timeout: 60000, windowsHide: true }
    );
    fs.renameSync(tmpMp3, cachedMp3);
  }
  return { path: cachedMp3, mime: 'audio/mpeg' };
}
