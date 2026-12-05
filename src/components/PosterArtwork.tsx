import React, { useEffect, useState } from 'react';
import { MediaItem } from '../types/streaming';
import { getMediaBlobUrl } from '../utils/mediaStorage';

interface PosterArtworkProps {
  item: MediaItem;
  variant?: 'poster' | 'landscape';
  className?: string;
  showTitleOnArt?: boolean;
  customPosterKey?: string;
}

export const PosterArtwork: React.FC<PosterArtworkProps> = ({
  item,
  variant = 'poster',
  className = '',
  showTitleOnArt = true,
  customPosterKey,
}) => {
  const [imgError, setImgError] = useState(false);
  const [uploadedPosterUrl, setUploadedPosterUrl] = useState<string | null>(null);

  const effectiveAssetKey =
    variant === 'landscape'
      ? item.backdropAssetKey || customPosterKey || item.posterAssetKey
      : customPosterKey || item.posterAssetKey || item.backdropAssetKey;

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    if (effectiveAssetKey) {
      void getMediaBlobUrl(effectiveAssetKey).then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setUploadedPosterUrl(url);
      });
    } else {
      setUploadedPosterUrl(null);
    }
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [effectiveAssetKey]);

  const imageSrc =
    uploadedPosterUrl ||
    (variant === 'landscape'
      ? item.backdropUrl || item.posterUrl
      : item.posterUrl || item.backdropUrl);

  const [c1, c2, c3] = item.posterTheme.palette;
  const accent = item.posterTheme.accent;

  if (imageSrc && !imgError) {
    return (
      <div
        className={`relative overflow-hidden bg-zinc-950 ${className}`}
        style={{ background: `linear-gradient(155deg, ${c1}, ${c2}, ${c3})` }}
      >
        <img
          src={imageSrc}
          alt={item.title}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden select-none ${className}`}
      style={{
        background: `radial-gradient(circle at 70% 22%, ${accent}33 0%, transparent 55%), linear-gradient(165deg, ${c1} 0%, ${c2} 52%, ${c3} 100%)`,
      }}
    >
      <svg
        viewBox="0 0 300 400"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-70 transition-transform duration-500 ease-out group-hover:scale-[1.05]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`grad-${item.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.45" />
            <stop offset="100%" stopColor={c3} stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {item.posterTheme.motif === 'harbor' && (
          <>
            <path d="M0 260 Q90 245 180 262 T300 254 L300 400 L0 400 Z" fill="#05080d" opacity="0.7" />
            <rect x="65" y="135" width="12" height="125" fill={accent} opacity="0.45" />
            <path d="M71 135 L165 180 L71 180 Z" fill={`url(#grad-${item.id})`} />
            <circle cx="218" cy="96" r="34" fill={accent} opacity="0.22" />
            <line x1="0" y1="295" x2="300" y2="295" stroke={accent} strokeOpacity="0.28" strokeWidth="1" />
          </>
        )}

        {item.posterTheme.motif === 'protocol' && (
          <>
            <circle cx="150" cy="175" r="95" fill="none" stroke={accent} strokeWidth="1.5" strokeOpacity="0.35" />
            <circle cx="150" cy="175" r="62" fill="none" stroke={accent} strokeWidth="1" strokeDasharray="6 6" strokeOpacity="0.5" />
            <line x1="150" y1="30" x2="150" y2="320" stroke={accent} strokeOpacity="0.2" />
            <line x1="20" y1="175" x2="280" y2="175" stroke={accent} strokeOpacity="0.2" />
            <polygon points="150,132 184,196 116,196" fill={`url(#grad-${item.id})`} />
          </>
        )}

        {item.posterTheme.motif === 'archipelago' && (
          <>
            <circle cx="150" cy="145" r="56" fill={accent} opacity="0.32" />
            <path d="M0 255 Q75 215 150 248 T300 236 L300 400 L0 400 Z" fill="#090b10" opacity="0.82" />
            <path d="M95 236 L145 190 L165 236 Z" fill={accent} opacity="0.4" />
          </>
        )}

        {item.posterTheme.motif === 'lantern' && (
          <>
            <circle cx="150" cy="145" r="78" fill={accent} opacity="0.16" />
            <rect x="122" y="96" width="56" height="84" rx="18" fill={`url(#grad-${item.id})`} stroke={accent} strokeOpacity="0.6" />
            <circle cx="90" cy="210" r="14" fill={accent} opacity="0.24" />
            <circle cx="222" cy="192" r="10" fill={accent} opacity="0.2" />
          </>
        )}

        {item.posterTheme.motif === 'frequency' && (
          <>
            <path d="M0 180 Q40 120 75 180 T150 180 T225 180 T300 180" fill="none" stroke={accent} strokeWidth="2.5" strokeOpacity="0.65" />
            <path d="M0 198 Q40 155 75 198 T150 198 T225 198 T300 198" fill="none" stroke={accent} strokeWidth="1.2" strokeOpacity="0.35" />
            <rect x="28" y="42" width="244" height="280" fill="none" stroke={accent} strokeOpacity="0.14" />
          </>
        )}

        {item.posterTheme.motif === 'equator' && (
          <>
            <path d="M0 280 L95 160 L165 230 L225 135 L300 275 L300 400 L0 400 Z" fill="#080b10" opacity="0.78" />
            <line x1="0" y1="185" x2="300" y2="185" stroke={accent} strokeWidth="1.5" strokeDasharray="4 4" strokeOpacity="0.5" />
            <circle cx="225" cy="135" r="24" fill={accent} opacity="0.22" />
          </>
        )}

        {item.posterTheme.motif === 'train' && (
          <>
            <line x1="110" y1="400" x2="146" y2="160" stroke={accent} strokeOpacity="0.45" strokeWidth="2" />
            <line x1="190" y1="400" x2="154" y2="160" stroke={accent} strokeOpacity="0.45" strokeWidth="2" />
            <rect x="118" y="128" width="64" height="72" rx="10" fill={`url(#grad-${item.id})`} stroke={accent} strokeOpacity="0.55" />
            <circle cx="134" cy="176" r="5" fill="#fff" opacity="0.85" />
            <circle cx="166" cy="176" r="5" fill="#fff" opacity="0.85" />
          </>
        )}

        {item.posterTheme.motif === 'coral' && (
          <>
            <circle cx="150" cy="140" r="85" fill={accent} opacity="0.14" />
            <path d="M0 290 C65 260 120 310 190 275 C240 250 275 280 300 265 L300 400 L0 400 Z" fill="#041117" opacity="0.85" />
            <circle cx="105" cy="115" r="6" fill={accent} opacity="0.65" />
            <circle cx="195" cy="158" r="9" fill={accent} opacity="0.45" />
            <circle cx="155" cy="90" r="4" fill="#fff" opacity="0.6" />
          </>
        )}
      </svg>

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/40" />

      {showTitleOnArt && (
        <>
          <div className="relative z-10 flex items-center justify-between p-3.5 text-[11px] font-medium tracking-wide text-zinc-300/90">
            <span>
              {item.isUploaded
                ? 'UNGGAHAN'
                : item.kind === 'series'
                ? 'SERIAL MZ'
                : 'FILM MZ'}
            </span>
            <span className="tabular-nums">{item.year}</span>
          </div>

          <div className="relative z-10 p-3.5 pt-8">
            <h4 className="font-display text-2xl font-bold leading-[0.95] tracking-tight text-white uppercase">
              {item.title}
            </h4>
            <p className="mt-1.5 line-clamp-1 text-[11px] text-zinc-300/80">
              {item.genres.slice(0, 2).join(' · ')}
            </p>
          </div>
        </>
      )}
    </div>
  );
};
