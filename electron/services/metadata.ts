import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { parseFile } from 'music-metadata';

const execFileAsync = promisify(execFile);

export const SUPPORTED_AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.wav',
  '.flac',
  '.aac',
  '.m4a',
  '.ogg',
  '.opus',
  '.wma',
  '.aiff',
  '.aif',
  '.webm',
  '.alac',
  '.ape',
  '.wv',
  '.ac3',
  '.amr',
  '.3gp',
  '.mka',
  '.caf',
  '.mp2',
]);

export function isSupportedAudioFile(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return SUPPORTED_AUDIO_EXTENSIONS.has(ext);
}

/**
 * Calcule une empreinte rapide (taille + 3 tranches de 64 Ko) pour détecter
 * les doublons et fichiers déplacés sans lire tout le fichier en mémoire.
 */
export function computeFastContentHash(filePath: string, sizeBytes: number): string {
  const hash = crypto.createHash('sha256');
  hash.update(String(sizeBytes));
  const chunkSize = 65536;
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.allocUnsafe(chunkSize);
    const offsets =
      sizeBytes <= chunkSize * 3
        ? [0]
        : [0, Math.floor(sizeBytes / 2 - chunkSize / 2), Math.max(0, sizeBytes - chunkSize)];
    for (const offset of offsets) {
      const toRead = Math.min(chunkSize, Math.max(0, sizeBytes - offset));
      if (toRead > 0) {
        const bytesRead = fs.readSync(fd, buf, 0, toRead, offset);
        hash.update(buf.subarray(0, bytesRead));
      }
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest('hex').slice(0, 32);
}

export interface ExtractedMetadata {
  extension: string;
  format: string;
  durationSec: number | null;
  bitrate: number | null;
  sampleRate: number | null;
  channels: number | null;
  codec: string | null;
  tagTitle: string | null;
  tagArtist: string | null;
  tagAlbum: string | null;
  tagGenre: string | null;
  tagYear: number | null;
  tagComment: string | null;
  artworkPath: string | null;
  hasMetadata: boolean;
  detectedLanguage: string | null;
  isPodcastTag: boolean;
  embeddedLyrics: string | null;
}

function cleanText(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.replace(/\0/g, '').trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function probeWithFfprobe(filePath: string): Promise<{
  durationSec: number | null;
  bitrate: number | null;
  sampleRate: number | null;
  channels: number | null;
  codec: string | null;
  tags: Record<string, string>;
}> {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v',
        'quiet',
        '-print_format',
        'json',
        '-show_format',
        '-show_streams',
        '-select_streams',
        'a:0',
        filePath,
      ],
      { timeout: 10000, windowsHide: true }
    );
    const parsed = JSON.parse(stdout) as {
      format?: { duration?: string; bit_rate?: string; tags?: Record<string, string> };
      streams?: {
        codec_name?: string;
        sample_rate?: string;
        channels?: number;
        bit_rate?: string;
        duration?: string;
        tags?: Record<string, string>;
      }[];
    };
    const stream = parsed.streams?.[0];
    const fmt = parsed.format;
    const rawDuration = stream?.duration ?? fmt?.duration;
    const durationNum = rawDuration ? Number.parseFloat(rawDuration) : NaN;
    const rawBitrate = stream?.bit_rate ?? fmt?.bit_rate;
    const bitrateNum = rawBitrate ? Number.parseInt(rawBitrate, 10) : NaN;
    const rawSr = stream?.sample_rate;
    const srNum = rawSr ? Number.parseInt(rawSr, 10) : NaN;
    const tags: Record<string, string> = {};
    for (const [k, v] of Object.entries({ ...(fmt?.tags ?? {}), ...(stream?.tags ?? {}) })) {
      tags[k.toLowerCase()] = String(v);
    }
    return {
      durationSec: Number.isFinite(durationNum) && durationNum > 0 ? durationNum : null,
      bitrate: Number.isFinite(bitrateNum) && bitrateNum > 0 ? Math.round(bitrateNum / 1000) : null,
      sampleRate: Number.isFinite(srNum) && srNum > 0 ? srNum : null,
      channels: typeof stream?.channels === 'number' && stream.channels > 0 ? stream.channels : null,
      codec: cleanText(stream?.codec_name),
      tags,
    };
  } catch {
    return {
      durationSec: null,
      bitrate: null,
      sampleRate: null,
      channels: null,
      codec: null,
      tags: {},
    };
  }
}

export async function extractAudioMetadata(
  filePath: string,
  artworkCacheDir: string
): Promise<ExtractedMetadata> {
  const ext = path.extname(filePath).toLowerCase();
  const format = ext.replace('.', '').toUpperCase() || 'AUDIO';

  let durationSec: number | null = null;
  let bitrate: number | null = null;
  let sampleRate: number | null = null;
  let channels: number | null = null;
  let codec: string | null = null;
  let tagTitle: string | null = null;
  let tagArtist: string | null = null;
  let tagAlbum: string | null = null;
  let tagGenre: string | null = null;
  let tagYear: number | null = null;
  let tagComment: string | null = null;
  let artworkPath: string | null = null;
  let detectedLanguage: string | null = null;
  let isPodcastTag = false;
  let embeddedLyrics: string | null = null;

  try {
    const mm = await parseFile(filePath, { duration: true, skipCovers: false });
    durationSec = typeof mm.format.duration === 'number' && mm.format.duration > 0 ? mm.format.duration : null;
    bitrate = typeof mm.format.bitrate === 'number' && mm.format.bitrate > 0 ? Math.round(mm.format.bitrate / 1000) : null;
    sampleRate = typeof mm.format.sampleRate === 'number' ? mm.format.sampleRate : null;
    channels = typeof mm.format.numberOfChannels === 'number' ? mm.format.numberOfChannels : null;
    codec = cleanText(mm.format.codec);

    tagTitle = cleanText(mm.common.title);
    tagArtist = cleanText(mm.common.artist) ?? cleanText(mm.common.albumArtist);
    tagAlbum = cleanText(mm.common.album);
    tagGenre = mm.common.genres && mm.common.genres.length > 0 ? cleanText(mm.common.genres.join(', ')) : null;
    tagYear = typeof mm.common.year === 'number' && mm.common.year > 1900 ? mm.common.year : null;
    const commentItem = mm.common.comments?.[0];
    tagComment = cleanText(typeof commentItem === 'string' ? commentItem : commentItem?.text);
    detectedLanguage = cleanText(mm.common.language);
    isPodcastTag = Boolean((mm.common as unknown as Record<string, unknown>).podcast);

    if (mm.common.lyrics && mm.common.lyrics.length > 0) {
      const lyr = mm.common.lyrics[0];
      embeddedLyrics = cleanText(typeof lyr === 'string' ? lyr : lyr?.text);
    }

    const pic = mm.common.picture?.[0];
    if (pic && pic.data && pic.data.length > 0) {
      if (!fs.existsSync(artworkCacheDir)) {
        fs.mkdirSync(artworkCacheDir, { recursive: true });
      }
      const picHash = crypto.createHash('sha1').update(pic.data).digest('hex').slice(0, 20);
      const picExt = pic.format?.includes('png') ? '.png' : pic.format?.includes('webp') ? '.webp' : '.jpg';
      const targetArt = path.join(artworkCacheDir, `${picHash}${picExt}`);
      if (!fs.existsSync(targetArt)) {
        fs.writeFileSync(targetArt, pic.data);
      }
      artworkPath = targetArt;
    }
  } catch {
    // Fallback sur ffprobe ci-dessous
  }

  // Complément ou repli via ffprobe si la durée ou le codec manque
  if (durationSec === null || sampleRate === null || codec === null) {
    const ff = await probeWithFfprobe(filePath);
    if (durationSec === null) durationSec = ff.durationSec;
    if (bitrate === null) bitrate = ff.bitrate;
    if (sampleRate === null) sampleRate = ff.sampleRate;
    if (channels === null) channels = ff.channels;
    if (codec === null) codec = ff.codec;
    if (!tagTitle) tagTitle = cleanText(ff.tags.title);
    if (!tagArtist) tagArtist = cleanText(ff.tags.artist ?? ff.tags.album_artist);
    if (!tagAlbum) tagAlbum = cleanText(ff.tags.album);
    if (!tagGenre) tagGenre = cleanText(ff.tags.genre);
    if (!tagComment) tagComment = cleanText(ff.tags.comment ?? ff.tags.description);
    if (!detectedLanguage) detectedLanguage = cleanText(ff.tags.language);
    if (ff.tags.podcast === '1' || ff.tags.pcst === '1') isPodcastTag = true;
  }

  const hasMetadata = Boolean(
    tagTitle || tagArtist || tagAlbum || tagGenre || tagYear || tagComment || artworkPath
  );

  return {
    extension: ext,
    format,
    durationSec,
    bitrate,
    sampleRate,
    channels,
    codec,
    tagTitle,
    tagArtist,
    tagAlbum,
    tagGenre,
    tagYear,
    tagComment,
    artworkPath,
    hasMetadata,
    detectedLanguage,
    isPodcastTag,
    embeddedLyrics,
  };
}
