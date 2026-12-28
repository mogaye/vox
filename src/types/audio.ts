export type AudioCategory =
  | 'music'
  | 'voice'
  | 'podcast'
  | 'learning'
  | 'books'
  | 'sfx'
  | 'unclassified';

export type AudioSubcategory =
  // Musiques
  | 'instrumental'
  | 'vocal'
  | 'classical'
  | 'religious'
  | 'traditional'
  | 'electronic'
  | 'other_music'
  // Enregistrements vocaux
  | 'voice_note'
  | 'conversation'
  | 'voice_message'
  | 'dictation'
  | 'testimony'
  | 'personal_recording'
  // Podcasts et émissions
  | 'podcast'
  | 'radio'
  | 'interview'
  | 'debate'
  | 'discussion'
  | 'chronicle'
  // Apprentissage et formation
  | 'course'
  | 'conference'
  | 'lesson'
  | 'training'
  | 'tutorial'
  | 'pedagogical'
  // Livres et récitations
  | 'audiobook'
  | 'reading'
  | 'recitation'
  | 'poetry'
  | 'read_aloud'
  // Sons divers
  | 'sound_effect'
  | 'ambience'
  | 'foley'
  | 'notification'
  | 'unidentified_sound'
  // Non classés
  | 'to_identify';

export type PlayState = 'unplayed' | 'in_progress' | 'played';
export type ClassificationSource = 'manual' | 'metadata' | 'acoustic_ai' | 'heuristic';
export type TranscriptStatus = 'none' | 'queued' | 'processing' | 'done' | 'error' | 'no_speech';

export interface AcousticProfile {
  speechScore: number;
  musicScore: number;
  silenceRatio: number;
  rmsDb: number;
  peakDb: number;
  spectralCentroidHz: number;
  zeroCrossingRate: number;
  stereoWidth: number;
  voiceBandRatio: number;
  bassRatio: number;
  analyzedSec: number;
}

export interface AudioTrack {
  id: string;
  path: string;
  fileName: string;
  folderPath: string;
  authorizedRootId: string;
  extension: string;
  format: string;
  sizeBytes: number;
  durationSec: number | null;
  bitrate: number | null;
  sampleRate: number | null;
  channels: number | null;
  codec: string | null;
  contentHash: string | null;
  createdAtFs: number;
  modifiedAtFs: number;
  addedAt: number;
  lastPlayedAt: number | null;
  playCount: number;
  resumePositionSec: number;
  playState: PlayState;
  isFavorite: boolean;
  listenLater: boolean;
  isMissing: boolean;

  // Métadonnées réelles (jamais inventées si absentes)
  tagTitle: string | null;
  tagArtist: string | null;
  tagAlbum: string | null;
  tagGenre: string | null;
  tagYear: number | null;
  tagComment: string | null;
  artworkPath: string | null;
  hasMetadata: boolean;
  detectedLanguage: string | null;

  // Classification
  category: AudioCategory;
  subcategory: AudioSubcategory;
  classificationConfidence: number;
  classificationSource: ClassificationSource;
  classificationReason: string | null;
  acousticProfile: AcousticProfile | null;

  // Transcription
  transcriptStatus: TranscriptStatus;
  transcriptLanguage: string | null;
  transcriptError: string | null;
  transcriptPreview: string | null;
}

export interface AuthorizedFolder {
  id: string;
  path: string;
  name: string;
  addedAt: number;
  lastScanAt: number | null;
  enabled: boolean;
  existsOnDisk?: boolean;
  trackCount?: number;
}

export type SmartPlaylistKey =
  | 'all'
  | 'music'
  | 'podcasts'
  | 'voice_notes'
  | 'conferences'
  | 'courses'
  | 'audiobooks'
  | 'recitations'
  | 'recent_recordings'
  | 'recently_added'
  | 'most_played'
  | 'favorites'
  | 'listen_later'
  | 'unclassified';

export interface Playlist {
  id: string;
  name: string;
  description: string | null;
  kind: 'smart' | 'custom' | 'filtered';
  smartKey: SmartPlaylistKey | null;
  filterRule: FilterState | null;
  isFavorite: boolean;
  createdAt: number;
  updatedAt: number;
  trackCount: number;
  totalDurationSec: number;
  coverArtworks: string[];
}

export interface TranscriptSegment {
  id: string;
  trackId: string;
  idx: number;
  startSec: number;
  endSec: number;
  text: string;
  language: string | null;
  edited: boolean;
}

export interface PlayHistoryEntry {
  id: string;
  trackId: string;
  playedAt: number;
  listenedSec: number;
  track?: AudioTrack;
}

export type DurationBucket =
  | 'lt_1m'
  | '1m_5m'
  | '5m_15m'
  | '15m_30m'
  | '30m_60m'
  | 'gt_60m';

export type DatePreset = 'all' | 'today' | 'week' | 'month' | 'year' | 'custom';
export type LastPlayedPreset = 'all' | 'today' | 'week' | 'month' | 'never';

export interface FilterState {
  searchQuery: string;
  categories: AudioCategory[];
  durationBuckets: DurationBucket[];
  datePreset: DatePreset;
  dateFrom: number | null;
  dateTo: number | null;
  formats: string[];
  playStates: PlayState[];
  onlyFavorites: boolean;
  transcriptFilter: 'all' | 'with' | 'without';
  metadataFilter: 'all' | 'with' | 'without';
  languages: string[];
  folderPaths: string[];
  minSizeMb: number | null;
  maxSizeMb: number | null;
  artists: string[];
  fileNameQuery: string;
  lastPlayedPreset: LastPlayedPreset;
}

export type SortField =
  | 'addedAt'
  | 'title'
  | 'durationSec'
  | 'sizeBytes'
  | 'modifiedAtFs'
  | 'lastPlayedAt'
  | 'playCount'
  | 'category'
  | 'format';

export type SortDirection = 'asc' | 'desc';

export interface SortState {
  field: SortField;
  direction: SortDirection;
}

export interface ScanErrorItem {
  path: string;
  message: string;
}

export interface ScanProgress {
  status: 'idle' | 'scanning' | 'paused' | 'completed' | 'error';
  detectedCount: number;
  analyzedCount: number;
  classifiedCount: number;
  newCount: number;
  updatedCount: number;
  duplicateCount: number;
  missingCount: number;
  errorCount: number;
  currentFile: string | null;
  errors: ScanErrorItem[];
  startedAt: number | null;
  finishedAt: number | null;
}

export interface DuplicateGroup {
  contentHash: string;
  sizeBytes: number;
  tracks: AudioTrack[];
}

export interface StorageStats {
  totalFiles: number;
  missingFiles: number;
  totalSizeBytes: number;
  totalDurationSec: number;
  cacheSizeBytes: number;
  whisperModelSizeBytes: number;
  duplicateGroupCount: number;
  duplicateWastedBytes: number;
  formatBreakdown: { format: string; count: number; sizeBytes: number }[];
  categoryBreakdown: { category: AudioCategory; count: number; durationSec: number }[];
}

export type FluidShaderMode = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export interface FluidPreset {
  id: string;
  name: string;
  mode: FluidShaderMode;
  colors: [string, string, string];
  speed: number;
}

export const FLUID_PRESETS: FluidPreset[] = [
  { id: 'ocean_waves', name: 'Vagues Océan', mode: 0, colors: ['#07269c', '#239cc7', '#0f5ad4'], speed: 0.65 },
  { id: 'silk_ribbons', name: 'Rubans de Soie', mode: 1, colors: ['#3b0d8c', '#22d3ee', '#3b82f6'], speed: 0.62 },
  { id: 'nebula_vortex', name: 'Vortex Nébuleux', mode: 2, colors: ['#064e3b', '#22d3ee', '#10b981'], speed: 0.6 },
  { id: 'plasma_lava', name: 'Lave Plasma', mode: 3, colors: ['#4c1d95', '#ec4899', '#8b5cf6'], speed: 0.65 },
  { id: 'aurora_borealis', name: 'Aurore Boréale', mode: 4, colors: ['#047857', '#34d399', '#38bdf8'], speed: 0.6 },
  { id: 'aquatic_caustics', name: 'Ondes Aquatiques', mode: 5, colors: ['#0c4a6e', '#38bdf8', '#2563eb'], speed: 0.58 },
  { id: 'solar_embers', name: 'Braises Solaires', mode: 6, colors: ['#7c2d12', '#f59e0b', '#e11d48'], speed: 0.62 },
  { id: 'electric_storm', name: 'Tempête Électrique', mode: 7, colors: ['#1e1b4b', '#06b6d4', '#a855f7'], speed: 0.68 },
  { id: 'midnight_dunes', name: 'Dunes Nocturnes', mode: 8, colors: ['#1e293b', '#38bdf8', '#4f46e5'], speed: 0.55 },
  { id: 'ice_crystal', name: 'Cristal de Glace', mode: 9, colors: ['#0f172a', '#67e8f9', '#1d4ed8'], speed: 0.58 },
  { id: 'starlight_nebula', name: 'Nébuleuse d’Étoiles', mode: 10, colors: ['#1e1b4b', '#c084fc', '#22d3ee'], speed: 0.55 },
  { id: 'ink_flow', name: 'Encre Calligraphique', mode: 11, colors: ['#0b3b5b', '#2dd4bf', '#3b82f6'], speed: 0.6 },
  { id: 'velvet_chrome', name: 'Nuit Velours', mode: 0, colors: ['#1e293b', '#94a3b8', '#475569'], speed: 0.52 },
  { id: 'coral_satin', name: 'Satin Corail', mode: 1, colors: ['#581c87', '#fb7185', '#f59e0b'], speed: 0.58 },
  { id: 'liquid_mercury', name: 'Mercure Liquide', mode: 3, colors: ['#1e293b', '#e2e8f0', '#38bdf8'], speed: 0.56 },
  { id: 'arctic_aurora', name: 'Aurore Polaire Rose', mode: 4, colors: ['#312e81', '#f472b6', '#38bdf8'], speed: 0.6 },
  { id: 'golden_mist', name: 'Brume Dorée', mode: 6, colors: ['#451a03', '#fbbf24', '#b45309'], speed: 0.54 },
  { id: 'galactic_prism', name: 'Prisme Galactique', mode: 7, colors: ['#701a75', '#22d3ee', '#ec4899'], speed: 0.64 },
];

export interface AppSettings {
  onboardingCompleted: boolean;
  autoScanOnStart: boolean;
  analyzeAcoustics: boolean;
  whisperModel: 'Xenova/whisper-tiny' | 'Xenova/whisper-base' | 'Xenova/whisper-small';
  defaultTranscriptionLanguage: string; // 'auto' | 'fr' | 'en' | ...
  externalTranscriptionEnabled: boolean;
  externalApiProvider: 'none' | 'openai_compatible';
  externalApiEndpoint: string;
  externalApiKey: string;
  externalApiModel: string;
  playbackVolume: number;
  playbackSpeed: number;
  shuffle: boolean;
  repeatMode: 'off' | 'one' | 'all';
  subtitleDisplayMode: 'none' | 'below' | 'side' | 'overlay';
  subtitlesEnabled: boolean;
  fluidPresetId: string;
}

export type TranscriptionModelStatus = {
  modelId: string;
  downloaded: boolean;
  downloading: boolean;
  progress: number;
  message: string;
  localCacheDir: string;
};

export type AppPage =
  | 'vox_vitrine'
  | 'vox_feed'
  | 'vox_discover'
  | 'vox_search'
  | 'vox_tag'
  | 'vox_post'
  | 'vox_messages'
  | 'vox_notifications'
  | 'vox_profile'
  | 'vox_collections'
  | 'vox_stats'
  | 'vox_admin'
  | 'vox_help'
  | 'vox_legal'
  | 'vox_not_found'
  | 'vox_friends'
  | 'vox_groups'
  | 'vox_pages'
  | 'home'
  | 'all'
  | 'playlists'
  | 'categories'
  | 'favorites'
  | 'recent'
  | 'history'
  | 'transcriptions'
  | 'folders'
  | 'settings'
  | 'storage'
  | 'radio_home'
  | 'radio_explore'
  | 'radio_favorites'
  | 'radio_history'
  | 'radio_playlists'
  | 'radio_submit'
  | 'radio_premium'
  | 'radio_admin';

export type TrackViewMode = 'list' | 'grid' | 'compact';

export interface SearchResult {
  tracks: AudioTrack[];
  matchedTranscriptSnippets: Record<string, { startSec: number; text: string }>;
  interpretedFiltersSummary: string | null;
}

export const CATEGORY_LABELS: Record<AudioCategory, string> = {
  music: 'Musiques',
  voice: 'Enregistrements vocaux',
  podcast: 'Podcasts et émissions',
  learning: 'Apprentissage et formation',
  books: 'Livres et récitations',
  sfx: 'Sons divers',
  unclassified: 'À identifier',
};

export const SUBCATEGORY_LABELS: Record<AudioSubcategory, string> = {
  instrumental: 'Musique instrumentale',
  vocal: 'Musique chantée',
  classical: 'Musique classique',
  religious: 'Musique religieuse',
  traditional: 'Musique traditionnelle',
  electronic: 'Musique électronique',
  other_music: 'Autre musique',
  voice_note: 'Note vocale',
  conversation: 'Conversation enregistrée',
  voice_message: 'Message vocal',
  dictation: 'Dictée',
  testimony: 'Témoignage',
  personal_recording: 'Enregistrement personnel',
  podcast: 'Podcast',
  radio: 'Émission radio',
  interview: 'Interview',
  debate: 'Débat',
  discussion: 'Discussion',
  chronicle: 'Chronique',
  course: 'Cours audio',
  conference: 'Conférence',
  lesson: 'Leçon',
  training: 'Formation',
  tutorial: 'Tutoriel',
  pedagogical: 'Explication pédagogique',
  audiobook: 'Livre audio',
  reading: 'Lecture',
  recitation: 'Récitation',
  poetry: 'Poésie',
  read_aloud: 'Texte lu à voix haute',
  sound_effect: 'Effet sonore',
  ambience: 'Ambiance',
  foley: 'Bruitage',
  notification: 'Son de notification',
  unidentified_sound: 'Son non identifié',
  to_identify: 'À identifier',
};

export const DEFAULT_FILTERS: FilterState = {
  searchQuery: '',
  categories: [],
  durationBuckets: [],
  datePreset: 'all',
  dateFrom: null,
  dateTo: null,
  formats: [],
  playStates: [],
  onlyFavorites: false,
  transcriptFilter: 'all',
  metadataFilter: 'all',
  languages: [],
  folderPaths: [],
  minSizeMb: null,
  maxSizeMb: null,
  artists: [],
  fileNameQuery: '',
  lastPlayedPreset: 'all',
};
