export type MediaKind = 'series' | 'movie';

export type GenreKey =
  | 'Aksi & Thriller'
  | 'Petualangan'
  | 'Fiksi Ilmiah'
  | 'Fantasi'
  | 'Drama'
  | 'Romansa'
  | 'Komedi'
  | 'Horor'
  | 'Misteri'
  | 'Kriminal'
  | 'Animasi'
  | 'Anime'
  | 'Dokumenter'
  | 'Keluarga'
  | 'Sejarah'
  | 'Musikal';

export const ALL_GENRES: GenreKey[] = [
  'Drama',
  'Aksi & Thriller',
  'Petualangan',
  'Fiksi Ilmiah',
  'Fantasi',
  'Romansa',
  'Komedi',
  'Horor',
  'Misteri',
  'Kriminal',
  'Animasi',
  'Anime',
  'Dokumenter',
  'Keluarga',
  'Sejarah',
  'Musikal',
];

export type PosterMotif =
  | 'noir'
  | 'storm'
  | 'orbit'
  | 'court'
  | 'ember'
  | 'forest'
  | 'harbor'
  | 'archipelago'
  | 'protocol'
  | 'lantern'
  | 'frequency'
  | 'equator'
  | 'train'
  | 'coral';

export interface SubtitleLine {
  start: number;
  end: number;
  id: string;
  en: string;
}

export interface Episode {
  id: string;
  number: number;
  title: string;
  durationMinutes: number;
  durationSeconds: number;
  synopsis: string;
  subtitles: SubtitleLine[];
  videoAssetKey?: string;
  posterAssetKey?: string;
  backdropAssetKey?: string;
}

export interface Season {
  number: number;
  label: string;
  episodes: Episode[];
}

export interface PosterTheme {
  palette: [string, string, string];
  accent: string;
  motif: PosterMotif;
}

export interface MediaItem {
  id: string;
  title: string;
  tagline: string;
  kind: MediaKind;
  year: number;
  maturity: 'SU' | '13+' | '16+' | '18+';
  quality: '4K HDR' | 'Dolby Vision' | 'HD';
  durationLabel: string;
  durationSeconds: number;
  genres: GenreKey[];
  director: string;
  productionHouse?: string;
  cast: string[];
  synopsis: string;
  backdropUrl?: string;
  posterUrl?: string;
  posterTheme: PosterTheme;
  rank?: number;
  trending?: boolean;
  featured?: boolean;
  kidsFriendly?: boolean;
  seasons?: Season[];
  subtitles?: SubtitleLine[];
  isUploaded?: boolean;
  videoAssetKey?: string;
  trailerAssetKey?: string;
  trailerDurationSeconds?: number;
  posterAssetKey?: string;
  backdropAssetKey?: string;
}

export interface PreRollSlot {
  id: string;
  slot: number;
  title: string;
  enabled: boolean;
  hasCustomVideo: boolean;
  fileName?: string;
  durationSeconds: number;
  assetKey: string;
}

export type PreRollGlobalMode = 'sequential' | 'per-title';

export interface MediaPreRollOverride {
  mode: 'global' | 'custom' | 'none';
  selectedSlotIds: string[];
  customSlots: PreRollSlot[];
}

export interface PreRollSetupInput {
  mode: 'global' | 'custom' | 'none';
  selectedSlotIds: string[];
  customFiles: File[];
}

export interface PreRollConfig {
  allowSkip: boolean;
  playbackMode?: PreRollGlobalMode;
  slots: PreRollSlot[];
  overridesByMedia?: Record<string, MediaPreRollOverride>;
}

export interface UserProfile {
  id: string;
  name: string;
  initials: string;
  accentColor: string;
  isKids: boolean;
  avatarAssetKey?: string;
}

export interface WatchProgressEntry {
  mediaId: string;
  episodeId?: string;
  currentTime: number;
  duration: number;
  updatedAt: number;
}

export interface SiteSettings {
  appName: string;
  footerDescription: string;
  copyrightText: string;
  accentColor: string;
  showBrandTextWithLogo: boolean;
  logoAssetKey?: string;
  heroAssetKey?: string;
  featuredHeroId?: string;
  customPosterKeys: Record<string, string>;
  customTrailers?: Record<string, { assetKey: string; durationSeconds: number }>;
  defaultQuality: '4K HDR' | '1080p' | '720p';
  defaultSubtitle: 'id' | 'en' | 'off';
  showTop10: boolean;
}
