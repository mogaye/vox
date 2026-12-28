export const RADIO_CONTINENTS = [
  'Afrique',
  'Europe',
  'Asie',
  'Amérique du Nord',
  'Amérique du Sud',
  'Océanie',
] as const;

export type RadioContinent = (typeof RADIO_CONTINENTS)[number];

export const RADIO_CATEGORIES = [
  'Actualités',
  'Musique',
  'Sport',
  'Religion',
  'Éducation',
  'Culture',
  'Économie',
  'Politique',
  'Débats',
  'Jazz',
  'Rap',
  'Hip-hop',
  'Pop',
  'Rock',
  'Classique',
] as const;

export type RadioCategory = (typeof RADIO_CATEGORIES)[number];

export type RadioStatus = 'active' | 'inactive' | 'to_verify';
export type RadioSubmissionStatus = 'pending' | 'approved' | 'rejected';
export type RadioPlanTier = 'free' | 'premium';
export type RadioSortOption = 'popular' | 'recent' | 'name_asc' | 'country_asc';

export const FREE_FAVORITES_LIMIT = 15;

export interface RadioStation {
  id: string;
  name: string;
  country: string;
  city: string;
  continent: RadioContinent;
  language: string;
  category: RadioCategory;
  genre: string;
  logoUrl: string | null;
  streamUrl: string;
  websiteUrl: string | null;
  description: string;
  status: RadioStatus;
  addedAt: number;
  updatedAt: number;
  playCount: number;
  lastCheckedAt: number | null;
  lastCheckOk: boolean | null;
  lastCheckCode: number | null;
  lastCheckMessage: string | null;
  isFavorite?: boolean;
}

export interface RadioStationInput {
  name: string;
  country: string;
  city?: string;
  continent: RadioContinent;
  language?: string;
  category: RadioCategory;
  genre?: string;
  logoUrl?: string | null;
  streamUrl: string;
  websiteUrl?: string | null;
  description?: string;
  status?: RadioStatus;
}

export interface RadioSubmission {
  id: string;
  submittedByUserId: string | null;
  submittedByHandle: string | null;
  submittedByName: string | null;
  name: string;
  country: string;
  city: string;
  continent: RadioContinent;
  language: string;
  category: RadioCategory;
  genre: string;
  logoUrl: string | null;
  streamUrl: string;
  websiteUrl: string | null;
  description: string;
  status: RadioSubmissionStatus;
  adminNote: string | null;
  createdAt: number;
  reviewedAt: number | null;
}

export interface RadioPlaylist {
  id: string;
  userId: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
  itemsCount: number;
  coverLogos: string[];
}

export interface RadioHistoryEntry {
  id: string;
  userKey: string;
  stationId: string;
  playedAt: number;
  listenedSec: number;
  station?: RadioStation;
}

export interface RadioFilterState {
  query?: string;
  continent?: string;
  country?: string;
  city?: string;
  language?: string;
  category?: string;
  genre?: string;
  status?: RadioStatus | 'all';
  sort?: RadioSortOption;
  limit?: number;
  offset?: number;
}

export interface RadioListResponse {
  stations: RadioStation[];
  total: number;
  limit: number;
  offset: number;
}

export interface RadioFacets {
  totalActive: number;
  continents: {
    name: RadioContinent;
    count: number;
    countries: { name: string; count: number }[];
  }[];
  categories: { name: string; count: number }[];
  languages: { name: string; count: number }[];
  genres: { name: string; count: number }[];
}

export interface RadioHighlights {
  totalActive: number;
  popular: RadioStation[];
  recent: RadioStation[];
  recommended: RadioStation[];
}

export interface RadioDuplicateGroup {
  reason: 'stream_url' | 'name_country';
  key: string;
  stations: RadioStation[];
}

export interface RadioVerifyResult {
  stationId: string;
  ok: boolean;
  status: RadioStatus;
  httpCode: number | null;
  contentType: string | null;
  message: string;
  checkedAt: number;
}

export interface RadioImportResult {
  format: 'csv' | 'json';
  totalRows: number;
  imported: number;
  duplicates: number;
  skipped: number;
  errors: { row: number; reason: string }[];
}

export interface RadioAlarmConfig {
  enabled: boolean;
  timeHHMM: string;
  stationId: string | null;
  stationName?: string | null;
  sleepMinutesDefault: number;
}

export interface RadioPlanInfo {
  plan: RadioPlanTier;
  favoritesCount: number;
  favoritesLimit: number | null;
  canCreatePlaylists: boolean;
  hasAdvancedHistory: boolean;
  hasSleepTimer: boolean;
  hasAlarm: boolean;
  adFree: boolean;
  alarm: RadioAlarmConfig;
}

export interface RadioAdminStats {
  totalStations: number;
  activeStations: number;
  inactiveStations: number;
  toVerifyStations: number;
  pendingSubmissions: number;
  duplicateGroups: number;
  totalPlays: number;
  countriesCount: number;
  continentsCount: number;
  categoriesUsed: number;
  topCountries: { country: string; count: number }[];
  topCategories: { category: string; count: number }[];
}

export interface RadioHistoryStats {
  totalSessions: number;
  totalListenedSec: number;
  topStations: { station: RadioStation; count: number; totalSec: number }[];
  topCategories: { category: string; count: number }[];
  topCountries: { country: string; count: number }[];
}

export interface RadioAdminUserPlan {
  userId: string;
  plan: RadioPlanTier;
  updatedAt: number;
}
