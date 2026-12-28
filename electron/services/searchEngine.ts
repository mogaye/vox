import type {
  AudioCategory,
  AudioTrack,
  DurationBucket,
  FilterState,
  SortState,
} from '../../src/types/audio.js';
import { CATEGORY_LABELS, SUBCATEGORY_LABELS } from '../../src/types/audio.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function matchesDurationBucket(durationSec: number | null, buckets: DurationBucket[]): boolean {
  if (buckets.length === 0) return true;
  if (durationSec === null) return false;
  return buckets.some((b) => {
    switch (b) {
      case 'lt_1m':
        return durationSec < 60;
      case '1m_5m':
        return durationSec >= 60 && durationSec < 300;
      case '5m_15m':
        return durationSec >= 300 && durationSec < 900;
      case '15m_30m':
        return durationSec >= 900 && durationSec < 1800;
      case '30m_60m':
        return durationSec >= 1800 && durationSec <= 3600;
      case 'gt_60m':
        return durationSec > 3600;
      default:
        return true;
    }
  });
}

function matchesDatePreset(timestampMs: number, preset: FilterState['datePreset'], from: number | null, to: number | null): boolean {
  if (preset === 'all') return true;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (preset === 'today') return timestampMs >= startOfToday;
  if (preset === 'week') return timestampMs >= Date.now() - 7 * DAY_MS;
  if (preset === 'month') return timestampMs >= Date.now() - 30 * DAY_MS;
  if (preset === 'year') return timestampMs >= new Date(now.getFullYear(), 0, 1).getTime();
  if (preset === 'custom') {
    if (from !== null && timestampMs < from) return false;
    if (to !== null && timestampMs > to + DAY_MS - 1) return false;
    return true;
  }
  return true;
}

function matchesLastPlayedPreset(lastPlayedAt: number | null, preset: FilterState['lastPlayedPreset']): boolean {
  if (preset === 'all') return true;
  if (preset === 'never') return lastPlayedAt === null;
  if (lastPlayedAt === null) return false;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (preset === 'today') return lastPlayedAt >= startOfToday;
  if (preset === 'week') return lastPlayedAt >= Date.now() - 7 * DAY_MS;
  if (preset === 'month') return lastPlayedAt >= Date.now() - 30 * DAY_MS;
  return true;
}

export interface ParsedNaturalQuery {
  textTokens: string[];
  categories: AudioCategory[];
  subcategoryMatch: string | null;
  durationBuckets: DurationBucket[];
  minDurationSec: number | null;
  maxDurationSec: number | null;
  languages: string[];
  playStates: ('unplayed' | 'in_progress' | 'played')[];
  onlyToday: boolean;
  onlyYesterday: boolean;
  onlyThisWeek: boolean;
  summaryParts: string[];
}

/**
 * Interprète des requêtes en langage naturel en français ou anglais, par ex. :
 * - « Les conférences de plus d'une heure »
 * - « Les audios en français »
 * - « Les enregistrements ajoutés hier »
 * - « Les fichiers que je n'ai jamais écoutés »
 */
export function parseNaturalSearchQuery(rawQuery: string): ParsedNaturalQuery {
  const q = rawQuery.trim().toLowerCase();
  const parsed: ParsedNaturalQuery = {
    textTokens: [],
    categories: [],
    subcategoryMatch: null,
    durationBuckets: [],
    minDurationSec: null,
    maxDurationSec: null,
    languages: [],
    playStates: [],
    onlyToday: false,
    onlyYesterday: false,
    onlyThisWeek: false,
    summaryParts: [],
  };
  if (!q) return parsed;

  let residual = ` ${q} `;

  // Intention : jamais écoutés
  if (/(jamais\s+[eé]cout[eé]s?|non\s+[eé]cout[eé]s?|unplayed|pas\s+encore\s+[eé]cout[eé]s?)/i.test(residual)) {
    parsed.playStates.push('unplayed');
    parsed.summaryParts.push('Jamais écoutés');
    residual = residual.replace(/(les\s+fichiers\s+que\s+je\s+n['’]ai\s+jamais\s+[eé]cout[eé]s?|jamais\s+[eé]cout[eé]s?|non\s+[eé]cout[eé]s?|pas\s+encore\s+[eé]cout[eé]s?)/gi, ' ');
  } else if (/(en\s+cours\s+d['’][eé]coute|in\s+progress)/i.test(residual)) {
    parsed.playStates.push('in_progress');
    parsed.summaryParts.push('En cours d’écoute');
    residual = residual.replace(/(en\s+cours\s+d['’][eé]coute|in\s+progress)/gi, ' ');
  } else if (/(d[eé]j[aà]\s+[eé]cout[eé]s?|termin[eé]s?)/i.test(residual)) {
    parsed.playStates.push('played');
    parsed.summaryParts.push('Déjà écoutés');
    residual = residual.replace(/(d[eé]j[aà]\s+[eé]cout[eé]s?|termin[eé]s?)/gi, ' ');
  }

  // Intention : date relative
  if (/\b(hier|yesterday)\b/i.test(residual)) {
    parsed.onlyYesterday = true;
    parsed.summaryParts.push('Ajoutés/modifiés hier');
    residual = residual.replace(/\b(ajout[eé]s?\s+hier|hier|yesterday)\b/gi, ' ');
  } else if (/\b(aujourd['’]?hui|today)\b/i.test(residual)) {
    parsed.onlyToday = true;
    parsed.summaryParts.push('Aujourd’hui');
    residual = residual.replace(/\b(ajout[eé]s?\s+aujourd['’]?hui|aujourd['’]?hui|today)\b/gi, ' ');
  } else if (/\b(cette\s+semaine|this\s+week)\b/i.test(residual)) {
    parsed.onlyThisWeek = true;
    parsed.summaryParts.push('Cette semaine');
    residual = residual.replace(/\b(ajout[eé]s?\s+cette\s+semaine|cette\s+semaine|this\s+week)\b/gi, ' ');
  }

  // Intention : durée
  if (/(plus\s+d['’]une\s+heure|>\s*1\s*h|plus\s+de\s+60\s*min)/i.test(residual)) {
    parsed.minDurationSec = 3600;
    parsed.summaryParts.push('Durée > 1 h');
    residual = residual.replace(/(de\s+plus\s+d['’]une\s+heure|plus\s+d['’]une\s+heure|>\s*1\s*h|plus\s+de\s+60\s*min)/gi, ' ');
  } else if (/(plus\s+de\s+30\s*min)/i.test(residual)) {
    parsed.minDurationSec = 1800;
    parsed.summaryParts.push('Durée > 30 min');
    residual = residual.replace(/(de\s+plus\s+de\s+30\s*min\w*|plus\s+de\s+30\s*min\w*)/gi, ' ');
  } else if (/(moins\s+d['’]une\s+minute|<\s*1\s*min)/i.test(residual)) {
    parsed.maxDurationSec = 60;
    parsed.summaryParts.push('Durée < 1 min');
    residual = residual.replace(/(de\s+moins\s+d['’]une\s+minute|moins\s+d['’]une\s+minute|<\s*1\s*min)/gi, ' ');
  }

  // Intention : langue
  const langPatterns: { re: RegExp; code: string; label: string }[] = [
    { re: /\b(en\s+fran[cç]ais|fran[cç]ais|french)\b/gi, code: 'fr', label: 'Français' },
    { re: /\b(en\s+anglais|anglais|english)\b/gi, code: 'en', label: 'Anglais' },
    { re: /\b(en\s+arabe|arabe|arabic)\b/gi, code: 'ar', label: 'Arabe' },
    { re: /\b(en\s+espagnol|espagnol|spanish)\b/gi, code: 'es', label: 'Espagnol' },
    { re: /\b(en\s+allemand|allemand|german)\b/gi, code: 'de', label: 'Allemand' },
  ];
  for (const lp of langPatterns) {
    if (lp.re.test(residual)) {
      parsed.languages.push(lp.code);
      parsed.summaryParts.push(`Langue : ${lp.label}`);
      residual = residual.replace(lp.re, ' ');
    }
  }

  // Intention : type / catégorie sémantique (seulement si la requête contient des mots de filtrage naturel)
  const hasNaturalPhrase =
    parsed.summaryParts.length > 0 || /^\s*(les|tous\s+les|afficher|montre)\b/i.test(q);

  if (hasNaturalPhrase) {
    const catIntents: { re: RegExp; cat: AudioCategory; sub?: string; label: string }[] = [
      { re: /\bconf[eé]rences?\b/gi, cat: 'learning', sub: 'conference', label: 'Conférences' },
      { re: /\bcours\b/gi, cat: 'learning', sub: 'course', label: 'Cours' },
      { re: /\bpodcasts?\b/gi, cat: 'podcast', label: 'Podcasts' },
      { re: /\b(notes?\s+vocales?|enregistrements?\s*(vocaux)?|m[eé]mos?)\b/gi, cat: 'voice', label: 'Enregistrements vocaux' },
      { re: /\b(livres?\s+audio|audiobooks?)\b/gi, cat: 'books', sub: 'audiobook', label: 'Livres audio' },
      { re: /\br[eé]citations?\b/gi, cat: 'books', sub: 'recitation', label: 'Récitations' },
      { re: /\bmusiques?\b/gi, cat: 'music', label: 'Musiques' },
    ];
    for (const ci of catIntents) {
      if (ci.re.test(residual)) {
        parsed.categories.push(ci.cat);
        if (ci.sub) parsed.subcategoryMatch = ci.sub;
        parsed.summaryParts.push(ci.label);
        residual = residual.replace(ci.re, ' ');
      }
    }
  }

  // Nettoyer mots outils français restants si une intention naturelle a été détectée
  const stopWords = new Set(['les', 'des', 'de', 'du', 'la', 'le', 'un', 'une', 'en', 'audios', 'audio', 'fichiers', 'fichier', 'que', 'je', 'ai', 'ajoutés', 'ajouté', 'tous']);
  const rawTokens = residual
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  parsed.textTokens = parsed.summaryParts.length > 0
    ? rawTokens.filter((t) => !stopWords.has(t) && t.length > 1)
    : q.split(/\s+/).filter(Boolean);

  return parsed;
}

export function applyFilters(
  tracks: AudioTrack[],
  filters: FilterState,
  transcriptMatches: Record<string, { startSec: number; text: string }>,
  trackPlaylistsMap?: Map<string, string[]>
): AudioTrack[] {
  const natural = parseNaturalSearchQuery(filters.searchQuery);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - DAY_MS;

  return tracks.filter((t) => {
    if (filters.categories.length > 0 && !filters.categories.includes(t.category)) return false;
    if (!matchesDurationBucket(t.durationSec, filters.durationBuckets)) return false;
    if (!matchesDatePreset(Math.max(t.addedAt, t.modifiedAtFs), filters.datePreset, filters.dateFrom, filters.dateTo))
      return false;
    if (filters.formats.length > 0 && !filters.formats.includes(t.format)) return false;
    if (filters.playStates.length > 0 && !filters.playStates.includes(t.playState)) return false;
    if (filters.onlyFavorites && !t.isFavorite) return false;

    if (filters.transcriptFilter === 'with' && t.transcriptStatus !== 'done') return false;
    if (filters.transcriptFilter === 'without' && t.transcriptStatus === 'done') return false;

    if (filters.metadataFilter === 'with' && !t.hasMetadata) return false;
    if (filters.metadataFilter === 'without' && t.hasMetadata) return false;

    if (filters.languages.length > 0) {
      const lang = (t.transcriptLanguage ?? t.detectedLanguage ?? '').toLowerCase();
      if (!filters.languages.some((l) => lang.startsWith(l.toLowerCase()))) return false;
    }

    if (filters.folderPaths.length > 0 && !filters.folderPaths.includes(t.folderPath)) return false;

    if (filters.minSizeMb !== null && t.sizeBytes < filters.minSizeMb * 1024 * 1024) return false;
    if (filters.maxSizeMb !== null && t.sizeBytes > filters.maxSizeMb * 1024 * 1024) return false;

    if (filters.artists.length > 0) {
      if (!t.tagArtist || !filters.artists.includes(t.tagArtist)) return false;
    }

    if (filters.fileNameQuery.trim().length > 0) {
      if (!t.fileName.toLowerCase().includes(filters.fileNameQuery.trim().toLowerCase())) return false;
    }

    if (!matchesLastPlayedPreset(t.lastPlayedAt, filters.lastPlayedPreset)) return false;

    // Application des critères extraits de la recherche naturelle
    if (natural.categories.length > 0) {
      const matchCat = natural.categories.includes(t.category);
      const matchSub = natural.subcategoryMatch ? t.subcategory === natural.subcategoryMatch : true;
      if (!matchCat && !matchSub) return false;
      if (natural.subcategoryMatch && t.subcategory !== natural.subcategoryMatch && !matchCat) return false;
    }
    if (natural.minDurationSec !== null && (t.durationSec ?? 0) < natural.minDurationSec) return false;
    if (natural.maxDurationSec !== null && (t.durationSec ?? Infinity) > natural.maxDurationSec) return false;
    if (natural.playStates.length > 0 && !natural.playStates.includes(t.playState)) return false;
    if (natural.languages.length > 0) {
      const lang = (t.transcriptLanguage ?? t.detectedLanguage ?? '').toLowerCase();
      if (!natural.languages.some((l) => lang.startsWith(l))) return false;
    }
    if (natural.onlyToday && Math.max(t.addedAt, t.modifiedAtFs) < startOfToday) return false;
    if (natural.onlyYesterday) {
      const ts = Math.max(t.addedAt, t.modifiedAtFs);
      if (ts < startOfYesterday || ts >= startOfToday) return false;
    }
    if (natural.onlyThisWeek && Math.max(t.addedAt, t.modifiedAtFs) < Date.now() - 7 * DAY_MS) return false;

    // Recherche plein texte sur les jetons résiduels (nom, titre, auteur, catégorie, playlist, langue, dossier, transcription)
    if (natural.textTokens.length > 0) {
      const playlistNames = trackPlaylistsMap?.get(t.id)?.join(' ') ?? '';
      const transcriptHit = Boolean(transcriptMatches[t.id]);
      const haystack = [
        t.fileName,
        t.tagTitle ?? '',
        t.tagArtist ?? '',
        t.tagAlbum ?? '',
        t.tagGenre ?? '',
        CATEGORY_LABELS[t.category],
        SUBCATEGORY_LABELS[t.subcategory],
        t.folderPath,
        t.detectedLanguage ?? '',
        t.transcriptLanguage ?? '',
        t.transcriptPreview ?? '',
        playlistNames,
      ]
        .join(' ')
        .toLowerCase();

      const allMatch = natural.textTokens.every((tok) => haystack.includes(tok));
      if (!allMatch && !transcriptHit) return false;
    }

    return true;
  });
}

export function sortTracks(tracks: AudioTrack[], sort: SortState): AudioTrack[] {
  const dir = sort.direction === 'asc' ? 1 : -1;
  return [...tracks].sort((a, b) => {
    switch (sort.field) {
      case 'title': {
        const ta = (a.tagTitle ?? a.fileName).toLowerCase();
        const tb = (b.tagTitle ?? b.fileName).toLowerCase();
        return ta.localeCompare(tb, 'fr') * dir;
      }
      case 'durationSec':
        return ((a.durationSec ?? 0) - (b.durationSec ?? 0)) * dir;
      case 'sizeBytes':
        return (a.sizeBytes - b.sizeBytes) * dir;
      case 'modifiedAtFs':
        return (a.modifiedAtFs - b.modifiedAtFs) * dir;
      case 'lastPlayedAt':
        return ((a.lastPlayedAt ?? 0) - (b.lastPlayedAt ?? 0)) * dir;
      case 'playCount':
        return (a.playCount - b.playCount) * dir;
      case 'category':
        return CATEGORY_LABELS[a.category].localeCompare(CATEGORY_LABELS[b.category], 'fr') * dir;
      case 'format':
        return a.format.localeCompare(b.format) * dir;
      case 'addedAt':
      default:
        return (a.addedAt - b.addedAt) * dir;
    }
  });
}
