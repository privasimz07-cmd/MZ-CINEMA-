import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Info, Layers, Play, Plus, Search, SlidersHorizontal, Upload, Video, X } from 'lucide-react';
import { CATALOG } from './data/catalog';
import { useStreamingStore } from './hooks/useStreamingStore';
import { ALL_GENRES, GenreKey, MediaItem } from './types/streaming';
import { getMediaBlobUrl } from './utils/mediaStorage';
import { CinemaPlayer } from './components/CinemaPlayer';
import { HeroSpotlight } from './components/HeroSpotlight';
import { MediaDetailModal } from './components/MediaDetailModal';
import { MediaRow } from './components/MediaRow';
import { Navbar, NavSection } from './components/Navbar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PosterArtwork } from './components/PosterArtwork';
import { ProfileModal } from './components/ProfileModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StudioUploadModal } from './components/StudioUploadModal';

const GENRE_FILTERS: ('Semua' | GenreKey)[] = ['Semua', ...ALL_GENRES];

export default function App() {
  const {
    profiles,
    activeProfile,
    setActiveProfile,
    updateProfile,
    siteSettings,
    updateSiteSettings,
    setBrandLogo,
    setHeroImage,
    setCustomPosterForMedia,
    setCustomTrailerForMedia,
    resetAllSiteSettings,
    myList,
    likedList,
    progressMap,
    uploadedFilms,
    preRollConfig,
    toggleMyList,
    toggleLike,
    saveProgress,
    removeFromProgress,
    addUploadedFilm,
    updateUploadedFilm,
    deleteUploadedFilm,
    addUploadedSeries,
    addEpisodeToSeries,
    updateSeriesEpisode,
    deleteSeriesEpisode,
    moveSeriesEpisode,
    updatePreRollVideo,
    addPreRollSlot,
    updatePreRollSlotTitle,
    resetPreRollSlot,
    deletePreRollSlot,
    movePreRollSlot,
    togglePreRollEnabled,
    setPreRollAllowSkip,
    setPreRollPlaybackMode,
    setMediaPreRollMode,
    toggleMediaPreRollGlobalSlot,
    addMediaCustomPreRoll,
    updateMediaCustomPreRoll,
    updateMediaCustomPreRollTitle,
    toggleMediaCustomPreRollEnabled,
    deleteMediaCustomPreRoll,
  } = useStreamingStore();

  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [selectedGenre, setSelectedGenre] = useState<'Semua' | GenreKey>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);

  const [detailItem, setDetailItem] = useState<MediaItem | null>(null);
  const [playerState, setPlayerState] = useState<{
    item: MediaItem;
    episodeId?: string;
    initialTime?: number;
    mode?: 'main' | 'trailer';
  } | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [studioModalTab, setStudioModalTab] = useState<'upload' | 'series' | 'preroll' | null>(null);
  const [footerLogoUrl, setFooterLogoUrl] = useState<string | null>(null);
  const [isGenreMenuOpen, setIsGenreMenuOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const genreMenuRef = useRef<HTMLDivElement>(null);
  const genreHoverTimerRef = useRef<number | null>(null);

  const openGenreMenu = () => {
    if (genreHoverTimerRef.current !== null) {
      window.clearTimeout(genreHoverTimerRef.current);
      genreHoverTimerRef.current = null;
    }
    setIsGenreMenuOpen(true);
  };

  const scheduleCloseGenreMenu = () => {
    if (genreHoverTimerRef.current !== null) {
      window.clearTimeout(genreHoverTimerRef.current);
    }
    genreHoverTimerRef.current = window.setTimeout(() => {
      setIsGenreMenuOpen(false);
      genreHoverTimerRef.current = null;
    }, 160);
  };

  useEffect(() => {
    return () => {
      if (genreHoverTimerRef.current !== null) {
        window.clearTimeout(genreHoverTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isGenreMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (genreMenuRef.current && !genreMenuRef.current.contains(e.target as Node)) {
        setIsGenreMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsGenreMenuOpen(false);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isGenreMenuOpen]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (activeSection === 'search') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const t = window.setTimeout(() => searchInputRef.current?.focus(), 120);
      return () => window.clearTimeout(t);
    }
  }, [activeSection]);

  useEffect(() => {
    let active = true;
    let created: string | null = null;
    if (siteSettings.logoAssetKey) {
      void getMediaBlobUrl(siteSettings.logoAssetKey).then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        created = url;
        setFooterLogoUrl(url);
      });
    } else {
      setFooterLogoUrl(null);
    }
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [siteSettings.logoAssetKey]);

  const combinedCatalog = useMemo(() => {
    const customTrailers = siteSettings.customTrailers || {};
    return [...uploadedFilms, ...CATALOG].map((item) => {
      const customTrailer = customTrailers[item.id];
      if (!customTrailer) return item;
      return {
        ...item,
        trailerAssetKey: customTrailer.assetKey,
        trailerDurationSeconds: customTrailer.durationSeconds,
      };
    });
  }, [uploadedFilms, siteSettings.customTrailers]);

  const visibleCatalog = useMemo(() => {
    if (activeProfile.isKids) {
      return combinedCatalog.filter((item) => item.kidsFriendly || item.maturity === 'SU');
    }
    return combinedCatalog;
  }, [combinedCatalog, activeProfile.isKids]);

  const visibleUploadedFilms = useMemo(
    () => visibleCatalog.filter((i) => i.isUploaded),
    [visibleCatalog]
  );

  const heroItem = useMemo(() => {
    if (siteSettings.featuredHeroId && activeSection === 'home') {
      const customFeatured = visibleCatalog.find((i) => i.id === siteSettings.featuredHeroId);
      if (customFeatured) return customFeatured;
    }
    if (activeSection === 'movies') {
      return visibleCatalog.find((i) => i.kind === 'movie') || visibleCatalog[0];
    }
    if (activeSection === 'series') {
      return visibleCatalog.find((i) => i.kind === 'series') || visibleCatalog[0];
    }
    return visibleCatalog.find((i) => i.featured) || visibleCatalog[0];
  }, [visibleCatalog, activeSection, siteSettings.featuredHeroId]);

  const continueItems = useMemo(() => {
    return Object.values(progressMap)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((entry) => visibleCatalog.find((item) => item.id === entry.mediaId))
      .filter((item): item is MediaItem => Boolean(item));
  }, [progressMap, visibleCatalog]);

  const top10Items = useMemo(() => {
    return [...visibleCatalog]
      .filter((i) => !i.isUploaded)
      .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
      .slice(0, 10);
  }, [visibleCatalog]);

  const trendingItems = useMemo(
    () => visibleCatalog.filter((i) => i.trending),
    [visibleCatalog]
  );

  const seriesItems = useMemo(
    () => visibleCatalog.filter((i) => i.kind === 'series'),
    [visibleCatalog]
  );

  const movieItems = useMemo(
    () => visibleCatalog.filter((i) => i.kind === 'movie'),
    [visibleCatalog]
  );

  const docItems = useMemo(
    () => visibleCatalog.filter((i) => i.genres.includes('Dokumenter')),
    [visibleCatalog]
  );

  const myListItems = useMemo(
    () =>
      myList
        .map((id) => visibleCatalog.find((item) => item.id === id))
        .filter((item): item is MediaItem => Boolean(item)),
    [myList, visibleCatalog]
  );

  const filteredGridItems = useMemo(() => {
    let base = visibleCatalog;
    if (activeSection === 'series') base = seriesItems;
    else if (activeSection === 'movies') base = movieItems;
    else if (activeSection === 'mylist') base = myListItems;

    if (selectedGenre !== 'Semua') {
      base = base.filter((i) => i.genres.includes(selectedGenre));
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      base = base.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.synopsis.toLowerCase().includes(q) ||
          i.director.toLowerCase().includes(q) ||
          (i.productionHouse && i.productionHouse.toLowerCase().includes(q)) ||
          i.cast.some((c) => c.toLowerCase().includes(q)) ||
          i.genres.some((g) => g.toLowerCase().includes(q))
      );
    }
    return base;
  }, [visibleCatalog, activeSection, seriesItems, movieItems, myListItems, selectedGenre, searchQuery]);

  const handlePlay = (item: MediaItem, episodeId?: string) => {
    const existing = progressMap[item.id];
    const resolvedEpisodeId =
      episodeId ||
      existing?.episodeId ||
      (item.kind === 'series' ? item.seasons?.[0]?.episodes[0]?.id : undefined);

    const startTime =
      existing && (!episodeId || existing.episodeId === resolvedEpisodeId)
        ? existing.currentTime
        : 0;

    setDetailItem(null);
    setPlayerState({
      item,
      episodeId: resolvedEpisodeId,
      initialTime: startTime,
      mode: 'main',
    });
  };

  const handlePlayTrailer = (item: MediaItem) => {
    setPlayerState({
      item,
      episodeId: undefined,
      initialTime: 0,
      mode: 'trailer',
    });
  };

  const handleSelectSection = (section: NavSection) => {
    setActiveSection(section);
    if (section !== 'search') {
      setSearchQuery('');
    }
    if (section === 'home') {
      setSelectedGenre('Semua');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const showCatalogGrid =
    activeSection === 'search' ||
    activeSection === 'mylist' ||
    selectedGenre !== 'Semua' ||
    searchQuery.trim().length > 0;

  const customPreRollCount = preRollConfig.slots.filter((s) => s.hasCustomVideo).length;
  const brandName = siteSettings.appName.trim() || 'MZ CINEMA';
  const accent = siteSettings.accentColor || '#e50914';

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 pb-20 md:pb-8">
      <Navbar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        activeProfile={activeProfile}
        siteSettings={siteSettings}
        onOpenProfiles={() => setShowProfileModal(true)}
        scrolled={scrolled}
      />

      <main>
        {activeSection !== 'search' && activeSection !== 'mylist' && heroItem && (
          <HeroSpotlight
            item={heroItem}
            siteSettings={siteSettings}
            inMyList={myList.includes(heroItem.id)}
            hasProgress={Boolean(progressMap[heroItem.id])}
            onPlay={(item) => handlePlay(item)}
            onMoreInfo={(item) => setDetailItem(item)}
            onToggleMyList={toggleMyList}
          />
        )}

        {/* Workspace Toolbar */}
        <section
          className={`relative z-20 mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 ${
            activeSection === 'search' || activeSection === 'mylist' ? 'pt-20 md:pt-24' : 'pt-4'
          }`}
          aria-label="Filter, pencarian, dan unggah studio"
        >
          <div className="flex flex-col gap-3 border-b border-zinc-800/80 pb-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Interactive Hover-Reveal Genre Selector */}
              <div
                ref={genreMenuRef}
                onMouseEnter={openGenreMenu}
                onMouseLeave={scheduleCloseGenreMenu}
                className="relative inline-flex items-center gap-2 self-start"
              >
                <button
                  type="button"
                  onClick={() => setIsGenreMenuOpen((prev) => !prev)}
                  aria-expanded={isGenreMenuOpen}
                  aria-haspopup="true"
                  className={`group inline-flex min-h-[42px] items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-medium transition-all duration-300 ${
                    isGenreMenuOpen || selectedGenre !== 'Semua'
                      ? 'border-zinc-500/80 bg-zinc-900 text-white shadow-[0_8px_28px_rgba(0,0,0,0.45)]'
                      : 'border-zinc-800 bg-zinc-900/90 text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800/90 hover:text-white'
                  }`}
                >
                  <SlidersHorizontal
                    className={`h-4 w-4 transition-transform duration-300 ${
                      isGenreMenuOpen ? 'rotate-90 scale-110' : 'group-hover:scale-110'
                    }`}
                    style={{ color: accent }}
                  />
                  <span className="font-semibold tracking-tight text-zinc-100">Jenis Film</span>
                  <span className="h-3.5 w-px bg-zinc-700" aria-hidden="true" />
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-semibold transition-colors duration-200 ${
                      selectedGenre !== 'Semua'
                        ? 'bg-white text-zinc-950'
                        : 'bg-zinc-800 text-zinc-300 group-hover:bg-zinc-700 group-hover:text-white'
                    }`}
                  >
                    {selectedGenre}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-zinc-400 transition-transform duration-300 ${
                      isGenreMenuOpen ? 'rotate-180 text-white' : 'group-hover:translate-y-0.5 group-hover:text-zinc-200'
                    }`}
                  />
                </button>

                {selectedGenre !== 'Semua' && (
                  <button
                    type="button"
                    onClick={() => setSelectedGenre('Semua')}
                    aria-label="Hapus filter genre"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/90 text-zinc-400 transition-all duration-200 hover:scale-105 hover:border-zinc-600 hover:bg-zinc-800 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}

                {isGenreMenuOpen && (
                  <div className="absolute left-0 top-full z-30 pt-2 w-[min(92vw,680px)]">
                    <div className="genre-panel-open rounded-2xl border border-zinc-800/95 bg-zinc-950/95 p-4 shadow-[0_24px_60px_rgba(0,0,0,0.88)] backdrop-blur-xl">
                      <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-800/80 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: accent }}
                          />
                          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                            Pilih Jenis Film
                          </span>
                        </div>
                        <span className="text-[11px] text-zinc-500">
                          {GENRE_FILTERS.length} kategori
                        </span>
                      </div>

                      <div className="genre-chip-stagger flex flex-wrap gap-2">
                        {GENRE_FILTERS.map((genre) => {
                          const active = selectedGenre === genre;
                          return (
                            <button
                              key={genre}
                              type="button"
                              onClick={() => {
                                setSelectedGenre(genre);
                                setIsGenreMenuOpen(false);
                              }}
                              className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-xs sm:text-sm font-medium whitespace-nowrap transition-all duration-200 active:scale-95 ${
                                active
                                  ? 'border-white bg-white text-zinc-950 font-semibold shadow-[0_6px_20px_rgba(255,255,255,0.2)]'
                                  : 'border-zinc-800/90 bg-zinc-900/90 text-zinc-300 hover:-translate-y-0.5 hover:scale-[1.04] hover:border-zinc-500 hover:bg-zinc-800 hover:text-white hover:shadow-[0_6px_18px_rgba(0,0,0,0.5)]'
                              }`}
                            >
                              {genre}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <div className="relative flex-1 min-w-[200px] sm:w-64 sm:flex-initial">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari film, sutradara..."
                    aria-label="Cari film atau serial"
                    className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900/90 pl-9 pr-9 text-sm text-white placeholder:text-zinc-500 focus:border-zinc-600 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Bersihkan pencarian"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-400 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setStudioModalTab('upload')}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                    activeSection === 'series'
                      ? 'border border-zinc-700 bg-zinc-900 text-zinc-100 hover:border-zinc-500 hover:bg-zinc-800'
                      : 'text-white hover:brightness-110'
                  }`}
                  style={activeSection === 'series' ? undefined : { backgroundColor: accent }}
                >
                  <Upload className="h-4 w-4" />
                  <span>Unggah Film</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStudioModalTab('series')}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                    activeSection === 'series'
                      ? 'text-white hover:brightness-110'
                      : 'border border-zinc-700 bg-zinc-900 text-zinc-100 hover:border-zinc-500 hover:bg-zinc-800'
                  }`}
                  style={activeSection === 'series' ? { backgroundColor: accent } : undefined}
                >
                  <Layers className="h-4 w-4" style={activeSection === 'series' ? undefined : { color: accent }} />
                  <span>Unggah Serial</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStudioModalTab('preroll')}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs sm:text-sm font-medium text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-800 whitespace-nowrap shrink-0"
                >
                  <Video className="h-4 w-4" style={{ color: accent }} />
                  <span>Video Pembuka ({customPreRollCount}/{preRollConfig.slots.length})</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Filtered Grid View */}
        {showCatalogGrid ? (
          <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10">
            <div className="mb-6 flex items-baseline justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl font-bold text-white">
                  {activeSection === 'mylist'
                    ? `Daftar Saya · ${activeProfile.name}`
                    : activeSection === 'search'
                    ? 'Jelajahi Katalog'
                    : selectedGenre !== 'Semua'
                    ? selectedGenre
                    : activeSection === 'series'
                    ? 'Serial'
                    : 'Film'}
                </h1>
                <p className="mt-1 text-sm text-zinc-400 tabular-nums">
                  {filteredGridItems.length} judul tersedia
                </p>
              </div>
              {(selectedGenre !== 'Semua' || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGenre('Semua');
                    setSearchQuery('');
                  }}
                  className="text-xs font-semibold text-zinc-300 underline-offset-4 hover:text-white hover:underline whitespace-nowrap shrink-0"
                >
                  Atur ulang filter
                </button>
              )}
            </div>

            {filteredGridItems.length === 0 ? (
              <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 px-6 py-16 text-center">
                <p className="font-display text-2xl font-bold text-white">
                  {activeSection === 'mylist'
                    ? 'Daftar Saya masih kosong'
                    : 'Tidak ada judul yang cocok'}
                </p>
                <p className="mt-2 text-sm text-zinc-400 max-w-md mx-auto">
                  {activeSection === 'mylist'
                    ? 'Tambahkan film atau serial favorit Anda agar mudah ditemukan dan ditonton kapan saja.'
                    : 'Coba kata kunci lain atau pilih kategori genre yang berbeda.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSection('home');
                    setSelectedGenre('Semua');
                    setSearchQuery('');
                  }}
                  className="mt-5 inline-flex min-h-[44px] items-center rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
                >
                  Jelajahi Beranda
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {filteredGridItems.map((item) => {
                  const inList = myList.includes(item.id);
                  return (
                    <article key={item.id} className="group">
                      <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-zinc-900">
                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          className="block h-full w-full text-left"
                        >
                          <PosterArtwork
                            item={item}
                            className="h-full w-full"
                            customPosterKey={siteSettings.customPosterKeys[item.id]}
                          />
                        </button>
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                        <div className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 p-2.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => handlePlay(item)}
                            aria-label={`Putar ${item.title}`}
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-zinc-950 transition hover:bg-zinc-200"
                          >
                            <Play className="h-4 w-4 fill-zinc-950 ml-0.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleMyList(item.id)}
                            aria-label={inList ? 'Hapus dari Daftar Saya' : 'Tambah ke Daftar Saya'}
                            className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-600 bg-zinc-900/90 text-white transition hover:border-white"
                          >
                            {inList ? (
                              <Check className="h-4 w-4" style={{ color: accent }} />
                            ) : (
                              <Plus className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailItem(item)}
                            aria-label={`Detail ${item.title}`}
                            className="ml-auto flex h-9 w-9 items-center justify-center rounded-full border border-zinc-600 bg-zinc-900/90 text-white transition hover:border-white"
                          >
                            <Info className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="mt-2 block w-full text-left"
                      >
                        <h3 className="truncate text-sm font-semibold text-zinc-100 group-hover:text-white">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-zinc-400">
                          {item.year} · {item.genres[0]}
                        </p>
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <div className="space-y-2 py-4">
            {(() => {
              const sectionUploaded =
                activeSection === 'series'
                  ? visibleUploadedFilms.filter((i) => i.kind === 'series')
                  : activeSection === 'movies'
                  ? visibleUploadedFilms.filter((i) => i.kind !== 'series')
                  : visibleUploadedFilms;
              if (sectionUploaded.length === 0) return null;
              return (
                <MediaRow
                  title={
                    activeSection === 'series'
                      ? 'Serial Unggahan Anda'
                      : activeSection === 'movies'
                      ? 'Film Unggahan Anda'
                      : 'Koleksi Unggahan Anda'
                  }
                  items={sectionUploaded}
                  myList={myList}
                  progressMap={progressMap}
                  onPlay={handlePlay}
                  onSelect={setDetailItem}
                  onToggleMyList={toggleMyList}
                  customPosterKeys={siteSettings.customPosterKeys}
                  accentColor={accent}
                />
              );
            })()}

            {continueItems.length > 0 && (
              <MediaRow
                title={`Lanjutkan Menonton untuk ${activeProfile.name}`}
                items={continueItems}
                mode="continue"
                myList={myList}
                progressMap={progressMap}
                onPlay={handlePlay}
                onSelect={setDetailItem}
                onToggleMyList={toggleMyList}
                onRemoveContinue={removeFromProgress}
                customPosterKeys={siteSettings.customPosterKeys}
                accentColor={accent}
              />
            )}

            {activeSection === 'home' && siteSettings.showTop10 && (
              <MediaRow
                title={`10 Besar Hari Ini di ${brandName}`}
                items={top10Items}
                mode="ranked"
                myList={myList}
                progressMap={progressMap}
                onPlay={handlePlay}
                onSelect={setDetailItem}
                onToggleMyList={toggleMyList}
                customPosterKeys={siteSettings.customPosterKeys}
                accentColor={accent}
              />
            )}

            <MediaRow
              title="Sedang Tren Minggu Ini"
              items={trendingItems}
              myList={myList}
              progressMap={progressMap}
              onPlay={handlePlay}
              onSelect={setDetailItem}
              onToggleMyList={toggleMyList}
              customPosterKeys={siteSettings.customPosterKeys}
              accentColor={accent}
            />

            {activeSection !== 'movies' && (
              <MediaRow
                title="Serial Original"
                items={seriesItems}
                myList={myList}
                progressMap={progressMap}
                onPlay={handlePlay}
                onSelect={setDetailItem}
                onToggleMyList={toggleMyList}
                customPosterKeys={siteSettings.customPosterKeys}
                accentColor={accent}
              />
            )}

            {activeSection !== 'series' && (
              <MediaRow
                title="Film Pilihan"
                items={movieItems}
                myList={myList}
                progressMap={progressMap}
                onPlay={handlePlay}
                onSelect={setDetailItem}
                onToggleMyList={toggleMyList}
                customPosterKeys={siteSettings.customPosterKeys}
                accentColor={accent}
              />
            )}

            <MediaRow
              title="Dokumenter & Ekspedisi"
              items={docItems}
              myList={myList}
              progressMap={progressMap}
              onPlay={handlePlay}
              onSelect={setDetailItem}
              onToggleMyList={toggleMyList}
              customPosterKeys={siteSettings.customPosterKeys}
              accentColor={accent}
            />

            {myListItems.length > 0 && (
              <MediaRow
                title="Dari Daftar Saya"
                items={myListItems}
                myList={myList}
                progressMap={progressMap}
                onPlay={handlePlay}
                onSelect={setDetailItem}
                onToggleMyList={toggleMyList}
                customPosterKeys={siteSettings.customPosterKeys}
                accentColor={accent}
              />
            )}
          </div>
        )}
      </main>

      <footer className="mt-12 border-t border-zinc-800/80 bg-[#09090b]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-10">
          <div>
            <div className="flex items-center gap-2.5">
              {footerLogoUrl && (
                <img
                  src={footerLogoUrl}
                  alt={brandName}
                  className="h-7 w-auto max-w-[120px] object-contain"
                />
              )}
              {(!footerLogoUrl || siteSettings.showBrandTextWithLogo) && (
                <span className="font-brand text-xl sm:text-2xl font-extrabold tracking-[0.14em] text-white">
                  {brandName}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs sm:text-sm text-zinc-400">
              {siteSettings.footerDescription}
            </p>
            <p className="mt-2 text-xs text-zinc-500">
              {siteSettings.copyrightText}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => handleSelectSection('series')}
              className="text-xs font-medium text-zinc-400 hover:text-white"
            >
              Serial
            </button>
            <button
              type="button"
              onClick={() => handleSelectSection('movies')}
              className="text-xs font-medium text-zinc-400 hover:text-white"
            >
              Film
            </button>
            <button
              type="button"
              onClick={() => setStudioModalTab('upload')}
              className="text-xs font-medium text-zinc-400 hover:text-white"
            >
              Unggah Film
            </button>
            <button
              type="button"
              onClick={() => setStudioModalTab('series')}
              className="text-xs font-medium text-zinc-400 hover:text-white"
            >
              Unggah Serial
            </button>
            <button
              type="button"
              onClick={() => setStudioModalTab('preroll')}
              className="text-xs font-medium text-zinc-400 hover:text-white"
            >
              Slot Video Pembuka
            </button>
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="text-xs font-medium text-zinc-400 hover:text-white"
            >
              Pengaturan
            </button>
            <PWAInstallButton compact appName={brandName} />
          </div>
        </div>
      </footer>

      {detailItem && (() => {
        const resolvedDetail =
          visibleCatalog.find((i) => i.id === detailItem.id) || detailItem;
        return (
          <MediaDetailModal
            item={resolvedDetail}
            allItems={visibleCatalog}
            inMyList={myList.includes(resolvedDetail.id)}
            isLiked={likedList.includes(resolvedDetail.id)}
            progress={progressMap[resolvedDetail.id]}
            onClose={() => setDetailItem(null)}
            onPlay={handlePlay}
            onPlayTrailer={handlePlayTrailer}
            onToggleMyList={toggleMyList}
            onToggleLike={toggleLike}
            onSelectItem={(item) => setDetailItem(item)}
            customPosterKeys={siteSettings.customPosterKeys}
          />
        );
      })()}

      {playerState && (
        <CinemaPlayer
          item={playerState.item}
          episodeId={playerState.episodeId}
          initialTime={playerState.initialTime}
          mode={playerState.mode}
          preRollConfig={preRollConfig}
          defaultQuality={siteSettings.defaultQuality}
          defaultSubtitle={siteSettings.defaultSubtitle}
          onClose={() => setPlayerState(null)}
          onSaveProgress={saveProgress}
          onSwitchToMain={() => handlePlay(playerState.item)}
          onChangeEpisode={(epId) =>
            setPlayerState((prev) =>
              prev ? { ...prev, episodeId: epId, initialTime: 0 } : null
            )
          }
        />
      )}

      {showProfileModal && (
        <ProfileModal
          profiles={profiles}
          activeProfile={activeProfile}
          siteSettings={siteSettings}
          catalogItems={combinedCatalog}
          onSelectProfile={setActiveProfile}
          onUpdateProfile={updateProfile}
          onUpdateSiteSettings={updateSiteSettings}
          onSetBrandLogo={setBrandLogo}
          onSetHeroImage={setHeroImage}
          onSetCustomPoster={setCustomPosterForMedia}
          onSetCustomTrailer={setCustomTrailerForMedia}
          onResetAllSettings={resetAllSiteSettings}
          onOpenStudio={() => setStudioModalTab('upload')}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {studioModalTab && (
        <StudioUploadModal
          initialTab={studioModalTab}
          uploadedFilms={uploadedFilms}
          allCatalogItems={combinedCatalog}
          featuredHeroId={siteSettings.featuredHeroId}
          customPosterKeys={siteSettings.customPosterKeys}
          preRollConfig={preRollConfig}
          onClose={() => setStudioModalTab(null)}
          onAddFilm={addUploadedFilm}
          onUpdateFilm={updateUploadedFilm}
          onDeleteFilm={deleteUploadedFilm}
          onAddSeries={addUploadedSeries}
          onAddEpisode={addEpisodeToSeries}
          onUpdateEpisode={updateSeriesEpisode}
          onDeleteEpisode={deleteSeriesEpisode}
          onMoveEpisode={moveSeriesEpisode}
          onPlayFilm={(item, epId) => handlePlay(item, epId)}
          onUpdatePreRoll={updatePreRollVideo}
          onAddPreRollSlot={addPreRollSlot}
          onUpdatePreRollTitle={updatePreRollSlotTitle}
          onResetPreRoll={resetPreRollSlot}
          onDeletePreRollSlot={deletePreRollSlot}
          onMovePreRollSlot={movePreRollSlot}
          onTogglePreRollEnabled={togglePreRollEnabled}
          onSetAllowSkip={setPreRollAllowSkip}
          onSetPreRollPlaybackMode={setPreRollPlaybackMode}
          onSetMediaPreRollMode={setMediaPreRollMode}
          onToggleMediaGlobalSlot={toggleMediaPreRollGlobalSlot}
          onAddMediaCustomPreRoll={addMediaCustomPreRoll}
          onUpdateMediaCustomPreRoll={updateMediaCustomPreRoll}
          onUpdateMediaCustomPreRollTitle={updateMediaCustomPreRollTitle}
          onToggleMediaCustomPreRollEnabled={toggleMediaCustomPreRollEnabled}
          onDeleteMediaCustomPreRoll={deleteMediaCustomPreRoll}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
