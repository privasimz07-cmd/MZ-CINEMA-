import React, { useRef } from 'react';
import { Check, ChevronLeft, ChevronRight, Info, Play, Plus, X } from 'lucide-react';
import { MediaItem, WatchProgressEntry } from '../types/streaming';
import { PosterArtwork } from './PosterArtwork';

interface MediaRowProps {
  title: string;
  items: MediaItem[];
  mode?: 'poster' | 'continue' | 'ranked';
  myList: string[];
  progressMap: Record<string, WatchProgressEntry>;
  onPlay: (item: MediaItem, episodeId?: string) => void;
  onSelect: (item: MediaItem) => void;
  onToggleMyList: (mediaId: string) => void;
  onRemoveContinue?: (mediaId: string) => void;
  customPosterKeys?: Record<string, string>;
  accentColor?: string;
}

export const MediaRow: React.FC<MediaRowProps> = ({
  title,
  items,
  mode = 'poster',
  myList,
  progressMap,
  onPlay,
  onSelect,
  onToggleMyList,
  onRemoveContinue,
  customPosterKeys = {},
  accentColor = '#e50914',
}) => {
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (items.length === 0) return null;

  const scrollByAmount = (direction: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(el.clientWidth * 0.75, 320);
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  return (
    <section className="relative py-4 sm:py-5" aria-label={title}>
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-[26px]">
            {title}
          </h2>
        </div>
      </div>

      <div className="group/row relative mx-auto max-w-[1440px]">
        {/* Left Scroll Button (Desktop) */}
        <button
          type="button"
          onClick={() => scrollByAmount('left')}
          aria-label={`Geser ${title} ke kiri`}
          className="hidden md:flex absolute left-2 top-1/2 z-20 h-12 w-10 -translate-y-1/2 items-center justify-center rounded-lg bg-black/75 text-white opacity-0 backdrop-blur-sm transition duration-150 hover:bg-black group-hover/row:opacity-100 focus-visible:opacity-100"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>

        {/* Horizontal Carousel */}
        <div
          ref={scrollerRef}
          className="no-scrollbar flex gap-3 sm:gap-4 overflow-x-auto px-4 sm:px-6 lg:px-10 scroll-smooth snap-x snap-mandatory"
        >
          {items.map((item, idx) => {
            const inList = myList.includes(item.id);
            const prog = progressMap[item.id];
            const progressPct = prog
              ? Math.min(100, Math.max(4, Math.round((prog.currentTime / prog.duration) * 100)))
              : 0;

            if (mode === 'continue') {
              return (
                <article
                  key={item.id}
                  className="group relative w-[250px] sm:w-[290px] shrink-0 snap-start rounded-xl overflow-hidden bg-zinc-900/90 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <button
                    type="button"
                    onClick={() => onPlay(item, prog?.episodeId)}
                    className="relative block aspect-video w-full overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e50914]"
                  >
                    <PosterArtwork
                      item={item}
                      variant="landscape"
                      className="h-full w-full"
                      showTitleOnArt={false}
                      customPosterKey={customPosterKeys[item.id]}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                    <div className="absolute inset-0 flex items-center justify-center opacity-90 transition-opacity group-hover:opacity-100">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-zinc-950 shadow-lg transition-transform duration-150 group-hover:scale-105">
                        <Play className="h-5 w-5 fill-zinc-950 ml-0.5" />
                      </span>
                    </div>
                  </button>

                  {onRemoveContinue && (
                    <button
                      type="button"
                      onClick={() => onRemoveContinue(item.id)}
                      aria-label={`Hapus ${item.title} dari Lanjutkan Menonton`}
                      className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-zinc-300 opacity-0 transition hover:bg-black hover:text-white group-hover:opacity-100 focus-visible:opacity-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}

                  {/* Progress Track */}
                  <div className="h-1 w-full bg-zinc-800">
                    <div
                      className="h-full"
                      style={{ width: `${progressPct}%`, backgroundColor: accentColor }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <h3 className="truncate text-sm font-semibold text-white">{item.title}</h3>
                      <p className="mt-0.5 truncate text-xs text-zinc-400 tabular-nums">
                        {prog?.episodeId ? 'Lanjut Episode · ' : ''}
                        {progressPct}% ditonton
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      aria-label={`Detail ${item.title}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
                    >
                      <Info className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            }

            if (mode === 'ranked') {
              return (
                <article
                  key={item.id}
                  className="group relative flex shrink-0 snap-start items-end pl-1"
                >
                  <span
                    aria-hidden="true"
                    className="rank-numeral font-display text-[110px] sm:text-[134px] font-extrabold leading-[0.78] tracking-tighter tabular-nums select-none -mr-4 sm:-mr-5 z-0 transition-colors"
                  >
                    {idx + 1}
                  </span>
                  <div className="relative z-10 w-[142px] sm:w-[168px] aspect-[3/4] overflow-hidden rounded-xl bg-zinc-900 shadow-lg">
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      className="block h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e50914]"
                    >
                      <PosterArtwork
                        item={item}
                        className="h-full w-full"
                        customPosterKey={customPosterKeys[item.id]}
                      />
                    </button>

                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-2.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => onSelect(item)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-xs font-semibold text-white">{item.title}</p>
                        <p className="truncate text-[11px] text-zinc-300">{item.genres[0]}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onPlay(item)}
                        aria-label={`Putar ${item.title}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-zinc-950 transition hover:bg-zinc-200"
                      >
                        <Play className="h-4 w-4 fill-zinc-950 ml-0.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            }

            // Standard Poster Card
            return (
              <article
                key={item.id}
                className="group relative w-[156px] sm:w-[192px] shrink-0 snap-start"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-zinc-900 transition-transform duration-200 group-hover:-translate-y-1">
                  <button
                    type="button"
                    onClick={() => onSelect(item)}
                    className="block h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e50914]"
                  >
                    <PosterArtwork
                      item={item}
                      className="h-full w-full"
                      customPosterKey={customPosterKeys[item.id]}
                    />
                  </button>

                  {/* Hover scrim + quick actions */}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100" />

                  <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-3 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPlay(item)}
                        aria-label={`Putar ${item.title}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-zinc-950 shadow transition hover:bg-zinc-200"
                      >
                        <Play className="h-4 w-4 fill-zinc-950 ml-0.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleMyList(item.id)}
                        aria-label={inList ? 'Hapus dari Daftar Saya' : 'Tambah ke Daftar Saya'}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-600 bg-zinc-900/90 text-white transition hover:border-white"
                      >
                        {inList ? <Check className="h-4 w-4 text-[#e50914]" /> : <Plus className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelect(item)}
                        aria-label={`Detail ${item.title}`}
                        className="ml-auto flex h-9 w-9 items-center justify-center rounded-full border border-zinc-600 bg-zinc-900/90 text-white transition hover:border-white"
                      >
                        <Info className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Clean unboxed caption below poster */}
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  className="mt-2 block w-full text-left"
                >
                  <h3 className="truncate text-sm font-semibold text-zinc-100 transition-colors group-hover:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 truncate text-xs text-zinc-400">
                    <span>{item.year}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{item.genres[0]}</span>
                  </p>
                </button>
              </article>
            );
          })}
        </div>

        {/* Right Scroll Button (Desktop) */}
        <button
          type="button"
          onClick={() => scrollByAmount('right')}
          aria-label={`Geser ${title} ke kanan`}
          className="hidden md:flex absolute right-2 top-1/2 z-20 h-12 w-10 -translate-y-1/2 items-center justify-center rounded-lg bg-black/75 text-white opacity-0 backdrop-blur-sm transition duration-150 hover:bg-black group-hover/row:opacity-100 focus-visible:opacity-100"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>
    </section>
  );
};
