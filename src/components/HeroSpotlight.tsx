import React, { useEffect, useState } from 'react';
import { Check, Info, Play, Plus } from 'lucide-react';
import { MediaItem, SiteSettings } from '../types/streaming';
import { getMediaBlobUrl } from '../utils/mediaStorage';

interface HeroSpotlightProps {
  item: MediaItem;
  siteSettings: SiteSettings;
  inMyList: boolean;
  hasProgress: boolean;
  onPlay: (item: MediaItem) => void;
  onMoreInfo: (item: MediaItem) => void;
  onToggleMyList: (mediaId: string) => void;
}

export const HeroSpotlight: React.FC<HeroSpotlightProps> = ({
  item,
  siteSettings,
  inMyList,
  hasProgress,
  onPlay,
  onMoreInfo,
  onToggleMyList,
}) => {
  const [customHeroUrl, setCustomHeroUrl] = useState<string | null>(null);
  const [c1, c2, c3] = item.posterTheme.palette;

  const heroAssetToLoad =
    siteSettings.heroAssetKey || item.backdropAssetKey || item.posterAssetKey;

  useEffect(() => {
    let active = true;
    let created: string | null = null;
    if (heroAssetToLoad) {
      void getMediaBlobUrl(heroAssetToLoad).then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        created = url;
        setCustomHeroUrl(url);
      });
    } else {
      setCustomHeroUrl(null);
    }
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [heroAssetToLoad]);

  const backdropSrc = customHeroUrl || item.backdropUrl || item.posterUrl;
  const brandName = siteSettings.appName.trim() || 'MZ Cinema';
  const accent = siteSettings.accentColor || '#e50914';

  return (
    <section
      aria-label={`Unggulan: ${item.title}`}
      className="relative w-full min-h-[540px] h-[76vh] max-h-[820px] overflow-hidden bg-[#09090b]"
    >
      {backdropSrc ? (
        <img
          src={backdropSrc}
          alt={item.title}
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{ background: `linear-gradient(135deg, ${c1}, ${c2}, ${c3})` }}
        />
      )}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/45 to-black/35" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#09090b]/95 via-[#09090b]/55 to-transparent" />

      <div className="relative z-10 mx-auto flex h-full max-w-[1440px] flex-col justify-end px-4 pb-12 pt-24 sm:px-6 md:pb-16 lg:px-10">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium tracking-wide text-zinc-300">
            <span className="font-semibold" style={{ color: accent }}>
              {item.kind === 'series'
                ? `Serial Original ${brandName}`
                : `Film Pilihan ${brandName}`}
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

          <h1
            className="mt-3 font-display text-5xl font-extrabold leading-[0.94] tracking-tight text-white sm:text-6xl lg:text-7xl"
            style={{ textWrap: 'balance' }}
          >
            {item.title}
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-200/95 sm:text-base line-clamp-3">
            {item.synopsis}
          </p>

          <p className="mt-2.5 text-xs sm:text-sm text-zinc-400">
            {item.genres.join(' · ')}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onPlay(item)}
              className="inline-flex min-h-[46px] items-center gap-2.5 rounded-lg bg-white px-6 py-2.5 text-sm font-bold text-zinc-950 shadow-lg transition duration-150 hover:bg-zinc-200 active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <Play className="h-5 w-5 fill-zinc-950" />
              <span>{hasProgress ? 'Lanjutkan' : 'Putar'}</span>
            </button>

            <button
              type="button"
              onClick={() => onMoreInfo(item)}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-zinc-800/85 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition duration-150 hover:bg-zinc-700/90 active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <Info className="h-5 w-5" />
              <span>Detail</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleMyList(item.id)}
              aria-label={inMyList ? 'Hapus dari Daftar Saya' : 'Tambahkan ke Daftar Saya'}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-zinc-700/90 bg-zinc-950/60 px-4 py-2.5 text-sm font-medium text-zinc-100 backdrop-blur-sm transition duration-150 hover:border-zinc-500 hover:bg-zinc-900/90 active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              {inMyList ? (
                <>
                  <Check className="h-4 w-4" style={{ color: accent }} />
                  <span>Di Daftar Saya</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>Daftar Saya</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
