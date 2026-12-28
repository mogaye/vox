import type { AudioCategory, AudioTrack } from '../types/audio';
import { getNativeTrackStreamUrl } from '../native/androidAudioBridge';

export const isElectronRuntime = (): boolean =>
  typeof window !== 'undefined' && Boolean(window.aetherAPI);

export function formatDuration(sec: number | null | undefined): string {
  if (sec === null || sec === undefined || !Number.isFinite(sec) || sec < 0) return '—';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatDurationLong(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0 min';
  const totalMin = Math.round(sec / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${Math.max(1, totalMin)} min`;
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 o';
  if (bytes < 1024) return `${bytes} o`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} Ko`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1).replace('.', ',')} Mo`;
  const gb = mb / 1024;
  return `${gb.toFixed(2).replace('.', ',')} Go`;
}

export function formatDateRelative(ms: number | null): string {
  if (!ms) return '—';
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86400000;
  if (ms >= startToday) {
    return `Aujourd’hui ${new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
  }
  if (ms >= startYesterday) {
    return 'Hier';
  }
  return new Date(ms).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getDisplayTitle(track: AudioTrack): string {
  if (track.tagTitle && track.tagTitle.trim().length > 0) {
    return track.tagTitle.trim();
  }
  return track.fileName.replace(/\.[^.]+$/, '');
}

export function getArtworkUrl(artworkPath: string | null): string | null {
  if (!artworkPath) return null;
  const parts = artworkPath.split(/[/\\]/);
  const name = parts[parts.length - 1];
  if (isElectronRuntime()) {
    return `aether-media://artwork/${encodeURIComponent(name)}`;
  }
  return `/media/artwork/${encodeURIComponent(name)}`;
}

const browserBlobUrls = new Map<string, string>();

export function registerBrowserBlobUrl(trackId: string, blobUrl: string): void {
  const prev = browserBlobUrls.get(trackId);
  if (prev && prev !== blobUrl) {
    URL.revokeObjectURL(prev);
  }
  browserBlobUrls.set(trackId, blobUrl);
}

export function getTrackStreamUrl(trackId: string): string {
  const blobUrl = browserBlobUrls.get(trackId);
  if (blobUrl) return blobUrl;
  const nativeUrl = getNativeTrackStreamUrl(trackId);
  if (nativeUrl) return nativeUrl;
  if (isElectronRuntime()) {
    return `aether-media://track/${encodeURIComponent(trackId)}`;
  }
  return `/media/track/${encodeURIComponent(trackId)}`;
}

export function getVoxMediaUrl(relPath: string | null | undefined): string | null {
  if (!relPath) return null;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(relPath)) return relPath;
  const normalized = relPath.replace(/^\/+/, '');
  if (isElectronRuntime()) {
    return `aether-media://vox/${normalized}`;
  }
  return `/media/vox/${normalized}`;
}

const LANG_NAMES: Record<string, string> = {
  fr: 'Français',
  en: 'Anglais',
  ar: 'Arabe',
  es: 'Espagnol',
  de: 'Allemand',
  it: 'Italien',
  pt: 'Portugais',
  nl: 'Néerlandais',
  ru: 'Russe',
  zh: 'Chinois',
  ja: 'Japonais',
};

export function getLanguageLabel(code: string | null | undefined): string | null {
  if (!code) return null;
  const short = code.toLowerCase().slice(0, 2);
  return LANG_NAMES[short] ?? code.toUpperCase();
}

export const CATEGORY_COLORS: Record<AudioCategory, { bg: string; text: string; border: string }> = {
  music: { bg: 'rgba(133, 43, 255, 0.16)', text: '#c4b5fd', border: 'rgba(133, 43, 255, 0.35)' },
  voice: { bg: 'rgba(32, 217, 255, 0.14)', text: '#67e8f9', border: 'rgba(32, 217, 255, 0.35)' },
  podcast: { bg: 'rgba(49, 91, 255, 0.16)', text: '#93c5fd', border: 'rgba(49, 91, 255, 0.35)' },
  learning: { bg: 'rgba(16, 185, 129, 0.15)', text: '#6ee7b7', border: 'rgba(16, 185, 129, 0.35)' },
  books: { bg: 'rgba(245, 158, 11, 0.15)', text: '#fcd34d', border: 'rgba(245, 158, 11, 0.35)' },
  sfx: { bg: 'rgba(180, 74, 255, 0.15)', text: '#f0abfc', border: 'rgba(180, 74, 255, 0.35)' },
  unclassified: { bg: 'rgba(165, 165, 184, 0.14)', text: '#cbd5e1', border: 'rgba(165, 165, 184, 0.3)' },
};
