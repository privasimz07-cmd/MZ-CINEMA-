import React, { useEffect, useState } from 'react';
import { Check, Film, Play, Plus, ThumbsUp, X } from 'lucide-react';
import { Episode, MediaItem, WatchProgressEntry } from '../types/streaming';
import { getMediaBlobUrl } from '../utils/mediaStorage';
import { PosterArtwork } from './PosterArtwork';

function formatTrailerClock(seconds: number): string {
  const s = Math.max(1, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface MediaDetailModalProps {
  item: MediaItem;
  allItems: MediaItem[];
  inMyList: boolean;
  isLiked: boolean;
  progress?: WatchProgressEntry;
  onClose: () => void;
  onPlay: (item: MediaItem, episodeId?: string) => void;
  onPlayTrailer: (item: MediaItem) => void;
  onToggleMyList: (mediaId: string) => void;
  onToggleLike: (mediaId: string) => void;
  onSelectItem: (item: MediaItem) => void;
  customPosterKeys?: Record<string, string>;
}

export const MediaDetailModal: React.FC<MediaDetailModalProps> = ({
  item,
  allItems,
  inMyList,
  isLiked,
  progress,
  onClose,
  onPlay,
  onPlayTrailer,
  onToggleMyList,
  onToggleLike,
  onSelectItem,
  customPosterKeys = {},
}) => {
  const [selectedSeasonNum, setSelectedSeasonNum] = useState<number>(
    item.seasons?.[0]?.number ?? 1
  );
  const [probedTrailerDuration, setProbedTrailerDuration] = useState<number | null>(null);

  useEffect(() => {
    setSelectedSeasonNum(item.seasons?.[0]?.number ?? 1);
  }, [item.id, item.seasons]);

  useEffect(() => {
    if (typeof item.trailerDurationSeconds === 'number' && item.trailerDurationSeconds > 0) {
      setProbedTrailerDuration(item.trailerDurationSeconds);
      return;
    }
    if (!item.trailerAssetKey) {
      setProbedTrailerDuration(null);
      return;
    }

    let active = true;
    let createdUrl: string | null = null;
    void getMediaBlobUrl(item.trailerAssetKey).then((url) => {
      if (!active || !url) {
        if (url) URL.revokeObjectURL(url);
        return;
      }
      createdUrl = url;
      const vid = document.createElement('video');
      vid.preload = 'metadata';
      vid.onloadedmetadata = () => {
        if (active && Number.isFinite(vid.duration) && vid.duration > 0) {
          setProbedTrailerDuration(Math.max(1, Math.round(vid.duration)));
        }
        if (createdUrl) {
          URL.revokeObjectURL(createdUrl);
          createdUrl = null;
        }
      };
      vid.onerror = () => {
        if (createdUrl) {
          URL.revokeObjectURL(createdUrl);
          createdUrl = null;
        }
      };
      vid.src = url;
    });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [item.id, item.trailerAssetKey, item.trailerDurationSeconds]);

  const displayedTrailerDuration =
    item.trailerDurationSeconds && item.trailerDurationSeconds > 0
      ? item.trailerDurationSeconds
      : probedTrailerDuration;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const currentSeason =
    item.seasons?.find((s) => s.number === selectedSeasonNum) || item.seasons?.[0];

  const similarItems = allItems
    .filter(
      (other) =>
        other.id !== item.id &&
        other.genres.some((g) => item.genres.includes(g))
    )
    .slice(0, 6);

  const handlePlayPrimary = () => {
    if (progress?.episodeId) {
      onPlay(item, progress.episodeId);
    } else if (currentSeason?.episodes[0]) {
      onPlay(item, currentSeason.episodes[0].id);
    } else {
      onPlay(item);
    }
  };

  const handlePlayEpisode = (ep: Episode) => {
    onPlay(item, ep.id);
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={onClose}
    >
      <div className="flex min-h-full items-start justify-center p-0 sm:p-6 md:p-10">
        <div
          className="relative w-full max-w-4xl overflow-hidden bg-zinc-950 sm:rounded-2xl border border-zinc-800/80 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail"
            className="absolute right-4 top-4 z-30 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-950/80 text-white backdrop-blur-sm transition hover:bg-zinc-800"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Header Backdrop */}
          <div className="relative aspect-video max-h-[420px] w-full overflow-hidden bg-zinc-900">
            <PosterArtwork
              item={item}
              variant="landscape"
              className="h-full w-full"
              showTitleOnArt={false}
              customPosterKey={customPosterKeys[item.id]}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/45 to-black/25" />

            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-300">
                <span className="font-semibold text-[#e50914]">
                  {item.kind === 'series' ? 'Serial' : 'Film'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{item.year}</span>
                <span aria-hidden="true">·</span>
                <span>{item.maturity}</span>
                <span aria-hidden="true">·</span>
                <span>{item.durationLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{item.quality}</span>
              </div>

              <h2
                id="detail-modal-title"
                className="mt-1.5 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl"
              >
                {item.title}
              </h2>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handlePlayPrimary}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-white px-6 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-zinc-200 whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4 fill-zinc-950" />
                  <span>{progress ? 'Lanjutkan Menonton' : 'Putar Sekarang'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onPlayTrailer(item)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-zinc-600/90 bg-zinc-900/90 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:border-white hover:bg-zinc-800 whitespace-nowrap shrink-0"
                >
                  <Film className="h-4 w-4 text-[#e50914]" />
                  <span>Trailer</span>
                  {displayedTrailerDuration !== null && (
                    <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-200 tabular-nums">
                      {formatTrailerClock(displayedTrailerDuration)}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleMyList(item.id)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900/90 px-4 py-2.5 text-sm font-medium text-white transition hover:border-zinc-500 whitespace-nowrap shrink-0"
                >
                  {inMyList ? (
                    <>
                      <Check className="h-4 w-4 text-[#e50914]" />
                      <span>Di Daftar Saya</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      <span>Daftar Saya</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleLike(item.id)}
                  aria-label={isLiked ? 'Batalkan suka' : 'Sukai judul ini'}
                  className={`flex h-11 w-11 items-center justify-center rounded-lg border transition ${
                    isLiked
                      ? 'border-[#e50914] bg-[#e50914]/15 text-[#e50914]'
                      : 'border-zinc-700 bg-zinc-900/90 text-zinc-200 hover:border-zinc-500'
                  }`}
                >
                  <ThumbsUp className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Body Details */}
          <div className="p-5 sm:p-8 space-y-8">
            <div className="grid gap-6 md:grid-cols-3">
              <div className="md:col-span-2 space-y-3">
                <p className="text-sm font-medium text-zinc-200">{item.tagline}</p>
                <p className="text-sm leading-relaxed text-zinc-300">{item.synopsis}</p>
              </div>
              <div className="space-y-2.5 text-xs sm:text-sm text-zinc-400">
                <div>
                  <span className="text-zinc-500">Rumah Produksi: </span>
                  <span className="text-zinc-200">
                    {item.productionHouse || 'MZ CINEMA Studio'}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500">Sutradara: </span>
                  <span className="text-zinc-200">{item.director}</span>
                </div>
                <div>
                  <span className="text-zinc-500">Pemeran: </span>
                  <span className="text-zinc-200">{item.cast.join(', ')}</span>
                </div>
                <div>
                  <span className="text-zinc-500">Genre: </span>
                  <span className="text-zinc-200">{item.genres.join(' · ')}</span>
                </div>
              </div>
            </div>

            {/* Episodes for Series */}
            {item.kind === 'series' && item.seasons && item.seasons.length > 0 && (
              <div className="border-t border-zinc-800/80 pt-6">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <h3 className="font-display text-2xl font-bold text-white">Episode</h3>
                  {item.seasons.length > 1 && (
                    <select
                      aria-label="Pilih musim"
                      value={selectedSeasonNum}
                      onChange={(e) => setSelectedSeasonNum(Number(e.target.value))}
                      className="min-h-[40px] rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white focus:border-zinc-500 focus:outline-none"
                    >
                      {item.seasons.map((season) => (
                        <option key={season.number} value={season.number}>
                          {season.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="divide-y divide-zinc-800/70">
                  {currentSeason?.episodes.map((ep) => {
                    const isCurrentEp = progress?.episodeId === ep.id;
                    return (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() => handlePlayEpisode(ep)}
                        className="group flex w-full items-center gap-4 py-4 px-2 text-left rounded-lg transition hover:bg-zinc-900/70"
                      >
                        <span className="w-7 shrink-0 text-center font-mono text-lg font-medium text-zinc-500 tabular-nums group-hover:text-white">
                          {ep.number}
                        </span>
                        <div className="relative hidden sm:flex h-16 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-zinc-900">
                          <PosterArtwork
                            item={
                              ep.backdropAssetKey || ep.posterAssetKey
                                ? {
                                    ...item,
                                    backdropAssetKey: ep.backdropAssetKey || item.backdropAssetKey,
                                    posterAssetKey: ep.posterAssetKey || item.posterAssetKey,
                                  }
                                : item
                            }
                            variant="landscape"
                            className="h-full w-full opacity-85"
                            showTitleOnArt={false}
                            customPosterKey={
                              ep.backdropAssetKey || ep.posterAssetKey
                                ? undefined
                                : customPosterKeys[item.id]
                            }
                          />
                          <span className="absolute flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white transition group-hover:bg-white group-hover:text-black">
                            <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-3">
                            <h4 className="truncate text-sm font-semibold text-white">
                              {ep.title}
                              {isCurrentEp && (
                                <span className="ml-2 text-xs font-normal text-[#e50914]">
                                  · Terakhir ditonton
                                </span>
                              )}
                            </h4>
                            <span className="shrink-0 text-xs text-zinc-400 tabular-nums">
                              {ep.durationMinutes}m
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                            {ep.synopsis}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Similar Titles */}
            {similarItems.length > 0 && (
              <div className="border-t border-zinc-800/80 pt-6">
                <h3 className="font-display text-2xl font-bold text-white mb-4">
                  Judul Serupa
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {similarItems.map((sim) => (
                    <button
                      key={sim.id}
                      type="button"
                      onClick={() => onSelectItem(sim)}
                      className="group flex flex-col overflow-hidden rounded-xl bg-zinc-900/70 text-left transition hover:bg-zinc-900"
                    >
                      <div className="relative aspect-video w-full overflow-hidden">
                        <PosterArtwork
                          item={sim}
                          variant="landscape"
                          className="h-full w-full"
                          showTitleOnArt={false}
                          customPosterKey={customPosterKeys[sim.id]}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                      </div>
                      <div className="p-3">
                        <p className="truncate text-sm font-semibold text-zinc-100 group-hover:text-white">
                          {sim.title}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {sim.year} · {sim.maturity} · {sim.durationLabel}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
