import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Film,
  Layers,
  Play,
  Plus,
  Settings2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ALL_GENRES, Episode, GenreKey, MediaItem, PreRollConfig, PreRollSetupInput } from '../types/streaming';
import { formatDurationLabel, readVideoDuration } from '../utils/mediaStorage';
import { DraftPreRollSelector, MediaPreRollPicker } from './MediaPreRollPicker';
import { PosterArtwork } from './PosterArtwork';
import { UploadedFilmUpdatePayload } from './StudioUploadModal';

interface DraftEpisode {
  id: string;
  title: string;
  synopsis: string;
  videoFile: File | null;
  posterFile: File | null;
  bannerFile: File | null;
}

interface SeriesStudioTabProps {
  uploadedSeries: MediaItem[];
  featuredHeroId?: string;
  customPosterKeys: Record<string, string>;
  preRollConfig: PreRollConfig;
  onClose: () => void;
  onPlaySeries: (item: MediaItem, episodeId?: string) => void;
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
  onUpdateSeries: (mediaId: string, updates: UploadedFilmUpdatePayload) => Promise<void>;
  onDeleteSeries: (mediaId: string) => Promise<void>;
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
  onSetMediaPreRollMode: (mediaId: string, mode: 'global' | 'custom' | 'none') => void;
  onToggleMediaGlobalSlot: (mediaId: string, slotId: string) => void;
  onAddMediaCustomPreRoll: (mediaId: string, file: File, customTitle?: string) => Promise<void>;
  onUpdateMediaCustomPreRoll: (mediaId: string, slotId: string, file: File) => Promise<void>;
  onUpdateMediaCustomPreRollTitle: (mediaId: string, slotId: string, title: string) => void;
  onToggleMediaCustomPreRollEnabled: (mediaId: string, slotId: string) => void;
  onDeleteMediaCustomPreRoll: (mediaId: string, slotId: string) => Promise<void>;
}

const MATURITIES: ('SU' | '13+' | '16+' | '18+')[] = ['SU', '13+', '16+', '18+'];
const QUALITIES: ('4K HDR' | 'Dolby Vision' | 'HD')[] = ['4K HDR', 'Dolby Vision', 'HD'];

export const SeriesStudioTab: React.FC<SeriesStudioTabProps> = ({
  uploadedSeries,
  featuredHeroId,
  customPosterKeys,
  preRollConfig,
  onClose,
  onPlaySeries,
  onAddSeries,
  onUpdateSeries,
  onDeleteSeries,
  onAddEpisode,
  onUpdateEpisode,
  onDeleteEpisode,
  onMoveEpisode,
  onSetMediaPreRollMode,
  onToggleMediaGlobalSlot,
  onAddMediaCustomPreRoll,
  onUpdateMediaCustomPreRoll,
  onUpdateMediaCustomPreRollTitle,
  onToggleMediaCustomPreRollEnabled,
  onDeleteMediaCustomPreRoll,
}) => {
  // New series creation state
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [trailerFile, setTrailerFile] = useState<File | null>(null);
  const [trailerDurationSec, setTrailerDurationSec] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [director, setDirector] = useState('');
  const [productionHouse, setProductionHouse] = useState('');
  const [genre, setGenre] = useState<GenreKey>('Drama');
  const [year, setYear] = useState(2026);
  const [maturity, setMaturity] = useState<'SU' | '13+' | '16+' | '18+'>('13+');
  const [seasonLabel, setSeasonLabel] = useState('Musim 1');
  const [synopsis, setSynopsis] = useState('');
  const [draftEpisodes, setDraftEpisodes] = useState<DraftEpisode[]>([
    {
      id: `ep-${Date.now()}-1`,
      title: '',
      synopsis: '',
      videoFile: null,
      posterFile: null,
      bannerFile: null,
    },
  ]);
  const [draftPreRoll, setDraftPreRoll] = useState<PreRollSetupInput>({
    mode: 'global',
    selectedSlotIds: [],
    customFiles: [],
  });
  const [isSavingSeries, setIsSavingSeries] = useState(false);
  const [seriesStatus, setSeriesStatus] = useState<string | null>(null);

  // Editing existing series state
  const [editingSeriesId, setEditingSeriesId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTagline, setEditTagline] = useState('');
  const [editDirector, setEditDirector] = useState('');
  const [editProductionHouse, setEditProductionHouse] = useState('');
  const [editCastText, setEditCastText] = useState('');
  const [editGenre, setEditGenre] = useState<GenreKey>('Drama');
  const [editYear, setEditYear] = useState(2026);
  const [editMaturity, setEditMaturity] = useState<'SU' | '13+' | '16+' | '18+'>('13+');
  const [editQuality, setEditQuality] = useState<'4K HDR' | 'Dolby Vision' | 'HD'>('HD');
  const [editSynopsis, setEditSynopsis] = useState('');
  const [editTrending, setEditTrending] = useState(false);
  const [editKidsFriendly, setEditKidsFriendly] = useState(false);
  const [editFeaturedHero, setEditFeaturedHero] = useState(false);
  const [editPosterFile, setEditPosterFile] = useState<File | null>(null);
  const [removeExistingPoster, setRemoveExistingPoster] = useState(false);
  const [editBannerFile, setEditBannerFile] = useState<File | null>(null);
  const [removeExistingBanner, setRemoveExistingBanner] = useState(false);
  const [editTrailerFile, setEditTrailerFile] = useState<File | null>(null);
  const [editTrailerDuration, setEditTrailerDuration] = useState<string>('');
  const [removeExistingTrailer, setRemoveExistingTrailer] = useState(false);
  const [isUpdatingInfo, setIsUpdatingInfo] = useState(false);
  const [infoSuccessId, setInfoSuccessId] = useState<string | null>(null);

  // Season & episode management inside expanded series
  const [selectedSeasonNum, setSelectedSeasonNum] = useState<number>(1);
  const [newSeasonMode, setNewSeasonMode] = useState(false);
  const [newEpTitle, setNewEpTitle] = useState('');
  const [newEpSynopsis, setNewEpSynopsis] = useState('');
  const [newEpFile, setNewEpFile] = useState<File | null>(null);
  const [newEpPosterFile, setNewEpPosterFile] = useState<File | null>(null);
  const [newEpBannerFile, setNewEpBannerFile] = useState<File | null>(null);
  const [isAddingEp, setIsAddingEp] = useState(false);
  const [epEdits, setEpEdits] = useState<Record<string, { title: string; synopsis: string }>>({});
  const [epSavedId, setEpSavedId] = useState<string | null>(null);

  const handleAddDraftEpisode = () => {
    setDraftEpisodes((prev) => [
      ...prev,
      {
        id: `ep-${Date.now()}-${prev.length + 1}`,
        title: '',
        synopsis: '',
        videoFile: null,
        posterFile: null,
        bannerFile: null,
      },
    ]);
  };

  const handleRemoveDraftEpisode = (epId: string) => {
    setDraftEpisodes((prev) => (prev.length > 1 ? prev.filter((e) => e.id !== epId) : prev));
  };

  const handleDraftEpisodeFile = (epId: string, file: File | null) => {
    setDraftEpisodes((prev) =>
      prev.map((ep) => {
        if (ep.id !== epId) return ep;
        const autoTitle =
          !ep.title.trim() && file
            ? file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ')
            : ep.title;
        return { ...ep, videoFile: file, title: autoTitle };
      })
    );
    setSeriesStatus(null);
  };

  const handleSubmitNewSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setSeriesStatus('Masukkan judul serial terlebih dahulu.');
      return;
    }
    const validEpisodes = draftEpisodes.filter((ep) => Boolean(ep.videoFile));
    if (validEpisodes.length === 0) {
      setSeriesStatus('Pilih minimal 1 file video episode sebelum menerbitkan serial.');
      return;
    }
    if (validEpisodes.length !== draftEpisodes.length) {
      setSeriesStatus('Semua kolom sambungan episode harus memiliki file video, atau hapus episode kosong.');
      return;
    }

    setIsSavingSeries(true);
    setSeriesStatus(null);
    try {
      const id = `series-${Date.now()}`;
      const newSeriesMeta: MediaItem = {
        id,
        title: title.trim(),
        tagline: 'Serial original unggahan di MZ Cinema.',
        kind: 'series',
        year: Number(year) || 2026,
        maturity,
        quality: 'HD',
        durationLabel: `1 Musim · ${validEpisodes.length} Episode`,
        durationSeconds: 120,
        genres: [genre],
        director: director.trim() || 'Unggahan Studio',
        productionHouse: productionHouse.trim() || 'MZ CINEMA Studio',
        cast: ['Koleksi Pribadi'],
        synopsis:
          synopsis.trim() ||
          `Serial unggahan "${title.trim()}" dengan ${validEpisodes.length} episode terhubung di MZ Cinema.`,
        posterTheme: {
          palette: ['#0f172a', '#1e1b4b', '#09090b'],
          accent: '#e50914',
          motif: 'orbit',
        },
        kidsFriendly: maturity === 'SU',
      };

      await onAddSeries(
        newSeriesMeta,
        1,
        seasonLabel.trim() || 'Musim 1',
        validEpisodes.map((ep) => ({
          id: ep.id,
          title: ep.title,
          synopsis: ep.synopsis,
          videoFile: ep.videoFile!,
          posterFile: ep.posterFile || undefined,
          bannerFile: ep.bannerFile || undefined,
        })),
        posterFile || undefined,
        bannerFile || undefined,
        draftPreRoll,
        trailerFile || undefined
      );

      setPosterFile(null);
      setBannerFile(null);
      setTrailerFile(null);
      setTrailerDurationSec(null);
      setTitle('');
      setDirector('');
      setProductionHouse('');
      setSynopsis('');
      setSeasonLabel('Musim 1');
      setDraftEpisodes([
        {
          id: `ep-${Date.now()}-1`,
          title: '',
          synopsis: '',
          videoFile: null,
          posterFile: null,
          bannerFile: null,
        },
      ]);
      setDraftPreRoll({
        mode: 'global',
        selectedSlotIds: [],
        customFiles: [],
      });
      setSeriesStatus('Serial & sambungan episode berhasil diterbitkan! Anda dapat menambah episode lanjutan di bawah.');
    } catch {
      setSeriesStatus('Gagal menyimpan serial. Pastikan format video didukung browser.');
    } finally {
      setIsSavingSeries(false);
    }
  };

  const openSeriesEditor = (series: MediaItem) => {
    if (editingSeriesId === series.id) {
      setEditingSeriesId(null);
      return;
    }
    setEditingSeriesId(series.id);
    setEditTitle(series.title);
    setEditTagline(series.tagline);
    setEditDirector(series.director);
    setEditProductionHouse(series.productionHouse || '');
    setEditCastText(series.cast.join(', '));
    setEditGenre(series.genres[0] || 'Drama');
    setEditYear(series.year);
    setEditMaturity(series.maturity);
    setEditQuality(series.quality);
    setEditSynopsis(series.synopsis);
    setEditTrending(Boolean(series.trending));
    setEditKidsFriendly(Boolean(series.kidsFriendly));
    setEditFeaturedHero(featuredHeroId === series.id);
    setEditPosterFile(null);
    setRemoveExistingPoster(false);
    setEditBannerFile(null);
    setRemoveExistingBanner(false);
    setEditTrailerFile(null);
    setEditTrailerDuration(
      series.trailerDurationSeconds ? String(series.trailerDurationSeconds) : ''
    );
    setRemoveExistingTrailer(false);
    setInfoSuccessId(null);
    setSelectedSeasonNum(series.seasons?.[0]?.number ?? 1);
    setNewSeasonMode(false);
    setNewEpTitle('');
    setNewEpSynopsis('');
    setNewEpFile(null);
    setNewEpPosterFile(null);
    setNewEpBannerFile(null);
    setEpEdits({});
    setEpSavedId(null);
  };

  const handleSaveSeriesInfo = async (e: React.FormEvent, seriesId: string) => {
    e.preventDefault();
    setIsUpdatingInfo(true);
    try {
      const parsedTrailerSec = Number(editTrailerDuration);
      await onUpdateSeries(seriesId, {
        title: editTitle,
        tagline: editTagline,
        director: editDirector,
        productionHouse: editProductionHouse,
        castText: editCastText,
        genre: editGenre,
        year: Number(editYear) || 2026,
        maturity: editMaturity,
        quality: editQuality,
        synopsis: editSynopsis,
        trending: editTrending,
        kidsFriendly: editKidsFriendly,
        isFeaturedHero: editFeaturedHero,
        trailerFile: removeExistingTrailer ? null : editTrailerFile || undefined,
        trailerDurationSeconds: removeExistingTrailer
          ? null
          : Number.isFinite(parsedTrailerSec) && parsedTrailerSec > 0
          ? parsedTrailerSec
          : undefined,
        posterFile: removeExistingPoster ? null : editPosterFile || undefined,
        bannerFile: removeExistingBanner ? null : editBannerFile || undefined,
      });
      setEditTrailerFile(null);
      setRemoveExistingTrailer(false);
      setEditPosterFile(null);
      setRemoveExistingPoster(false);
      setEditBannerFile(null);
      setRemoveExistingBanner(false);
      setInfoSuccessId(seriesId);
    } finally {
      setIsUpdatingInfo(false);
    }
  };

  const handleAddContinuationEpisode = async (e: React.FormEvent, series: MediaItem) => {
    e.preventDefault();
    if (!newEpFile) return;

    const existingSeasons = series.seasons || [];
    const targetSeasonNum = newSeasonMode
      ? Math.max(1, ...existingSeasons.map((s) => s.number)) + 1
      : selectedSeasonNum;
    const targetSeasonLabel = `Musim ${targetSeasonNum}`;

    setIsAddingEp(true);
    try {
      await onAddEpisode(series.id, targetSeasonNum, targetSeasonLabel, {
        title: newEpTitle,
        synopsis: newEpSynopsis,
        videoFile: newEpFile,
        posterFile: newEpPosterFile || undefined,
        bannerFile: newEpBannerFile || undefined,
      });
      setSelectedSeasonNum(targetSeasonNum);
      setNewSeasonMode(false);
      setNewEpTitle('');
      setNewEpSynopsis('');
      setNewEpFile(null);
      setNewEpPosterFile(null);
      setNewEpBannerFile(null);
    } finally {
      setIsAddingEp(false);
    }
  };

  const getEpisodeDraft = (ep: Episode) => {
    return epEdits[ep.id] || { title: ep.title, synopsis: ep.synopsis };
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Create New Series + Connected Episodes */}
      <form onSubmit={handleSubmitNewSeries} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="flex min-h-[104px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 p-4 text-center transition hover:border-zinc-500 hover:bg-zinc-900">
            <Upload className="h-5 w-5 text-zinc-300" />
            <span className="mt-2 line-clamp-1 text-sm font-semibold text-white">
              {posterFile ? posterFile.name : 'Upload Poster Serial (Opsional)'}
            </span>
            <span className="mt-1 text-xs text-zinc-400">Rasio vertikal 3:4</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setPosterFile(e.target.files?.[0] || null)}
              className="sr-only"
            />
          </label>

          <label className="flex min-h-[104px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 p-4 text-center transition hover:border-zinc-500 hover:bg-zinc-900">
            <Upload className="h-5 w-5 text-zinc-300" />
            <span className="mt-2 line-clamp-1 text-sm font-semibold text-white">
              {bannerFile ? bannerFile.name : 'Upload Banner Serial (Opsional)'}
            </span>
            <span className="mt-1 text-xs text-zinc-400">Rasio lanskap 16:9</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setBannerFile(e.target.files?.[0] || null)}
              className="sr-only"
            />
          </label>

          <label className="flex min-h-[104px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 p-4 text-center transition hover:border-zinc-500 hover:bg-zinc-900">
            <Film className="h-5 w-5 text-[#e50914]" />
            <span className="mt-2 line-clamp-1 text-sm font-semibold text-white">
              {trailerFile ? trailerFile.name : 'Upload Trailer Serial (Opsional)'}
            </span>
            <span className="mt-1 text-xs text-zinc-400">
              {trailerDurationSec
                ? `Durasi: ${formatDurationLabel(trailerDurationSec)} (${trailerDurationSec}d)`
                : 'Video cuplikan serial'}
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
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="series-title" className="block text-xs font-medium text-zinc-300">
              Judul Serial
            </label>
            <input
              id="series-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Langit Senja Nusantara"
              className="mt-1.5 h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="series-director" className="block text-xs font-medium text-zinc-300">
              Kreator / Sutradara
            </label>
            <input
              id="series-director"
              type="text"
              value={director}
              onChange={(e) => setDirector(e.target.value)}
              placeholder="Nama sutradara"
              className="mt-1.5 h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="series-production-house"
              className="block text-xs font-medium text-zinc-300"
            >
              Rumah Produksi
            </label>
            <input
              id="series-production-house"
              type="text"
              value={productionHouse}
              onChange={(e) => setProductionHouse(e.target.value)}
              placeholder="Contoh: MZ CINEMA Studio"
              className="mt-1.5 h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <label htmlFor="series-genre" className="block text-xs font-medium text-zinc-300">
              Genre
            </label>
            <select
              id="series-genre"
              value={genre}
              onChange={(e) => setGenre(e.target.value as GenreKey)}
              className="mt-1.5 h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
            >
              {ALL_GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="series-year" className="block text-xs font-medium text-zinc-300">
              Tahun Rilis
            </label>
            <input
              id="series-year"
              type="number"
              min={1950}
              max={2035}
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="mt-1.5 h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white tabular-nums focus:border-zinc-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="series-maturity" className="block text-xs font-medium text-zinc-300">
              Rating Usia
            </label>
            <select
              id="series-maturity"
              value={maturity}
              onChange={(e) => setMaturity(e.target.value as 'SU' | '13+' | '16+' | '18+')}
              className="mt-1.5 h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
            >
              {MATURITIES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="series-season" className="block text-xs font-medium text-zinc-300">
              Nama Musim Awal
            </label>
            <input
              id="series-season"
              type="text"
              value={seasonLabel}
              onChange={(e) => setSeasonLabel(e.target.value)}
              placeholder="Musim 1"
              className="mt-1.5 h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="series-synopsis" className="block text-xs font-medium text-zinc-300">
            Sinopsis Serial
          </label>
          <textarea
            id="series-synopsis"
            rows={2}
            value={synopsis}
            onChange={(e) => setSynopsis(e.target.value)}
            placeholder="Ceritakan alur utama serial ini..."
            className="mt-1.5 w-full rounded-lg border border-zinc-800 bg-zinc-900 p-3 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
          />
        </div>

        {/* Connected Episodes Builder */}
        <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/40 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Layers className="h-4 w-4 text-[#e50914]" />
                <span>Isi Sambungan Episode ({draftEpisodes.length})</span>
              </h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Tambahkan episode berurutan. Saat satu episode selesai, episode berikutnya otomatis tersambung.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddDraftEpisode}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:border-zinc-500 hover:bg-zinc-800"
            >
              <Plus className="h-3.5 w-3.5 text-[#e50914]" />
              <span>Tambah Sambungan Episode</span>
            </button>
          </div>

          <div className="space-y-3">
            {draftEpisodes.map((ep, idx) => (
              <div
                key={ep.id}
                className="rounded-xl border border-zinc-800 bg-zinc-950/75 p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-semibold text-[#e50914]">
                    EPISODE {String(idx + 1).padStart(2, '0')}
                    {idx > 0 ? ` · Sambungan dari Ep ${idx}` : ' · Pembuka Serial'}
                  </span>
                  {draftEpisodes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveDraftEpisode(ep.id)}
                      aria-label={`Hapus episode ${idx + 1}`}
                      className="rounded p-1 text-zinc-500 hover:text-white"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-dashed border-zinc-700 bg-zinc-900/70 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-500">
                    <Upload className="h-4 w-4 shrink-0 text-[#e50914]" />
                    <span className="truncate">
                      {ep.videoFile ? ep.videoFile.name : `Pilih Video Episode ${idx + 1}`}
                    </span>
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => handleDraftEpisodeFile(ep.id, e.target.files?.[0] || null)}
                      className="sr-only"
                    />
                  </label>

                  <input
                    type="text"
                    value={ep.title}
                    onChange={(e) =>
                      setDraftEpisodes((prev) =>
                        prev.map((d) => (d.id === ep.id ? { ...d, title: e.target.value } : d))
                      )
                    }
                    placeholder={`Judul Episode ${idx + 1}`}
                    className="h-11 rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
                  />

                  <input
                    type="text"
                    value={ep.synopsis}
                    onChange={(e) =>
                      setDraftEpisodes((prev) =>
                        prev.map((d) => (d.id === ep.id ? { ...d, synopsis: e.target.value } : d))
                      )
                    }
                    placeholder="Sinopsis episode (opsional)"
                    className="h-11 rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
                  />
                </div>

                {/* Per-episode Poster & Banner Upload */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex items-center gap-2">
                    <label className="flex min-h-[40px] flex-1 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-zinc-700 bg-zinc-900/50 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-500">
                      <Upload className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      <span className="truncate">
                        {ep.posterFile
                          ? `Poster: ${ep.posterFile.name}`
                          : `Upload Poster Ep ${idx + 1} (3:4)`}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          setDraftEpisodes((prev) =>
                            prev.map((d) => (d.id === ep.id ? { ...d, posterFile: file } : d))
                          );
                        }}
                        className="sr-only"
                      />
                    </label>
                    {ep.posterFile && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraftEpisodes((prev) =>
                            prev.map((d) => (d.id === ep.id ? { ...d, posterFile: null } : d))
                          )
                        }
                        aria-label={`Hapus poster episode ${idx + 1}`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="flex min-h-[40px] flex-1 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-zinc-700 bg-zinc-900/50 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-500">
                      <Upload className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      <span className="truncate">
                        {ep.bannerFile
                          ? `Banner: ${ep.bannerFile.name}`
                          : `Upload Banner Ep ${idx + 1} (16:9)`}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          setDraftEpisodes((prev) =>
                            prev.map((d) => (d.id === ep.id ? { ...d, bannerFile: file } : d))
                          );
                        }}
                        className="sr-only"
                      />
                    </label>
                    {ep.bannerFile && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraftEpisodes((prev) =>
                            prev.map((d) => (d.id === ep.id ? { ...d, bannerFile: null } : d))
                          )
                        }
                        aria-label={`Hapus banner episode ${idx + 1}`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <DraftPreRollSelector
          label="Opsi Video Pembuka Serial Ini"
          value={draftPreRoll}
          globalSlots={preRollConfig.slots}
          onChange={setDraftPreRoll}
        />

        {seriesStatus && (
          <p className="text-sm font-medium text-zinc-200">{seriesStatus}</p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSavingSeries}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#e50914] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#f6121d] disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            <span>{isSavingSeries ? 'Menyimpan Serial...' : 'Simpan & Terbitkan Serial'}</span>
          </button>
        </div>
      </form>

      {/* Section 2: Manage Existing Uploaded Series & Continuation Episodes */}
      <div className="border-t border-zinc-800/80 pt-6">
        <div>
          <h3 className="font-display text-2xl font-bold text-white">
            Pengaturan Serial & Sambungan Episode ({uploadedSeries.length})
          </h3>
          <p className="mt-0.5 text-xs text-zinc-400">
            Kelola detail serial, atur urutan episode, atau tambahkan episode sambungan lanjutan kapan saja.
          </p>
        </div>

        {uploadedSeries.length === 0 ? (
          <div className="mt-4 rounded-xl border border-zinc-800/80 bg-zinc-900/30 p-6 text-center">
            <p className="text-sm font-medium text-zinc-300">
              Belum ada serial yang diunggah.
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Buat serial baru lewat formulir di atas beserta daftar episode pertamanya.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {uploadedSeries.map((series) => {
              const isEditing = editingSeriesId === series.id;
              const isHero = featuredHeroId === series.id;
              const seasons = series.seasons || [];
              const activeSeason =
                seasons.find((s) => s.number === selectedSeasonNum) || seasons[0];
              const nextEpNum = newSeasonMode
                ? 1
                : (activeSeason?.episodes.length || 0) + 1;

              return (
                <div
                  key={series.id}
                  className="rounded-xl border border-zinc-800/90 bg-zinc-900/40 overflow-hidden"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 p-3.5">
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-zinc-900">
                        <PosterArtwork
                          item={series}
                          className="h-full w-full"
                          showTitleOnArt={false}
                          customPosterKey={customPosterKeys[series.id]}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">
                          {series.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-zinc-400">
                          {series.year} · {series.genres[0]} · {series.maturity} · {series.durationLabel}
                          {isHero ? ' · Banner Hero Utama' : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openSeriesEditor(series)}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition ${
                          isEditing
                            ? 'border-white bg-white text-zinc-950'
                            : 'border-zinc-700 bg-zinc-900 text-zinc-100 hover:border-zinc-500'
                        }`}
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                        <span>{isEditing ? 'Tutup Atur' : 'Atur Serial & Episode'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onPlaySeries(series, seasons[0]?.episodes[0]?.id);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
                      >
                        <Play className="h-3.5 w-3.5 fill-zinc-950" />
                        <span>Putar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (editingSeriesId === series.id) setEditingSeriesId(null);
                          void onDeleteSeries(series.id);
                        }}
                        aria-label={`Hapus ${series.title}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 transition hover:border-zinc-600 hover:text-white"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <div className="border-t border-zinc-800/80 bg-zinc-950/75 p-4 space-y-6">
                      {/* Part 1: Series Info Editor */}
                      <form
                        onSubmit={(e) => void handleSaveSeriesInfo(e, series.id)}
                        className="space-y-4"
                      >
                        <h4 className="text-xs font-semibold tracking-wide text-zinc-300">
                          PENGATURAN INFORMASI & ARTWORK SERIAL
                        </h4>

                        <div className="grid gap-3.5 sm:grid-cols-2">
                          <div>
                            <label className="block text-xs font-medium text-zinc-300">
                              Judul Serial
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
                              Kreator / Sutradara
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
                              Pemeran (pisahkan koma)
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
                              {ALL_GENRES.map((g) => (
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
                                setEditMaturity(e.target.value as 'SU' | '13+' | '16+' | '18+')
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
                              Kualitas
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

                        <div className="flex flex-wrap items-center gap-2.5">
                          <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:border-zinc-500">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{editPosterFile ? `Poster: ${editPosterFile.name}` : 'Upload Poster'}</span>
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

                          {(series.posterAssetKey || editPosterFile) && !removeExistingPoster && (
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
                            <span>{editBannerFile ? `Banner: ${editBannerFile.name}` : 'Upload Banner'}</span>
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

                          {(series.backdropAssetKey || editBannerFile) && !removeExistingBanner && (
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

                          <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:border-zinc-500">
                            <Film className="h-3.5 w-3.5 text-[#e50914]" />
                            <span>
                              {editTrailerFile
                                ? `Trailer: ${editTrailerFile.name}`
                                : series.trailerAssetKey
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

                          {(series.trailerAssetKey || editTrailerFile) && !removeExistingTrailer && (
                            <>
                              <div className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1 text-xs text-zinc-300">
                                <span>Durasi:</span>
                                <input
                                  type="number"
                                  min={1}
                                  max={1800}
                                  aria-label="Durasi trailer serial dalam detik"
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
                        </div>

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

                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs text-emerald-400 flex items-center gap-1.5">
                            {infoSuccessId === series.id && (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>Info serial tersimpan</span>
                              </>
                            )}
                          </span>
                          <button
                            type="submit"
                            disabled={isUpdatingInfo}
                            className="min-h-[38px] rounded-lg bg-white px-4 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-50"
                          >
                            {isUpdatingInfo ? 'Menyimpan...' : 'Simpan Info Serial'}
                          </button>
                        </div>
                      </form>

                      <MediaPreRollPicker
                        mediaId={series.id}
                        mediaTitle={series.title}
                        preRollConfig={preRollConfig}
                        onSetMediaPreRollMode={onSetMediaPreRollMode}
                        onToggleMediaGlobalSlot={onToggleMediaGlobalSlot}
                        onAddMediaCustomPreRoll={onAddMediaCustomPreRoll}
                        onUpdateMediaCustomPreRoll={onUpdateMediaCustomPreRoll}
                        onUpdateMediaCustomPreRollTitle={onUpdateMediaCustomPreRollTitle}
                        onToggleMediaCustomPreRollEnabled={onToggleMediaCustomPreRollEnabled}
                        onDeleteMediaCustomPreRoll={onDeleteMediaCustomPreRoll}
                      />

                      {/* Part 2: Connected Episodes List & Continuation Uploader */}
                      <div className="border-t border-zinc-800/80 pt-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h4 className="text-xs font-semibold tracking-wide text-white">
                              SAMBUNGAN EPISODE SERIAL
                            </h4>
                            <p className="mt-0.5 text-xs text-zinc-400">
                              Atur urutan, ubah judul/video episode, atau tambah episode sambungan baru.
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {seasons.map((s) => (
                              <button
                                key={s.number}
                                type="button"
                                onClick={() => {
                                  setSelectedSeasonNum(s.number);
                                  setNewSeasonMode(false);
                                }}
                                className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition ${
                                  !newSeasonMode && activeSeason?.number === s.number
                                    ? 'bg-[#e50914] text-white'
                                    : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                                }`}
                              >
                                {s.label} ({s.episodes.length})
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => setNewSeasonMode(true)}
                              className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                                newSeasonMode
                                  ? 'border-white bg-white text-zinc-950'
                                  : 'border-zinc-700 text-zinc-300 hover:border-zinc-500'
                              }`}
                            >
                              + Musim Baru
                            </button>
                          </div>
                        </div>

                        {/* Existing Episodes Sequence */}
                        {!newSeasonMode && activeSeason && (
                          <div className="space-y-2.5">
                            {activeSeason.episodes.length === 0 ? (
                              <p className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4 text-center text-xs text-zinc-400">
                                Belum ada episode di {activeSeason.label}. Tambahkan di bawah.
                              </p>
                            ) : (
                              activeSeason.episodes.map((ep, idx) => {
                                const draft = getEpisodeDraft(ep);
                                return (
                                  <div
                                    key={ep.id}
                                    className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3 space-y-2.5"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex items-center gap-2.5">
                                        {(ep.backdropAssetKey || ep.posterAssetKey) && (
                                          <div className="h-9 w-16 overflow-hidden rounded bg-zinc-950 shrink-0">
                                            <PosterArtwork
                                              item={{
                                                ...series,
                                                backdropAssetKey: ep.backdropAssetKey,
                                                posterAssetKey: ep.posterAssetKey,
                                              }}
                                              variant="landscape"
                                              className="h-full w-full"
                                              showTitleOnArt={false}
                                            />
                                          </div>
                                        )}
                                        <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-[11px] font-bold text-[#e50914]">
                                          EP {String(ep.number).padStart(2, '0')}
                                        </span>
                                        <span className="font-mono text-xs text-zinc-400">
                                          {formatDurationLabel(ep.durationSeconds)}
                                        </span>
                                        {epSavedId === ep.id && (
                                          <span className="text-[11px] text-emerald-400 flex items-center gap-1">
                                            <Check className="h-3 w-3" /> Tersimpan
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          disabled={idx === 0}
                                          onClick={() =>
                                            onMoveEpisode(series.id, activeSeason.number, ep.id, 'up')
                                          }
                                          aria-label="Geser episode ke atas"
                                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 text-zinc-300 hover:border-zinc-600 disabled:opacity-30"
                                        >
                                          <ArrowUp className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={idx === activeSeason.episodes.length - 1}
                                          onClick={() =>
                                            onMoveEpisode(
                                              series.id,
                                              activeSeason.number,
                                              ep.id,
                                              'down'
                                            )
                                          }
                                          aria-label="Geser episode ke bawah"
                                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 text-zinc-300 hover:border-zinc-600 disabled:opacity-30"
                                        >
                                          <ArrowDown className="h-3.5 w-3.5" />
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            onClose();
                                            onPlaySeries(series, ep.id);
                                          }}
                                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-white px-2.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
                                        >
                                          <Play className="h-3 w-3 fill-zinc-950" />
                                          <span>Putar</span>
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() =>
                                            void onDeleteEpisode(
                                              series.id,
                                              activeSeason.number,
                                              ep.id
                                            )
                                          }
                                          aria-label={`Hapus episode ${ep.number}`}
                                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-white"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </div>

                                    <div className="grid gap-2.5 sm:grid-cols-2">
                                      <input
                                        type="text"
                                        value={draft.title}
                                        onChange={(e) =>
                                          setEpEdits((prev) => ({
                                            ...prev,
                                            [ep.id]: { ...draft, title: e.target.value },
                                          }))
                                        }
                                        placeholder="Judul episode"
                                        className="h-9 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs text-white focus:border-zinc-500 focus:outline-none"
                                      />
                                      <input
                                        type="text"
                                        value={draft.synopsis}
                                        onChange={(e) =>
                                          setEpEdits((prev) => ({
                                            ...prev,
                                            [ep.id]: { ...draft, synopsis: e.target.value },
                                          }))
                                        }
                                        placeholder="Sinopsis episode"
                                        className="h-9 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs text-white focus:border-zinc-500 focus:outline-none"
                                      />
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 text-xs text-zinc-200 hover:border-zinc-500">
                                          <Upload className="h-3 w-3 text-[#e50914]" />
                                          <span>Ganti Video Ep {ep.number}</span>
                                          <input
                                            type="file"
                                            accept="video/*"
                                            onChange={(e) => {
                                              const f = e.target.files?.[0];
                                              if (!f) return;
                                              void onUpdateEpisode(
                                                series.id,
                                                activeSeason.number,
                                                ep.id,
                                                { videoFile: f }
                                              ).then(() => setEpSavedId(ep.id));
                                            }}
                                            className="sr-only"
                                          />
                                        </label>

                                        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 text-xs text-zinc-200 hover:border-zinc-500">
                                          <Upload className="h-3 w-3" />
                                          <span>{ep.posterAssetKey ? 'Ganti Poster' : 'Upload Poster'}</span>
                                          <input
                                            type="file"
                                            accept="image/*"
                                            onChange={(e) => {
                                              const f = e.target.files?.[0];
                                              if (!f) return;
                                              void onUpdateEpisode(
                                                series.id,
                                                activeSeason.number,
                                                ep.id,
                                                { posterFile: f }
                                              ).then(() => setEpSavedId(ep.id));
                                            }}
                                            className="sr-only"
                                          />
                                        </label>

                                        {ep.posterAssetKey && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void onUpdateEpisode(
                                                series.id,
                                                activeSeason.number,
                                                ep.id,
                                                { posterFile: null }
                                              ).then(() => setEpSavedId(ep.id))
                                            }
                                            className="h-8 rounded-lg border border-zinc-800 px-2 text-xs text-zinc-400 hover:border-zinc-600 hover:text-white"
                                          >
                                            Hapus Poster
                                          </button>
                                        )}

                                        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 text-xs text-zinc-200 hover:border-zinc-500">
                                          <Upload className="h-3 w-3" />
                                          <span>{ep.backdropAssetKey ? 'Ganti Banner' : 'Upload Banner'}</span>
                                          <input
                                            type="file"
                                            accept="image/*"
                                            onChange={(e) => {
                                              const f = e.target.files?.[0];
                                              if (!f) return;
                                              void onUpdateEpisode(
                                                series.id,
                                                activeSeason.number,
                                                ep.id,
                                                { bannerFile: f }
                                              ).then(() => setEpSavedId(ep.id));
                                            }}
                                            className="sr-only"
                                          />
                                        </label>

                                        {ep.backdropAssetKey && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void onUpdateEpisode(
                                                series.id,
                                                activeSeason.number,
                                                ep.id,
                                                { bannerFile: null }
                                              ).then(() => setEpSavedId(ep.id))
                                            }
                                            className="h-8 rounded-lg border border-zinc-800 px-2 text-xs text-zinc-400 hover:border-zinc-600 hover:text-white"
                                          >
                                            Hapus Banner
                                          </button>
                                        )}
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          void onUpdateEpisode(
                                            series.id,
                                            activeSeason.number,
                                            ep.id,
                                            {
                                              title: draft.title,
                                              synopsis: draft.synopsis,
                                            }
                                          ).then(() => setEpSavedId(ep.id))
                                        }
                                        className="h-8 rounded-lg border border-zinc-700 px-3 text-xs font-semibold text-white hover:border-zinc-500"
                                      >
                                        Simpan Episode
                                      </button>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}

                        {/* Add Continuation Episode Form */}
                        <form
                          onSubmit={(e) => void handleAddContinuationEpisode(e, series)}
                          className="rounded-xl border border-dashed border-zinc-700 bg-zinc-900/35 p-3.5 space-y-3"
                        >
                          <p className="text-xs font-semibold text-white">
                            {newSeasonMode
                              ? `Tambah Musim Baru · Episode 1`
                              : `Tambah Sambungan Episode ${nextEpNum} (${activeSeason?.label || 'Musim 1'})`}
                          </p>

                          <div className="grid gap-3 sm:grid-cols-3">
                            <label className="flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-100 hover:border-zinc-500">
                              <Upload className="h-4 w-4 shrink-0 text-[#e50914]" />
                              <span className="truncate">
                                {newEpFile ? newEpFile.name : `Pilih Video Ep ${nextEpNum}`}
                              </span>
                              <input
                                type="file"
                                accept="video/*"
                                onChange={(e) => {
                                  const f = e.target.files?.[0] || null;
                                  setNewEpFile(f);
                                  if (f && !newEpTitle.trim()) {
                                    setNewEpTitle(
                                      f.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ')
                                    );
                                  }
                                }}
                                className="sr-only"
                              />
                            </label>

                            <input
                              type="text"
                              value={newEpTitle}
                              onChange={(e) => setNewEpTitle(e.target.value)}
                              placeholder={`Judul Episode ${nextEpNum}`}
                              className="h-[42px] rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-xs text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
                            />

                            <input
                              type="text"
                              value={newEpSynopsis}
                              onChange={(e) => setNewEpSynopsis(e.target.value)}
                              placeholder="Sinopsis episode (opsional)"
                              className="h-[42px] rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-xs text-white placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
                            />
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="flex items-center gap-2">
                              <label className="flex min-h-[38px] flex-1 cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:border-zinc-500">
                                <Upload className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                                <span className="truncate">
                                  {newEpPosterFile
                                    ? `Poster: ${newEpPosterFile.name}`
                                    : `Upload Poster Ep ${nextEpNum} (Opsional)`}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => setNewEpPosterFile(e.target.files?.[0] || null)}
                                  className="sr-only"
                                />
                              </label>
                              {newEpPosterFile && (
                                <button
                                  type="button"
                                  onClick={() => setNewEpPosterFile(null)}
                                  aria-label="Hapus poster episode baru"
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 hover:text-white"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <label className="flex min-h-[38px] flex-1 cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:border-zinc-500">
                                <Upload className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                                <span className="truncate">
                                  {newEpBannerFile
                                    ? `Banner: ${newEpBannerFile.name}`
                                    : `Upload Banner Ep ${nextEpNum} (Opsional)`}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => setNewEpBannerFile(e.target.files?.[0] || null)}
                                  className="sr-only"
                                />
                              </label>
                              {newEpBannerFile && (
                                <button
                                  type="button"
                                  onClick={() => setNewEpBannerFile(null)}
                                  aria-label="Hapus banner episode baru"
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 hover:text-white"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex justify-end">
                            <button
                              type="submit"
                              disabled={!newEpFile || isAddingEp}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#e50914] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#f6121d] disabled:opacity-45"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>
                                {isAddingEp
                                  ? 'Menambahkan...'
                                  : `Tambahkan Sambungan Episode ${nextEpNum}`}
                              </span>
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
