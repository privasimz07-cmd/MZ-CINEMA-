import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Film,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  ALL_GENRES,
  GenreKey,
  MediaItem,
  PreRollConfig,
  PreRollGlobalMode,
  PreRollSetupInput,
} from '../types/streaming';
import { formatDurationLabel, getMediaBlobUrl, readVideoDuration } from '../utils/mediaStorage';
import { DraftPreRollSelector, MediaPreRollPicker } from './MediaPreRollPicker';
import { PosterArtwork } from './PosterArtwork';
import { SeriesStudioTab } from './SeriesStudioTab';

const GENRES: GenreKey[] = ALL_GENRES;

const MATURITIES: ('SU' | '13+' | '16+' | '18+')[] = ['SU', '13+', '16+', '18+'];
const QUALITIES: ('4K HDR' | 'Dolby Vision' | 'HD')[] = ['4K HDR', 'Dolby Vision', 'HD'];

export interface UploadedFilmUpdatePayload {
  title?: string;
  tagline?: string;
  genre?: GenreKey;
  year?: number;
  maturity?: 'SU' | '13+' | '16+' | '18+';
  quality?: '4K HDR' | 'Dolby Vision' | 'HD';
  director?: string;
  productionHouse?: string;
  castText?: string;
  synopsis?: string;
  trending?: boolean;
  kidsFriendly?: boolean;
  isFeaturedHero?: boolean;
  videoFile?: File;
  trailerFile?: File | null;
  trailerDurationSeconds?: number | null;
  posterFile?: File | null;
  bannerFile?: File | null;
}

interface StudioUploadModalProps {
  initialTab?: 'upload' | 'series' | 'preroll';
  uploadedFilms: MediaItem[];
  allCatalogItems: MediaItem[];
  featuredHeroId?: string;
  customPosterKeys?: Record<string, string>;
  preRollConfig: PreRollConfig;
  onClose: () => void;
  onAddFilm: (
    item: MediaItem,
    videoFile: File,
    posterFile?: File,
    bannerFile?: File,
    preRollSetup?: PreRollSetupInput,
    trailerFile?: File
  ) => Promise<void>;
  onUpdateFilm: (mediaId: string, updates: UploadedFilmUpdatePayload) => Promise<void>;
  onDeleteFilm: (mediaId: string) => Promise<void>;
  onAddSeries: (
    item: MediaItem,
    seasonNumber: number,
    seasonLabel: string,
    episodesInput: {
      id: string;
      title: string;
      synopsis: string;
      videoFile: File;
      posterFile?: File;
      bannerFile?: File;
    }[],
    posterFile?: File,
    bannerFile?: File,
    preRollSetup?: PreRollSetupInput,
    trailerFile?: File
  ) => Promise<void>;
  onAddEpisode: (
    seriesId: string,
    seasonNumber: number,
    seasonLabel: string,
    episodeData: {
      title: string;
      synopsis: string;
      videoFile: File;
      posterFile?: File;
      bannerFile?: File;
    }
  ) => Promise<void>;
  onUpdateEpisode: (
    seriesId: string,
    seasonNumber: number,
    episodeId: string,
    updates: {
      title?: string;
      synopsis?: string;
      videoFile?: File;
      posterFile?: File | null;
      bannerFile?: File | null;
    }
  ) => Promise<void>;
  onDeleteEpisode: (seriesId: string, seasonNumber: number, episodeId: string) => Promise<void>;
  onMoveEpisode: (
    seriesId: string,
    seasonNumber: number,
    episodeId: string,
    direction: 'up' | 'down'
  ) => void;
  onPlayFilm: (item: MediaItem, episodeId?: string) => void;
  onUpdatePreRoll: (slotId: string, file: File, customTitle?: string) => Promise<void>;
  onAddPreRollSlot: (file?: File, customTitle?: string) => Promise<void>;
  onUpdatePreRollTitle: (slotId: string, title: string) => void;
  onResetPreRoll: (slotId: string) => Promise<void>;
  onDeletePreRollSlot: (slotId: string) => Promise<void>;
  onMovePreRollSlot: (slotId: string, direction: 'up' | 'down') => void;
  onTogglePreRollEnabled: (slotId: string) => void;
  onSetAllowSkip: (allowSkip: boolean) => void;
  onSetPreRollPlaybackMode: (mode: PreRollGlobalMode) => void;
  onSetMediaPreRollMode: (mediaId: string, mode: 'global' | 'custom' | 'none') => void;
  onToggleMediaGlobalSlot: (mediaId: string, slotId: string) => void;
  onAddMediaCustomPreRoll: (mediaId: string, file: File, customTitle?: string) => Promise<void>;
  onUpdateMediaCustomPreRoll: (mediaId: string, slotId: string, file: File) => Promise<void>;
  onUpdateMediaCustomPreRollTitle: (mediaId: string, slotId: string, title: string) => void;
  onToggleMediaCustomPreRollEnabled: (mediaId: string, slotId: string) => void;
  onDeleteMediaCustomPreRoll: (mediaId: string, slotId: string) => Promise<void>;
}

export const StudioUploadModal: React.FC<StudioUploadModalProps> = ({
  initialTab = 'upload',
  uploadedFilms,
  allCatalogItems,
  featuredHeroId,
  customPosterKeys = {},
  preRollConfig,
  onClose,
  onAddFilm,
  onUpdateFilm,
  onDeleteFilm,
  onAddSeries,
  onAddEpisode,
  onUpdateEpisode,
  onDeleteEpisode,
  onMoveEpisode,
  onPlayFilm,
  onUpdatePreRoll,
  onAddPreRollSlot,
  onUpdatePreRollTitle,
  onResetPreRoll,
  onDeletePreRollSlot,
  onMovePreRollSlot,
  onTogglePreRollEnabled,
  onSetAllowSkip,
  onSetPreRollPlaybackMode,
  onSetMediaPreRollMode,
  onToggleMediaGlobalSlot,
  onAddMediaCustomPreRoll,
  onUpdateMediaCustomPreRoll,
  onUpdateMediaCustomPreRollTitle,
  onToggleMediaCustomPreRollEnabled,
  onDeleteMediaCustomPreRoll,
}) => {
  const [tab, setTab] = useState<'upload' | 'series' | 'preroll'>(initialTab);
  const uploadedMovies = uploadedFilms.filter((f) => f.kind !== 'series');
  const uploadedSeries = uploadedFilms.filter((f) => f.kind === 'series');

  // Film upload form state
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [trailerFile, setTrailerFile] = useState<File | null>(null);
  const [trailerDurationSec, setTrailerDurationSec] = useState<number | null>(null);
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState<GenreKey>('Drama');
  const [year, setYear] = useState(2026);
  const [maturity, setMaturity] = useState<'SU' | '13+' | '16+' | '18+'>('13+');
  const [director, setDirector] = useState('');
  const [productionHouse, setProductionHouse] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [draftFilmPreRoll, setDraftFilmPreRoll] = useState<PreRollSetupInput>({
    mode: 'global',
    selectedSlotIds: [],
    customFiles: [],
  });
  const [isSavingFilm, setIsSavingFilm] = useState(false);
  const [filmStatus, setFilmStatus] = useState<string | null>(null);

  // Uploaded film settings editor state
  const [editingFilmId, setEditingFilmId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTagline, setEditTagline] = useState('');
  const [editGenre, setEditGenre] = useState<GenreKey>('Drama');
  const [editYear, setEditYear] = useState(2026);
  const [editMaturity, setEditMaturity] = useState<'SU' | '13+' | '16+' | '18+'>('13+');
  const [editQuality, setEditQuality] = useState<'4K HDR' | 'Dolby Vision' | 'HD'>('HD');
  const [editDirector, setEditDirector] = useState('');
  const [editProductionHouse, setEditProductionHouse] = useState('');
  const [editCastText, setEditCastText] = useState('');
  const [editSynopsis, setEditSynopsis] = useState('');
  const [editTrending, setEditTrending] = useState(false);
  const [editKidsFriendly, setEditKidsFriendly] = useState(false);
  const [editFeaturedHero, setEditFeaturedHero] = useState(false);
  const [editVideoFile, setEditVideoFile] = useState<File | null>(null);
  const [editTrailerFile, setEditTrailerFile] = useState<File | null>(null);
  const [editTrailerDuration, setEditTrailerDuration] = useState<string>('');
  const [removeExistingTrailer, setRemoveExistingTrailer] = useState(false);
  const [editPosterFile, setEditPosterFile] = useState<File | null>(null);
  const [removeExistingPoster, setRemoveExistingPoster] = useState(false);
  const [editBannerFile, setEditBannerFile] = useState<File | null>(null);
  const [removeExistingBanner, setRemoveExistingBanner] = useState(false);
  const [isUpdatingFilm, setIsUpdatingFilm] = useState(false);
  const [editSuccessId, setEditSuccessId] = useState<string | null>(null);

  // Pre-roll state
  const [uploadingSlotId, setUploadingSlotId] = useState<string | null>(null);
  const [isAddingSlot, setIsAddingSlot] = useState(false);
  const [previewSlotId, setPreviewSlotId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedOverrideMediaId, setSelectedOverrideMediaId] = useState<string>(
    () => allCatalogItems[0]?.id || ''
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const openFilmEditor = (film: MediaItem) => {
    if (editingFilmId === film.id) {
      setEditingFilmId(null);
      return;
    }
    setEditingFilmId(film.id);
    setEditTitle(film.title);
    setEditTagline(film.tagline);
    setEditGenre(film.genres[0] || 'Drama');
    setEditYear(film.year);
    setEditMaturity(film.maturity);
    setEditQuality(film.quality);
    setEditDirector(film.director);
    setEditProductionHouse(film.productionHouse || '');
    setEditCastText(film.cast.join(', '));
    setEditSynopsis(film.synopsis);
    setEditTrending(Boolean(film.trending));
    setEditKidsFriendly(Boolean(film.kidsFriendly));
    setEditFeaturedHero(featuredHeroId === film.id);
    setEditVideoFile(null);
    setEditTrailerFile(null);
    setEditTrailerDuration(
      film.trailerDurationSeconds ? String(film.trailerDurationSeconds) : ''
    );
    setRemoveExistingTrailer(false);
    setEditPosterFile(null);
    setRemoveExistingPoster(false);
    setEditBannerFile(null);
    setRemoveExistingBanner(false);
    setEditSuccessId(null);
  };

  const handleSaveFilmEdit = async (e: React.FormEvent, filmId: string) => {
    e.preventDefault();
    setIsUpdatingFilm(true);
    try {
      const parsedTrailerSec = Number(editTrailerDuration);
      await onUpdateFilm(filmId, {
        title: editTitle,
        tagline: editTagline,
        genre: editGenre,
        year: Number(editYear) || 2026,
        maturity: editMaturity,
        quality: editQuality,
        director: editDirector,
        productionHouse: editProductionHouse,
        castText: editCastText,
        synopsis: editSynopsis,
        trending: editTrending,
        kidsFriendly: editKidsFriendly,
        isFeaturedHero: editFeaturedHero,
        videoFile: editVideoFile || undefined,
        trailerFile: removeExistingTrailer ? null : editTrailerFile || undefined,
        trailerDurationSeconds: removeExistingTrailer
          ? null
          : Number.isFinite(parsedTrailerSec) && parsedTrailerSec > 0
          ? parsedTrailerSec
          : undefined,
        posterFile: removeExistingPoster ? null : editPosterFile || undefined,
        bannerFile: removeExistingBanner ? null : editBannerFile || undefined,
      });
      setEditVideoFile(null);
      setEditTrailerFile(null);
      setRemoveExistingTrailer(false);
      setEditPosterFile(null);
      setRemoveExistingPoster(false);
      setEditBannerFile(null);
      setRemoveExistingBanner(false);
      setEditSuccessId(filmId);
    } finally {
      setIsUpdatingFilm(false);
    }
  };

  const handleVideoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVideoFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '));
    }
    setFilmStatus(null);
  };

  const handleSubmitFilm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoFile) {
      setFilmStatus('Pilih file video terlebih dahulu.');
      return;
    }
    if (!title.trim()) {
      setFilmStatus('Masukkan judul film.');
      return;
    }

    setIsSavingFilm(true);
    setFilmStatus(null);
    try {
      const durationSec = await readVideoDuration(videoFile);
      const id = `upload-${Date.now()}`;
      const newFilm: MediaItem = {
        id,
        title: title.trim(),
        tagline: 'Koleksi unggahan pribadi di MZ Cinema.',
        kind: 'movie',
        year: Number(year) || 2026,
        maturity,
        quality: 'HD',
        durationLabel: formatDurationLabel(durationSec),
        durationSeconds: Math.max(5, durationSec),
        genres: [genre],
        director: director.trim() || 'Unggahan Studio',
        productionHouse: productionHouse.trim() || 'MZ CINEMA Studio',
        cast: ['Koleksi Pribadi'],
        synopsis:
          synopsis.trim() ||
          `Film unggahan pribadi "${title.trim()}" yang diputar langsung di pemutar sinema MZ Cinema.`,
        posterTheme: {
          palette: ['#181014', '#2d141b', '#09090b'],
          accent: '#e50914',
          motif: 'protocol',
        },
        kidsFriendly: maturity === 'SU',
      };

      await onAddFilm(
        newFilm,
        videoFile,
        posterFile || undefined,
        bannerFile || undefined,
        draftFilmPreRoll,
        trailerFile || undefined
      );
      setVideoFile(null);
      setTrailerFile(null);
      setTrailerDurationSec(null);
      setPosterFile(null);
      setBannerFile(null);
      setTitle('');
      setDirector('');
      setProductionHouse('');
      setSynopsis('');
      setDraftFilmPreRoll({
        mode: 'global',
        selectedSlotIds: [],
        customFiles: [],
      });
      setFilmStatus('Film berhasil diunggah dan siap diatur atau diputar di bawah.');
    } catch {
      setFilmStatus('Gagal menyimpan film. Pastikan ukuran dan format video didukung browser.');
    } finally {
      setIsSavingFilm(false);
    }
  };

  const handlePreRollUpload = async (slotId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSlotId(slotId);
    try {
      await onUpdatePreRoll(slotId, file);
    } finally {
      setUploadingSlotId(null);
      e.target.value = '';
    }
  };

  const handleAddSlotWithFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsAddingSlot(true);
    try {
      await onAddPreRollSlot(file);
    } finally {
      setIsAddingSlot(false);
      e.target.value = '';
    }
  };

  const handlePreviewSlot = async (slotId: string, assetKey: string) => {
    if (previewSlotId === slotId) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setPreviewSlotId(null);
      return;
    }
    const url = await getMediaBlobUrl(assetKey);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(url);
    setPreviewSlotId(slotId);
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-modal-title"
      onClick={onClose}
    >
      <div className="flex min-h-full items-start justify-center p-0 sm:p-6 md:p-10">
        <div
          className="relative w-full max-w-3xl overflow-hidden bg-zinc-950 sm:rounded-2xl border border-zinc-800 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-zinc-800/80 px-5 py-5 sm:px-7">
            <div>
              <h2 id="studio-modal-title" className="font-display text-3xl font-bold text-white">
                Studio MZ Cinema
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Unggah film, kelola serial beserta sambungan episode, dan atur slot video pembuka secara bebas.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup studio"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-900 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Segmented Tabs */}
          <div className="border-b border-zinc-800/80 px-5 py-3 sm:px-7">
            <div className="no-scrollbar flex overflow-x-auto rounded-lg bg-zinc-900 p-1 w-fit max-w-full">
              <button
                type="button"
                onClick={() => setTab('upload')}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium transition whitespace-nowrap ${
                  tab === 'upload'
                    ? 'bg-white text-zinc-950 font-semibold'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Film className="h-4 w-4" />
                <span>Unggah Film</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('series')}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium transition whitespace-nowrap ${
                  tab === 'series'
                    ? 'bg-white text-zinc-950 font-semibold'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Layers className="h-4 w-4" />
                <span>Serial & Episode</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('preroll')}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium transition whitespace-nowrap ${
                  tab === 'preroll'
                    ? 'bg-white text-zinc-950 font-semibold'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Video className="h-4 w-4" />
                <span>Video Pembuka ({preRollConfig.slots.length} Slot)</span>
              </button>
            </div>
          </div>

          {/* Tab Content */}
          <div className="p-5 sm:p-7">
            {tab === 'upload' ? (
              <div className="space-y-8">
                <form onSubmit={handleSubmitFilm} className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="flex min-h-[108px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 p-4 text-center transition hover:border-zinc-500 hover:bg-zinc-900">
                      <Upload className="h-5 w-5 text-[#e50914]" />
                      <span className="mt-2 line-clamp-1 text-sm font-semibold text-white">
                        {videoFile ? videoFile.name : 'Pilih File Video Film'}
                      </span>
                      <span className="mt-1 text-xs text-zinc-400">
                        MP4, WebM, atau MOV
                      </span>
                      <input
                        type="file"
                        accept="video/*"
                        onChange={handleVideoPick}
                        className="sr-only"
                      />
                    </label>

                    <label className="flex min-h-[108px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 p-4 text-center transition hover:border-zinc-500 hover:bg-zinc-900">
                      <Film className="h-5 w-5 text-[#e50914]" />
                      <span className="mt-2 line-clamp-1 text-sm font-semibold text-white">
                        {trailerFile ? trailerFile.name : 'Upload Trailer (Opsional)'}
                      </span>
                      <span className="mt-1 text-xs text-zinc-400">
                        {trailerDurationSec
                          ? `Durasi: ${formatDurationLabel(trailerDurationSec)} (${trailerDurationSec}d)`
                          : 'Video cuplikan film'}
                      </span>
                      <input
                        type="file"
                        accept="video/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          setTrailerFile(f);
                          if (f) {
                            void readVideoDuration(f).then((d) =>
                              setTrailerDurationSec(Math.max(1, Math.round(d)))
                            );
                          } else {
                            setTrailerDurationSec(null);
                          }
                        }}
                        className="sr-only"
                      />
                    </label>

                    <label className="flex min-h-[108px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 p-4 text-center transition hover:border-zinc-500 hover:bg-zinc-900">
                      <Upload className="h-5 w-5 text-zinc-300" />
                      <span className="mt-2 line-clamp-1 text-sm font-semibold text-white">
                        {posterFile ? posterFile.name : 'Upload Poster (Opsional)'}
                      </span>
                      <span className="mt-1 text-xs text-zinc-400">
                        Rasio vertikal 3:4
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setPosterFile(e.target.files?.[0] || null)}
                        className="sr-only"
                      />
                    </label>

                    <label className="flex min-h-[108px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 p-4 text-center transition hover:border-zinc-500 hover:bg-zinc-900">
                      <Upload className="h-5 w-5 text-zinc-300" />
                      <span className="mt-2 line-clamp-1 text-sm font-semibold text-white">
                        {bannerFile ? bannerFile.name : 'Upload Banner (Opsional)'}
                      </span>
                      <span className="mt-1 text-xs text-zinc-400">
                        Rasio lanskap 16:9
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setBannerFile(e.target.files?.[0] || null)}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor="film-title" className="block text-xs font-medium text-zinc-300">
                        Judul Film
                      </label>
                      <input
                        id="film-title"
                        type="text"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Contoh: Malam di Pelabuhan"
                        className="mt-1.5 h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="film-director" className="block text-xs font-medium text-zinc-300">
                        Sutradara / Pembuat
                      </label>
                      <input
                        id="film-director"
                        type="text"
                        value={director}
                        onChange={(e) => setDirector(e.target.value)}
                        placeholder="Nama sutradara"
                        className="mt-1.5 h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="film-production-house"
                        className="block text-xs font-medium text-zinc-300"
                      >
                        Rumah Produksi
                      </label>
                      <input
                        id="film-production-house"
                        type="text"
                        value={productionHouse}
                        onChange={(e) => setProductionHouse(e.target.value)}
                        placeholder="Contoh: MZ CINEMA Studio"
                        className="mt-1.5 h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor="film-genre" className="block text-xs font-medium text-zinc-300">
                        Genre
                      </label>
                      <select
                        id="film-genre"
                        value={genre}
                        onChange={(e) => setGenre(e.target.value as GenreKey)}
                        className="mt-1.5 h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                      >
                        {GENRES.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="film-year" className="block text-xs font-medium text-zinc-300">
                        Tahun Rilis
                      </label>
                      <input
                        id="film-year"
                        type="number"
                        min={1950}
                        max={2035}
                        value={year}
                        onChange={(e) => setYear(Number(e.target.value))}
                        className="mt-1.5 h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white tabular-nums focus:border-zinc-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="film-maturity" className="block text-xs font-medium text-zinc-300">
                        Rating Usia
                      </label>
                      <select
                        id="film-maturity"
                        value={maturity}
                        onChange={(e) =>
                          setMaturity(e.target.value as 'SU' | '13+' | '16+' | '18+')
                        }
                        className="mt-1.5 h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                      >
                        {MATURITIES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="film-synopsis" className="block text-xs font-medium text-zinc-300">
                      Sinopsis Singkat
                    </label>
                    <textarea
                      id="film-synopsis"
                      rows={2}
                      value={synopsis}
                      onChange={(e) => setSynopsis(e.target.value)}
                      placeholder="Ceritakan secara singkat tentang film ini..."
                      className="mt-1.5 w-full rounded-lg border border-zinc-800 bg-zinc-900 p-3 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
                    />
                  </div>

                  <DraftPreRollSelector
                    label="Opsi Video Pembuka Film Ini"
                    value={draftFilmPreRoll}
                    globalSlots={preRollConfig.slots}
                    onChange={setDraftFilmPreRoll}
                  />

                  {filmStatus && (
                    <p className="text-sm font-medium text-zinc-200">{filmStatus}</p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingFilm}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#e50914] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#f6121d] disabled:opacity-50"
                    >
                      <Upload className="h-4 w-4" />
                      <span>{isSavingFilm ? 'Menyimpan...' : 'Simpan & Terbitkan Film'}</span>
                    </button>
                  </div>
                </form>

                {/* Uploaded Films Management & Settings (Selected Element Target) */}
                <div className="border-t border-zinc-800/80 pt-6">
                  <div className="flex items-baseline justify-between gap-4">
                    <div>
                      <h3 className="font-display text-2xl font-bold text-white">
                        Pengaturan Film yang Sudah Diupload ({uploadedMovies.length})
                      </h3>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        Ubah judul, poster, file video, rating usia, atau jadikan sorotan banner utama.
                      </p>
                    </div>
                  </div>

                  {uploadedMovies.length === 0 ? (
                    <div className="mt-4 rounded-xl border border-zinc-800/80 bg-zinc-900/30 p-6 text-center">
                      <p className="text-sm font-medium text-zinc-300">
                        Belum ada film yang diunggah.
                      </p>
                      <p className="mt-1 text-xs text-zinc-500">
                        Unggah film lewat formulir di atas untuk mulai mengatur judul, poster, dan tayangannya di sini.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {uploadedMovies.map((film) => {
                        const isEditing = editingFilmId === film.id;
                        const isHero = featuredHeroId === film.id;

                        return (
                          <div
                            key={film.id}
                            className="rounded-xl border border-zinc-800/90 bg-zinc-900/40 overflow-hidden"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-4 p-3.5">
                              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-zinc-900">
                                  <PosterArtwork
                                    item={film}
                                    className="h-full w-full"
                                    showTitleOnArt={false}
                                    customPosterKey={customPosterKeys[film.id]}
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-semibold text-white">
                                    {film.title}
                                  </p>
                                  <p className="mt-0.5 truncate text-xs text-zinc-400">
                                    {film.year} · {film.genres[0]} · {film.maturity} · {film.durationLabel}
                                    {isHero ? ' · Banner Hero Utama' : ''}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openFilmEditor(film)}
                                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition ${
                                    isEditing
                                      ? 'border-white bg-white text-zinc-950'
                                      : 'border-zinc-700 bg-zinc-900 text-zinc-100 hover:border-zinc-500'
                                  }`}
                                >
                                  <Settings2 className="h-3.5 w-3.5" />
                                  <span>{isEditing ? 'Tutup Atur' : 'Atur Film'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onPlayFilm(film);
                                  }}
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
                                >
                                  <Play className="h-3.5 w-3.5 fill-zinc-950" />
                                  <span>Putar</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (editingFilmId === film.id) setEditingFilmId(null);
                                    void onDeleteFilm(film.id);
                                  }}
                                  aria-label={`Hapus ${film.title}`}
                                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 transition hover:border-zinc-600 hover:text-white"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>

                            {/* Expanded Per-Film Settings Form */}
                            {isEditing && (
                              <form
                                onSubmit={(e) => void handleSaveFilmEdit(e, film.id)}
                                className="border-t border-zinc-800/80 bg-zinc-950/70 p-4 space-y-4"
                              >
                                <div className="grid gap-3.5 sm:grid-cols-2">
                                  <div>
                                    <label className="block text-xs font-medium text-zinc-300">
                                      Judul Film
                                    </label>
                                    <input
                                      type="text"
                                      required
                                      value={editTitle}
                                      onChange={(e) => setEditTitle(e.target.value)}
                                      className="mt-1 h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-medium text-zinc-300">
                                      Tagline Singkat
                                    </label>
                                    <input
                                      type="text"
                                      value={editTagline}
                                      onChange={(e) => setEditTagline(e.target.value)}
                                      className="mt-1 h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                                    />
                                  </div>
                                </div>

                                <div className="grid gap-3.5 sm:grid-cols-3">
                                  <div>
                                    <label className="block text-xs font-medium text-zinc-300">
                                      Sutradara / Pembuat
                                    </label>
                                    <input
                                      type="text"
                                      value={editDirector}
                                      onChange={(e) => setEditDirector(e.target.value)}
                                      className="mt-1 h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-medium text-zinc-300">
                                      Rumah Produksi
                                    </label>
                                    <input
                                      type="text"
                                      value={editProductionHouse}
                                      onChange={(e) => setEditProductionHouse(e.target.value)}
                                      placeholder="MZ CINEMA Studio"
                                      className="mt-1 h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-medium text-zinc-300">
                                      Pemeran (pisahkan dengan koma)
                                    </label>
                                    <input
                                      type="text"
                                      value={editCastText}
                                      onChange={(e) => setEditCastText(e.target.value)}
                                      className="mt-1 h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                                    />
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                                  <div>
                                    <label className="block text-xs font-medium text-zinc-300">
                                      Genre
                                    </label>
                                    <select
                                      value={editGenre}
                                      onChange={(e) => setEditGenre(e.target.value as GenreKey)}
                                      className="mt-1 h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-sm text-white focus:border-zinc-500 focus:outline-none"
                                    >
                                      {GENRES.map((g) => (
                                        <option key={g} value={g}>
                                          {g}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div>
                                    <label className="block text-xs font-medium text-zinc-300">
                                      Tahun
                                    </label>
                                    <input
                                      type="number"
                                      min={1950}
                                      max={2035}
                                      value={editYear}
                                      onChange={(e) => setEditYear(Number(e.target.value))}
                                      className="mt-1 h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-sm text-white tabular-nums focus:border-zinc-500 focus:outline-none"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs font-medium text-zinc-300">
                                      Rating Usia
                                    </label>
                                    <select
                                      value={editMaturity}
                                      onChange={(e) =>
                                        setEditMaturity(
                                          e.target.value as 'SU' | '13+' | '16+' | '18+'
                                        )
                                      }
                                      className="mt-1 h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-sm text-white focus:border-zinc-500 focus:outline-none"
                                    >
                                      {MATURITIES.map((m) => (
                                        <option key={m} value={m}>
                                          {m}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div>
                                    <label className="block text-xs font-medium text-zinc-300">
                                      Label Kualitas
                                    </label>
                                    <select
                                      value={editQuality}
                                      onChange={(e) =>
                                        setEditQuality(
                                          e.target.value as '4K HDR' | 'Dolby Vision' | 'HD'
                                        )
                                      }
                                      className="mt-1 h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-sm text-white focus:border-zinc-500 focus:outline-none"
                                    >
                                      {QUALITIES.map((q) => (
                                        <option key={q} value={q}>
                                          {q}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-xs font-medium text-zinc-300">
                                    Sinopsis
                                  </label>
                                  <textarea
                                    rows={2}
                                    value={editSynopsis}
                                    onChange={(e) => setEditSynopsis(e.target.value)}
                                    className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-900 p-2.5 text-sm text-white focus:border-zinc-500 focus:outline-none"
                                  />
                                </div>

                                {/* Replace Video / Poster / Banner */}
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:border-zinc-500">
                                    <Upload className="h-3.5 w-3.5 text-[#e50914]" />
                                    <span>
                                      {editVideoFile
                                        ? `Video Baru: ${editVideoFile.name}`
                                        : 'Ganti File Video'}
                                    </span>
                                    <input
                                      type="file"
                                      accept="video/*"
                                      onChange={(e) =>
                                        setEditVideoFile(e.target.files?.[0] || null)
                                      }
                                      className="sr-only"
                                    />
                                  </label>

                                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:border-zinc-500">
                                    <Film className="h-3.5 w-3.5 text-[#e50914]" />
                                    <span>
                                      {editTrailerFile
                                        ? `Trailer Baru: ${editTrailerFile.name}`
                                        : film.trailerAssetKey
                                        ? 'Ganti Trailer'
                                        : 'Upload Trailer'}
                                    </span>
                                    <input
                                      type="file"
                                      accept="video/*"
                                      onChange={(e) => {
                                        const f = e.target.files?.[0] || null;
                                        setEditTrailerFile(f);
                                        setRemoveExistingTrailer(false);
                                        if (f) {
                                          void readVideoDuration(f).then((d) =>
                                            setEditTrailerDuration(String(Math.max(1, Math.round(d))))
                                          );
                                        }
                                      }}
                                      className="sr-only"
                                    />
                                  </label>

                                  {(film.trailerAssetKey || editTrailerFile) && !removeExistingTrailer && (
                                    <>
                                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1 text-xs text-zinc-300">
                                        <span>Durasi:</span>
                                        <input
                                          type="number"
                                          min={1}
                                          max={1800}
                                          aria-label="Durasi trailer dalam detik"
                                          value={editTrailerDuration}
                                          onChange={(e) => setEditTrailerDuration(e.target.value)}
                                          className="w-16 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-center font-mono text-xs text-white tabular-nums focus:border-zinc-500 focus:outline-none"
                                        />
                                        <span className="text-zinc-500">detik</span>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditTrailerFile(null);
                                          setEditTrailerDuration('');
                                          setRemoveExistingTrailer(true);
                                        }}
                                        className="min-h-[38px] rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:border-zinc-600 hover:text-white"
                                      >
                                        Hapus Trailer
                                      </button>
                                    </>
                                  )}

                                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:border-zinc-500">
                                    <Upload className="h-3.5 w-3.5" />
                                    <span>
                                      {editPosterFile
                                        ? `Poster Baru: ${editPosterFile.name}`
                                        : 'Upload Poster'}
                                    </span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      onChange={(e) => {
                                        setEditPosterFile(e.target.files?.[0] || null);
                                        setRemoveExistingPoster(false);
                                      }}
                                      className="sr-only"
                                    />
                                  </label>

                                  {(film.posterAssetKey || editPosterFile) && !removeExistingPoster && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditPosterFile(null);
                                        setRemoveExistingPoster(true);
                                      }}
                                      className="min-h-[38px] rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:border-zinc-600 hover:text-white"
                                    >
                                      Hapus Poster
                                    </button>
                                  )}

                                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:border-zinc-500">
                                    <Upload className="h-3.5 w-3.5" />
                                    <span>
                                      {editBannerFile
                                        ? `Banner Baru: ${editBannerFile.name}`
                                        : 'Upload Banner'}
                                    </span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      onChange={(e) => {
                                        setEditBannerFile(e.target.files?.[0] || null);
                                        setRemoveExistingBanner(false);
                                      }}
                                      className="sr-only"
                                    />
                                  </label>

                                  {(film.backdropAssetKey || editBannerFile) && !removeExistingBanner && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditBannerFile(null);
                                        setRemoveExistingBanner(true);
                                      }}
                                      className="min-h-[38px] rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:border-zinc-600 hover:text-white"
                                    >
                                      Hapus Banner
                                    </button>
                                  )}
                                </div>

                                {/* Visibility / Catalog Placement Toggles */}
                                <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-zinc-300">
                                  <label className="inline-flex cursor-pointer items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={editTrending}
                                      onChange={(e) => setEditTrending(e.target.checked)}
                                      className="h-4 w-4 accent-[#e50914]"
                                    />
                                    <span>Tampilkan di Sedang Tren</span>
                                  </label>

                                  <label className="inline-flex cursor-pointer items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={editKidsFriendly}
                                      onChange={(e) => setEditKidsFriendly(e.target.checked)}
                                      className="h-4 w-4 accent-[#e50914]"
                                    />
                                    <span>Ramah Anak</span>
                                  </label>

                                  <label className="inline-flex cursor-pointer items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={editFeaturedHero}
                                      onChange={(e) => setEditFeaturedHero(e.target.checked)}
                                      className="h-4 w-4 accent-[#e50914]"
                                    />
                                    <span>Jadikan Banner Hero Utama</span>
                                  </label>
                                </div>

                                <MediaPreRollPicker
                                  mediaId={film.id}
                                  mediaTitle={film.title}
                                  preRollConfig={preRollConfig}
                                  onSetMediaPreRollMode={onSetMediaPreRollMode}
                                  onToggleMediaGlobalSlot={onToggleMediaGlobalSlot}
                                  onAddMediaCustomPreRoll={onAddMediaCustomPreRoll}
                                  onUpdateMediaCustomPreRoll={onUpdateMediaCustomPreRoll}
                                  onUpdateMediaCustomPreRollTitle={onUpdateMediaCustomPreRollTitle}
                                  onToggleMediaCustomPreRollEnabled={
                                    onToggleMediaCustomPreRollEnabled
                                  }
                                  onDeleteMediaCustomPreRoll={onDeleteMediaCustomPreRoll}
                                />

                                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-800/70">
                                  <span className="text-xs text-emerald-400 flex items-center gap-1.5">
                                    {editSuccessId === film.id && (
                                      <>
                                        <Check className="h-3.5 w-3.5" />
                                        <span>Perubahan film tersimpan</span>
                                      </>
                                    )}
                                  </span>

                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setEditingFilmId(null)}
                                      className="min-h-[38px] rounded-lg border border-zinc-700 px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white"
                                    >
                                      Batal
                                    </button>
                                    <button
                                      type="submit"
                                      disabled={isUpdatingFilm}
                                      className="min-h-[38px] rounded-lg bg-[#e50914] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#f6121d] disabled:opacity-50"
                                    >
                                      {isUpdatingFilm ? 'Menyimpan...' : 'Simpan Perubahan'}
                                    </button>
                                  </div>
                                </div>
                              </form>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : tab === 'series' ? (
              <SeriesStudioTab
                uploadedSeries={uploadedSeries}
                featuredHeroId={featuredHeroId}
                customPosterKeys={customPosterKeys}
                preRollConfig={preRollConfig}
                onClose={onClose}
                onPlaySeries={onPlayFilm}
                onAddSeries={onAddSeries}
                onUpdateSeries={onUpdateFilm}
                onDeleteSeries={onDeleteFilm}
                onAddEpisode={onAddEpisode}
                onUpdateEpisode={onUpdateEpisode}
                onDeleteEpisode={onDeleteEpisode}
                onMoveEpisode={onMoveEpisode}
                onSetMediaPreRollMode={onSetMediaPreRollMode}
                onToggleMediaGlobalSlot={onToggleMediaGlobalSlot}
                onAddMediaCustomPreRoll={onAddMediaCustomPreRoll}
                onUpdateMediaCustomPreRoll={onUpdateMediaCustomPreRoll}
                onUpdateMediaCustomPreRollTitle={onUpdateMediaCustomPreRollTitle}
                onToggleMediaCustomPreRollEnabled={onToggleMediaCustomPreRollEnabled}
                onDeleteMediaCustomPreRoll={onDeleteMediaCustomPreRoll}
              />
            ) : (
              /* Tab 3: Dynamic Pre-roll Slots + Per-Film/Per-Series Openings */
              <div className="space-y-6">
                <div className="flex flex-col gap-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="max-w-lg">
                      <h3 className="text-sm font-semibold text-white">
                        Slot Video Pembuka Global ({preRollConfig.slots.length} Slot)
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                        Atur video pembuka umum, pilih mode beda tiap judul secara otomatis, atau tentukan video pembuka khusus untuk masing-masing film dan serial di bawah.
                      </p>
                    </div>
                    <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2.5 text-xs font-medium text-zinc-200 shrink-0">
                      <input
                        type="checkbox"
                        checked={preRollConfig.allowSkip}
                        onChange={(e) => onSetAllowSkip(e.target.checked)}
                        className="h-4 w-4 accent-[#e50914]"
                      />
                      <span>Izinkan tombol Lewati</span>
                    </label>
                  </div>

                  {/* Global Playback Mode Option */}
                  <div className="border-t border-zinc-800/80 pt-3 space-y-2">
                    <p className="text-xs font-semibold text-zinc-300">
                      Opsi Putar Video Pembuka (untuk Film/Serial tanpa pengaturan khusus)
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => onSetPreRollPlaybackMode('sequential')}
                        className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                          (preRollConfig.playbackMode || 'sequential') === 'sequential'
                            ? 'border-white bg-white text-zinc-950 font-semibold'
                            : 'border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-600'
                        }`}
                      >
                        <div>Putar Semua Slot Berurutan</div>
                        <div
                          className={`mt-0.5 text-[11px] font-normal ${
                            (preRollConfig.playbackMode || 'sequential') === 'sequential'
                              ? 'text-zinc-700'
                              : 'text-zinc-500'
                          }`}
                        >
                          Semua slot aktif diputar bergantian sebelum tayangan.
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onSetPreRollPlaybackMode('per-title')}
                        className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                          preRollConfig.playbackMode === 'per-title'
                            ? 'border-[#e50914] bg-[#e50914] text-white font-semibold'
                            : 'border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-600'
                        }`}
                      >
                        <div>Beda Video Tiap Film &amp; Serial</div>
                        <div
                          className={`mt-0.5 text-[11px] font-normal ${
                            preRollConfig.playbackMode === 'per-title'
                              ? 'text-white/85'
                              : 'text-zinc-500'
                          }`}
                        >
                          Otomatis memutar 1 slot video berbeda untuk tiap judul.
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 border-t border-zinc-800/80 pt-3">
                    <button
                      type="button"
                      disabled={isAddingSlot}
                      onClick={() => void onAddPreRollSlot()}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#e50914] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#f6121d] disabled:opacity-50"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Tambah Slot Kosong</span>
                    </button>

                    <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-800">
                      <Upload className="h-4 w-4 text-[#e50914]" />
                      <span>{isAddingSlot ? 'Menambahkan...' : 'Tambah Slot + Upload Video'}</span>
                      <input
                        type="file"
                        accept="video/*"
                        onChange={(e) => void handleAddSlotWithFile(e)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                {/* Per-Film & Per-Series Custom Opening Video Section */}
                {(() => {
                  const overridesMap = preRollConfig.overridesByMedia || {};
                  const customizedEntries = Object.entries(overridesMap)
                    .map(([id, ov]) => ({
                      media: allCatalogItems.find((item) => item.id === id),
                      override: ov,
                    }))
                    .filter((entry): entry is { media: MediaItem; override: typeof overridesMap[string] } =>
                      Boolean(entry.media)
                    );

                  const activeTarget =
                    allCatalogItems.find((item) => item.id === selectedOverrideMediaId) ||
                    allCatalogItems[0];

                  return (
                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-end justify-between">
                        <div>
                          <h3 className="text-sm font-semibold text-white">
                            Video Pembuka Khusus Tiap Film &amp; Serial
                          </h3>
                          <p className="mt-0.5 text-xs text-zinc-400">
                            Pilih film atau serial mana pun untuk memasang video pembuka yang berbeda-beda atau menonaktifkan pembuka khusus judul tersebut.
                          </p>
                        </div>

                        <div className="sm:w-72">
                          <label
                            htmlFor="preroll-media-select"
                            className="block text-[11px] font-medium text-zinc-400"
                          >
                            Pilih Film / Serial
                          </label>
                          <select
                            id="preroll-media-select"
                            value={activeTarget?.id || ''}
                            onChange={(e) => setSelectedOverrideMediaId(e.target.value)}
                            className="mt-1 h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-xs font-medium text-white focus:border-zinc-500 focus:outline-none"
                          >
                            {uploadedFilms.length > 0 && (
                              <optgroup label="Unggahan Anda">
                                {uploadedFilms.map((item) => (
                                  <option key={item.id} value={item.id}>
                                    {item.kind === 'series' ? 'Serial' : 'Film'} · {item.title}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            <optgroup label="Katalog Serial">
                              {allCatalogItems
                                .filter((i) => !i.isUploaded && i.kind === 'series')
                                .map((item) => (
                                  <option key={item.id} value={item.id}>
                                    Serial · {item.title}
                                  </option>
                                ))}
                            </optgroup>
                            <optgroup label="Katalog Film">
                              {allCatalogItems
                                .filter((i) => !i.isUploaded && i.kind === 'movie')
                                .map((item) => (
                                  <option key={item.id} value={item.id}>
                                    Film · {item.title}
                                  </option>
                                ))}
                            </optgroup>
                          </select>
                        </div>
                      </div>

                      {customizedEntries.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800/70 pt-3">
                          <span className="text-[11px] font-medium text-zinc-400">
                            Sudah Diatur Khusus ({customizedEntries.length}):
                          </span>
                          {customizedEntries.map(({ media, override }) => {
                            const isSelected = activeTarget?.id === media.id;
                            const label =
                              override.mode === 'none'
                                ? 'Tanpa Pembuka'
                                : `${override.selectedSlotIds.length + override.customSlots.length} Video`;
                            return (
                              <button
                                key={media.id}
                                type="button"
                                onClick={() => setSelectedOverrideMediaId(media.id)}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                                  isSelected
                                    ? 'border-[#e50914] bg-[#e50914]/15 text-white'
                                    : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500'
                                }`}
                              >
                                <span>{media.title}</span>
                                <span className="text-[10px] text-zinc-400">({label})</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {activeTarget && (
                        <MediaPreRollPicker
                          mediaId={activeTarget.id}
                          mediaTitle={activeTarget.title}
                          preRollConfig={preRollConfig}
                          onSetMediaPreRollMode={onSetMediaPreRollMode}
                          onToggleMediaGlobalSlot={onToggleMediaGlobalSlot}
                          onAddMediaCustomPreRoll={onAddMediaCustomPreRoll}
                          onUpdateMediaCustomPreRoll={onUpdateMediaCustomPreRoll}
                          onUpdateMediaCustomPreRollTitle={onUpdateMediaCustomPreRollTitle}
                          onToggleMediaCustomPreRollEnabled={onToggleMediaCustomPreRollEnabled}
                          onDeleteMediaCustomPreRoll={onDeleteMediaCustomPreRoll}
                        />
                      )}
                    </div>
                  );
                })()}

                <div className="grid gap-4 sm:grid-cols-2">
                  {preRollConfig.slots.map((slot, idx) => (
                    <div
                      key={slot.id}
                      className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/40 p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[#e50914]">
                            SLOT {String(slot.slot).padStart(2, '0')}
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => onMovePreRollSlot(slot.id, 'up')}
                              aria-label={`Geser slot ${slot.slot} lebih awal`}
                              className="flex h-7 w-7 items-center justify-center rounded border border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-white disabled:opacity-30"
                            >
                              <ArrowLeft className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === preRollConfig.slots.length - 1}
                              onClick={() => onMovePreRollSlot(slot.id, 'down')}
                              aria-label={`Geser slot ${slot.slot} lebih akhir`}
                              className="flex h-7 w-7 items-center justify-center rounded border border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-white disabled:opacity-30"
                            >
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (previewSlotId === slot.id) setPreviewSlotId(null);
                                void onDeletePreRollSlot(slot.id);
                              }}
                              aria-label={`Hapus slot ${slot.slot}`}
                              className="flex h-7 w-7 items-center justify-center rounded border border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-white"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-3">
                          <input
                            type="text"
                            value={slot.title}
                            onChange={(e) => onUpdatePreRollTitle(slot.id, e.target.value)}
                            aria-label={`Nama slot ${slot.slot}`}
                            className="h-9 min-w-0 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 font-display text-lg font-bold text-white focus:border-zinc-500 focus:outline-none"
                          />
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-zinc-300 shrink-0">
                            <input
                              type="checkbox"
                              checked={slot.enabled}
                              onChange={() => onTogglePreRollEnabled(slot.id)}
                              className="h-4 w-4 accent-[#e50914]"
                            />
                            <span>{slot.enabled ? 'Aktif' : 'Nonaktif'}</span>
                          </label>
                        </div>

                        <p className="mt-1.5 text-xs text-zinc-400 truncate">
                          {slot.hasCustomVideo
                            ? `Video Anda (${slot.fileName}) · ${slot.durationSeconds}d`
                            : `Video bawaan MZ Cinema · ${slot.durationSeconds}d`}
                        </p>
                      </div>

                      {previewSlotId === slot.id && previewUrl && (
                        <div className="mt-4 overflow-hidden rounded-lg bg-black">
                          <video
                            src={previewUrl}
                            controls
                            autoPlay
                            className="aspect-video w-full object-contain"
                          />
                        </div>
                      )}

                      <div className="mt-5 flex flex-wrap items-center gap-2">
                        <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200">
                          <Upload className="h-3.5 w-3.5" />
                          <span>
                            {uploadingSlotId === slot.id
                              ? 'Mengunggah...'
                              : slot.hasCustomVideo
                              ? `Ganti Video ${slot.slot}`
                              : `Unggah Video ${slot.slot}`}
                          </span>
                          <input
                            type="file"
                            accept="video/*"
                            onChange={(e) => void handlePreRollUpload(slot.id, e)}
                            className="sr-only"
                          />
                        </label>

                        {slot.hasCustomVideo && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handlePreviewSlot(slot.id, slot.assetKey)}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 hover:text-white"
                            >
                              <Play className="h-3.5 w-3.5" />
                              <span>{previewSlotId === slot.id ? 'Tutup' : 'Pratinjau'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (previewSlotId === slot.id) setPreviewSlotId(null);
                                void onResetPreRoll(slot.id);
                              }}
                              aria-label={`Kembalikan bawaan slot ${slot.slot}`}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-800 px-3 py-2 text-xs font-medium text-zinc-400 transition hover:border-zinc-600 hover:text-white"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Reset</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}

                  {/* Quick Add Extra Slot Card */}
                  <button
                    type="button"
                    disabled={isAddingSlot}
                    onClick={() => void onAddPreRollSlot()}
                    className="flex min-h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-900/25 p-5 text-center transition hover:border-zinc-500 hover:bg-zinc-900/50"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-800 text-white">
                      <Plus className="h-5 w-5 text-[#e50914]" />
                    </span>
                    <span className="mt-3 text-sm font-semibold text-white">
                      Tambah Slot Video {preRollConfig.slots.length + 1}
                    </span>
                    <span className="mt-1 text-xs text-zinc-400">
                      Tambah slot video pembuka tambahan secara bebas
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
