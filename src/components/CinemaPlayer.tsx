import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Captions,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Episode, MediaItem, PreRollConfig, PreRollSlot, SubtitleLine } from '../types/streaming';
import { getMediaBlobUrl } from '../utils/mediaStorage';

interface CinemaPlayerProps {
  item: MediaItem;
  episodeId?: string;
  initialTime?: number;
  mode?: 'main' | 'trailer';
  preRollConfig: PreRollConfig;
  defaultQuality?: '4K HDR' | '1080p' | '720p';
  defaultSubtitle?: 'id' | 'en' | 'off';
  onClose: () => void;
  onSaveProgress: (mediaId: string, currentTime: number, duration: number, episodeId?: string) => void;
  onChangeEpisode?: (episodeId: string) => void;
  onSwitchToMain?: () => void;
}

type PlaybackStage = 'preroll' | 'main';

function formatTimecode(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const CinemaPlayer: React.FC<CinemaPlayerProps> = ({
  item,
  episodeId,
  initialTime = 0,
  mode = 'main',
  preRollConfig,
  defaultQuality = '4K HDR',
  defaultSubtitle = 'id',
  onClose,
  onSaveProgress,
  onChangeEpisode,
  onSwitchToMain,
}) => {
  const isTrailerMode = mode === 'trailer';
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mainVideoRef = useRef<HTMLVideoElement>(null);
  const preRollVideoRef = useRef<HTMLVideoElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  const mediaPreRollOverride = preRollConfig.overridesByMedia?.[item.id];

  const enabledPreRolls = useMemo(() => {
    if (isTrailerMode) {
      return [];
    }
    if (mediaPreRollOverride?.mode === 'none') {
      return [];
    }
    if (mediaPreRollOverride?.mode === 'custom') {
      const selectedGlobals = preRollConfig.slots.filter((s) =>
        mediaPreRollOverride.selectedSlotIds.includes(s.id)
      );
      const customActive = (mediaPreRollOverride.customSlots || []).filter((s) => s.enabled);
      return [...selectedGlobals, ...customActive];
    }
    const activeGlobals = preRollConfig.slots.filter((s) => s.enabled);
    if (activeGlobals.length <= 1 || preRollConfig.playbackMode !== 'per-title') {
      return activeGlobals;
    }
    let hash = 0;
    for (let i = 0; i < item.id.length; i++) {
      hash = (hash * 31 + item.id.charCodeAt(i)) >>> 0;
    }
    return [activeGlobals[hash % activeGlobals.length]];
  }, [isTrailerMode, preRollConfig.slots, preRollConfig.playbackMode, mediaPreRollOverride, item.id]);

  const [preRollIndex, setPreRollIndex] = useState<number>(() =>
    enabledPreRolls.length > 0 ? 0 : 0
  );
  const [stage, setStage] = useState<PlaybackStage>(() =>
    enabledPreRolls.length > 0 ? 'preroll' : 'main'
  );
  const [preRollElapsed, setPreRollElapsed] = useState(0);
  const [preRollDuration, setPreRollDuration] = useState(5);
  const [preRollBlobUrl, setPreRollBlobUrl] = useState<string | null>(null);
  const [mainVideoBlobUrl, setMainVideoBlobUrl] = useState<string | null>(null);

  const activePreRollSlot: PreRollSlot | undefined = useMemo(() => {
    if (stage !== 'preroll') return undefined;
    return enabledPreRolls[preRollIndex];
  }, [stage, enabledPreRolls, preRollIndex]);

  const preRollIndexLabel = useMemo(() => {
    if (stage === 'main' || !activePreRollSlot || enabledPreRolls.length === 0) return '';
    if (mediaPreRollOverride?.mode === 'custom') {
      return `Pembuka Khusus ${item.title} · ${preRollIndex + 1} dari ${enabledPreRolls.length}`;
    }
    return `Video Pembuka ${preRollIndex + 1} dari ${enabledPreRolls.length}`;
  }, [stage, activePreRollSlot, preRollIndex, enabledPreRolls.length, mediaPreRollOverride?.mode, item.title]);

  const flatEpisodes: Episode[] = useMemo(() => {
    if (!item.seasons) return [];
    return item.seasons.flatMap((s) => s.episodes);
  }, [item.seasons]);

  const activeEpisode = useMemo(() => {
    if (!episodeId || flatEpisodes.length === 0) return flatEpisodes[0];
    return flatEpisodes.find((e) => e.id === episodeId) || flatEpisodes[0];
  }, [episodeId, flatEpisodes]);

  const nextEpisode = useMemo(() => {
    if (!activeEpisode || flatEpisodes.length === 0) return undefined;
    const idx = flatEpisodes.findIndex((e) => e.id === activeEpisode.id);
    return idx >= 0 && idx + 1 < flatEpisodes.length ? flatEpisodes[idx + 1] : undefined;
  }, [activeEpisode, flatEpisodes]);

  const [uploadedDuration, setUploadedDuration] = useState<number | null>(null);
  const customTrailerCap =
    isTrailerMode &&
    typeof item.trailerDurationSeconds === 'number' &&
    item.trailerDurationSeconds > 0
      ? item.trailerDurationSeconds
      : undefined;

  const totalDuration = useMemo(() => {
    if (isTrailerMode) {
      if (uploadedDuration && customTrailerCap) {
        return Math.abs(uploadedDuration - customTrailerCap) <= 1.5
          ? uploadedDuration
          : Math.min(uploadedDuration, customTrailerCap);
      }
      return uploadedDuration || customTrailerCap || 30;
    }
    return uploadedDuration || activeEpisode?.durationSeconds || item.durationSeconds || 180;
  }, [isTrailerMode, uploadedDuration, customTrailerCap, activeEpisode?.durationSeconds, item.durationSeconds]);
  const subtitles: SubtitleLine[] = isTrailerMode
    ? []
    : activeEpisode?.subtitles || item.subtitles || [];

  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(() =>
    initialTime > 0 && initialTime < totalDuration - 5 ? initialTime : 0
  );
  const [volume, setVolume] = useState(0.75);
  const [isMuted, setIsMuted] = useState(false);
  const lastVolumeRef = useRef(0.75);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [subtitleLang, setSubtitleLang] = useState<'id' | 'en' | 'off'>(defaultSubtitle);
  const [quality, setQuality] = useState<'4K HDR' | '1080p' | '720p'>(defaultQuality);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const hideTimerRef = useRef<number | null>(null);
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;
  const completedPreRollItemRef = useRef<string | null>(null);
  const [nextEpCountdown, setNextEpCountdown] = useState<number | null>(null);
  const [trailerEnded, setTrailerEnded] = useState(false);

  const activeVideoAssetKey = isTrailerMode
    ? item.trailerAssetKey || (item.isUploaded ? activeEpisode?.videoAssetKey || item.videoAssetKey : undefined)
    : activeEpisode?.videoAssetKey || item.videoAssetKey;

  const advanceStage = useCallback(() => {
    setPreRollElapsed(0);
    if (preRollIndex + 1 < enabledPreRolls.length) {
      setPreRollIndex((idx) => idx + 1);
      setStage('preroll');
    } else {
      completedPreRollItemRef.current = item.id;
      setStage('main');
    }
  }, [preRollIndex, enabledPreRolls.length, item.id]);

  // Mark pre-roll completed once main playback starts
  useEffect(() => {
    if (stage === 'main') {
      completedPreRollItemRef.current = item.id;
    }
  }, [stage, item.id]);

  // Reset stage when item/episode/mode changes (skip pre-roll when switching episodes or playing trailer)
  useEffect(() => {
    if (isTrailerMode || completedPreRollItemRef.current === item.id || enabledPreRolls.length === 0) {
      setStage('main');
      setPreRollIndex(0);
    } else {
      setPreRollIndex(0);
      setStage('preroll');
    }
    setPreRollElapsed(0);
    setNextEpCountdown(null);
    setTrailerEnded(false);
    setUploadedDuration(null);
    if (!isTrailerMode && initialTime > 0 && initialTime < totalDuration - 5) {
      setCurrentTime(initialTime);
    } else {
      setCurrentTime(0);
    }
    setIsPlaying(true);
  }, [item.id, activeEpisode?.id, isTrailerMode, initialTime, totalDuration, enabledPreRolls.length]);

  // Load custom pre-roll video Blob URL when entering preroll stage
  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    if (activePreRollSlot && activePreRollSlot.hasCustomVideo) {
      setPreRollDuration(activePreRollSlot.durationSeconds || 10);
      void getMediaBlobUrl(activePreRollSlot.assetKey).then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setPreRollBlobUrl(url);
      });
    } else {
      setPreRollBlobUrl(null);
      if (activePreRollSlot) {
        setPreRollDuration(activePreRollSlot.durationSeconds || 5);
      }
    }
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [activePreRollSlot]);

  // Load main uploaded movie, episode, or trailer Blob URL
  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    if ((item.isUploaded || isTrailerMode) && activeVideoAssetKey) {
      void getMediaBlobUrl(activeVideoAssetKey).then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setMainVideoBlobUrl(url);
      });
    } else {
      setMainVideoBlobUrl(null);
      setUploadedDuration(null);
    }
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [item.isUploaded, isTrailerMode, activeVideoAssetKey]);

  // Load backdrop artwork for built-in canvas cinema rendering
  useEffect(() => {
    const src = item.backdropUrl || item.posterUrl;
    if (!src) {
      imageRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = src;
    img.onload = () => {
      imageRef.current = img;
    };
  }, [item.backdropUrl, item.posterUrl]);

  // Sync HTML5 video play/pause/mute/volume/rate for PreRoll video
  useEffect(() => {
    const vid = preRollVideoRef.current;
    if (!vid || stage === 'main' || !preRollBlobUrl) return;
    vid.muted = isMuted;
    vid.volume = volume;
    if (isPlaying) {
      void vid.play().catch(() => {
        if (!vid.muted) {
          vid.muted = true;
          setIsMuted(true);
          void vid.play().catch(() => {});
        }
      });
    } else {
      vid.pause();
    }
  }, [stage, preRollBlobUrl, isPlaying, isMuted, volume]);

  // Sync HTML5 video play/pause/mute/volume/rate for Uploaded Main film
  useEffect(() => {
    const vid = mainVideoRef.current;
    if (!vid || stage !== 'main' || !mainVideoBlobUrl) return;
    vid.muted = isMuted;
    vid.volume = volume;
    vid.playbackRate = playbackRate;
    if (isPlaying) {
      void vid.play().catch(() => {
        if (!vid.muted) {
          vid.muted = true;
          setIsMuted(true);
          void vid.play().catch(() => {});
        }
      });
    } else {
      vid.pause();
    }
  }, [stage, mainVideoBlobUrl, isPlaying, isMuted, volume, playbackRate]);

  // Pre-roll timer for built-in bumper (when no custom video is uploaded for that slot)
  useEffect(() => {
    if (stage === 'main' || preRollBlobUrl || !isPlaying) return;
    const timer = window.setInterval(() => {
      setPreRollElapsed((prev) => {
        const next = prev + 0.1;
        if (next >= preRollDuration) {
          advanceStage();
          return 0;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [stage, preRollBlobUrl, isPlaying, preRollDuration, advanceStage]);

  // Subtle ambient cinematic score via Web Audio for built-in canvas bumpers & titles
  useEffect(() => {
    const isCanvasStage =
      (stage !== 'main' && !preRollBlobUrl) || (stage === 'main' && !mainVideoBlobUrl);
    const shouldPlaySynth = isCanvasStage && isPlaying && !isMuted && volume > 0;
    if (!shouldPlaySynth) {
      if (gainNodeRef.current && audioCtxRef.current) {
        gainNodeRef.current.gain.setTargetAtTime(0, audioCtxRef.current.currentTime, 0.08);
      }
      return;
    }

    try {
      if (!audioCtxRef.current) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new Ctx();
        const master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);

        const freqs = [73.42, 110.0, 174.61];
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        filter.connect(master);

        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.value = f;
          const g = ctx.createGain();
          g.gain.value = idx === 0 ? 0.08 : 0.03;
          osc.connect(g);
          g.connect(filter);
          osc.start();
        });

        audioCtxRef.current = ctx;
        gainNodeRef.current = master;
      }

      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
      if (gainNodeRef.current) {
        gainNodeRef.current.gain.setTargetAtTime(volume * 0.4, audioCtxRef.current.currentTime, 0.15);
      }
    } catch {
      // Ignore Web Audio blocks
    }
  }, [stage, preRollBlobUrl, mainVideoBlobUrl, isPlaying, isMuted, volume]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    };
  }, []);

  // Built-in main film / trailer timer (only when main surface is NOT an uploaded <video>)
  useEffect(() => {
    if (stage !== 'main' || mainVideoBlobUrl || !isPlaying) return;
    const interval = window.setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.25 * playbackRate;
        if (next >= totalDuration) {
          setIsPlaying(false);
          if (isTrailerMode) {
            setTrailerEnded(true);
          } else if (nextEpisode && onChangeEpisode) {
            setNextEpCountdown(5);
          }
          return totalDuration;
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [stage, mainVideoBlobUrl, isPlaying, playbackRate, totalDuration, isTrailerMode, nextEpisode, onChangeEpisode]);

  // Auto-advance countdown for connected episodes
  useEffect(() => {
    if (isTrailerMode || nextEpCountdown === null || !nextEpisode || !onChangeEpisode) return;
    if (nextEpCountdown <= 0) {
      const targetId = nextEpisode.id;
      setNextEpCountdown(null);
      onChangeEpisode(targetId);
      return;
    }
    const t = window.setTimeout(() => {
      setNextEpCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(t);
  }, [isTrailerMode, nextEpCountdown, nextEpisode, onChangeEpisode]);

  // Periodic progress save during main film (skipped in trailer mode)
  useEffect(() => {
    if (stage !== 'main' || isTrailerMode) return;
    const saveTimer = window.setInterval(() => {
      onSaveProgress(item.id, currentTimeRef.current, totalDuration, activeEpisode?.id);
    }, 3000);
    return () => {
      window.clearInterval(saveTimer);
      onSaveProgress(item.id, currentTimeRef.current, totalDuration, activeEpisode?.id);
    };
  }, [stage, isTrailerMode, item.id, totalDuration, activeEpisode?.id, onSaveProgress]);

  // Animated Canvas renderer (for built-in Pre-roll Bumpers OR built-in Main Cinema films)
  useEffect(() => {
    if ((stage !== 'main' && preRollBlobUrl) || (stage === 'main' && mainVideoBlobUrl)) {
      return;
    }

    let rafId = 0;
    const particles = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 97) % 1000,
      y: (i * 53) % 600,
      speed: 0.6 + (i % 5) * 0.45,
      size: 1 + (i % 3),
    }));

    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;

          if (stage !== 'main' && activePreRollSlot) {
            // Built-in MZ Cinema Pre-Roll Bumper Visual
            const progress = Math.min(1, preRollElapsed / Math.max(1, preRollDuration));
            const grad = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.65);
            grad.addColorStop(0, preRollIndex % 2 === 0 ? '#29090d' : '#0f172a');
            grad.addColorStop(1, '#050507');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            ctx.save();
            const fade = Math.min(1, progress * 4) * Math.min(1, (1 - progress) * 4 + 0.25);
            ctx.globalAlpha = fade;
            ctx.textAlign = 'center';

            ctx.fillStyle = '#e50914';
            ctx.font = '800 54px "Barlow Condensed", sans-serif';
            ctx.fillText('MZ CINEMA', w / 2, h / 2 - 22);

            ctx.fillStyle = '#f4f4f5';
            ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
            ctx.fillText(
              activePreRollSlot.title || `Video Pembuka ${preRollIndex + 1}`,
              w / 2,
              h / 2 + 24
            );

            ctx.fillStyle = '#a1a1aa';
            ctx.font = '400 15px "Plus Jakarta Sans", sans-serif';
            ctx.fillText(
              'Anda dapat mengganti video pembuka ini melalui menu Studio MZ Cinema',
              w / 2,
              h / 2 + 58
            );
            ctx.restore();
          } else {
            // Built-in Main Cinema Scene
            const t = currentTimeRef.current;
            const [c1, c2, c3] = item.posterTheme.palette;
            const grad = ctx.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, c1);
            grad.addColorStop(0.55, c2);
            grad.addColorStop(1, c3);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            if (imageRef.current) {
              const img = imageRef.current;
              const progress = (t % totalDuration) / totalDuration;
              const scale = 1.04 + Math.sin(progress * Math.PI) * 0.08;
              const imgRatio = img.width / img.height;

              let drawW = w * scale;
              let drawH = drawW / imgRatio;
              if (drawH < h * scale) {
                drawH = h * scale;
                drawW = drawH * imgRatio;
              }
              const panX = (w - drawW) * (0.35 + 0.3 * Math.sin(progress * Math.PI * 2));
              const panY = (h - drawH) * 0.45;

              ctx.save();
              ctx.globalAlpha = 0.88;
              ctx.drawImage(img, panX, panY, drawW, drawH);
              ctx.restore();
            }

            ctx.save();
            ctx.fillStyle = item.posterTheme.accent;
            particles.forEach((p, idx) => {
              const px = ((p.x + t * 18 * p.speed) % 1000) * (w / 1000);
              const py = ((p.y + t * 26 * p.speed) % 600) * (h / 600);
              ctx.globalAlpha = 0.12 + (idx % 4) * 0.05;
              if (item.posterTheme.motif === 'noir' || item.posterTheme.motif === 'storm') {
                ctx.fillRect(px, py, 1.2, 12);
              } else {
                ctx.beginPath();
                ctx.arc(px, py, p.size, 0, Math.PI * 2);
                ctx.fill();
              }
            });
            ctx.restore();

            const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.72);
            vig.addColorStop(0, 'rgba(0,0,0,0)');
            vig.addColorStop(1, 'rgba(0,0,0,0.62)');
            ctx.fillStyle = vig;
            ctx.fillRect(0, 0, w, h);

            ctx.fillStyle = '#000000';
            const barH = Math.round(h * 0.055);
            ctx.fillRect(0, 0, w, barH);
            ctx.fillRect(0, h - barH, w, barH);

            if (isTrailerMode) {
              ctx.save();
              ctx.textAlign = 'center';
              const phase = t % 30;
              if (phase < 4.5) {
                const alpha = Math.min(1, phase * 1.2) * Math.min(1, (4.5 - phase) * 1.4);
                ctx.globalAlpha = Math.max(0, alpha);
                ctx.fillStyle = '#e50914';
                ctx.font = '700 18px "JetBrains Mono", monospace';
                ctx.fillText('CUPLIKAN TRAILER RESMI', w / 2, h / 2 - 42);
                ctx.fillStyle = '#ffffff';
                ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
                ctx.fillText(
                  (item.productionHouse || 'MZ CINEMA STUDIO').toUpperCase(),
                  w / 2,
                  h / 2 + 6
                );
                ctx.fillStyle = '#d4d4d8';
                ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
                ctx.fillText(`Karya ${item.director}`, w / 2, h / 2 + 42);
              } else if (phase > 8 && phase < 15) {
                const alpha = Math.min(1, (phase - 8) * 1.2) * Math.min(1, (15 - phase) * 1.2);
                ctx.globalAlpha = Math.max(0, alpha);
                ctx.fillStyle = '#ffffff';
                ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
                ctx.fillText(item.tagline, w / 2, h / 2);
              } else if (phase >= 21) {
                const alpha = Math.min(1, (phase - 21) * 1.2);
                ctx.globalAlpha = Math.max(0, alpha);
                ctx.fillStyle = '#ffffff';
                ctx.font = '800 58px "Barlow Condensed", sans-serif';
                ctx.fillText(item.title.toUpperCase(), w / 2, h / 2 - 8);
                ctx.fillStyle = '#e50914';
                ctx.font = '700 18px "JetBrains Mono", monospace';
                ctx.fillText(
                  `${item.year} · ${item.genres.join(' · ')} · ${item.quality}`,
                  w / 2,
                  h / 2 + 34
                );
              }
              ctx.restore();
            }
          }
        }
      }
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [stage, preRollBlobUrl, mainVideoBlobUrl, activePreRollSlot, preRollElapsed, preRollDuration, item.posterTheme, totalDuration, isTrailerMode, item.productionHouse, item.director, item.tagline, item.title, item.year, item.genres, item.quality]);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    if (isPlaying) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 3400);
    }
  }, [isPlaying]);

  useEffect(() => {
    revealControls();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [revealControls]);

  const seekBy = useCallback(
    (delta: number) => {
      if (stage !== 'main') return;
      const next = Math.min(totalDuration, Math.max(0, currentTimeRef.current + delta));
      setCurrentTime(next);
      if (mainVideoRef.current) {
        mainVideoRef.current.currentTime = next;
      }
      revealControls();
    },
    [stage, totalDuration, revealControls]
  );

  const handleSeekInput = (val: number) => {
    setCurrentTime(val);
    if (mainVideoRef.current) {
      mainVideoRef.current.currentTime = val;
    }
  };

  const handleVolumeChange = useCallback(
    (nextVol: number) => {
      const clamped = Math.min(1, Math.max(0, Number(nextVol.toFixed(2))));
      setVolume(clamped);
      if (clamped > 0) {
        lastVolumeRef.current = clamped;
        setIsMuted(false);
      } else {
        setIsMuted(true);
      }
      revealControls();
    },
    [revealControls]
  );

  const handleToggleMute = useCallback(() => {
    setIsMuted((prevMuted) => {
      if (prevMuted || volume === 0) {
        const restored = lastVolumeRef.current > 0 ? lastVolumeRef.current : 0.75;
        setVolume(restored);
        return false;
      }
      lastVolumeRef.current = volume;
      return true;
    });
    revealControls();
  }, [volume, revealControls]);

  const toggleFullscreen = useCallback(async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore fullscreen restriction
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsPlaying((p) => !p);
        revealControls();
      } else if (e.key === 'ArrowLeft') {
        seekBy(-10);
      } else if (e.key === 'ArrowRight') {
        seekBy(10);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleVolumeChange((isMuted ? 0 : volume) + 0.05);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleVolumeChange((isMuted ? 0 : volume) - 0.05);
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        void toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, seekBy, revealControls, toggleFullscreen, handleVolumeChange, handleToggleMute, isMuted, volume]);

  const activeSubtitle = useMemo(() => {
    if (stage !== 'main' || subtitleLang === 'off') return '';
    const found = subtitles.find((line) => currentTime >= line.start && currentTime <= line.end);
    if (!found) return '';
    return subtitleLang === 'id' ? found.id : found.en;
  }, [stage, subtitles, currentTime, subtitleLang]);

  const cycleSubtitle = () => {
    setSubtitleLang((prev) => (prev === 'id' ? 'en' : prev === 'en' ? 'off' : 'id'));
  };

  const cycleSpeed = () => {
    const rates = [0.75, 1, 1.25, 1.5];
    const nextIdx = (rates.indexOf(playbackRate) + 1) % rates.length;
    setPlaybackRate(rates[nextIdx]);
  };

  const cycleQuality = () => {
    const q: ('4K HDR' | '1080p' | '720p')[] = ['4K HDR', '1080p', '720p'];
    setQuality(q[(q.indexOf(quality) + 1) % q.length]);
  };

  const progressPct = Math.min(100, Math.max(0, (currentTime / totalDuration) * 100));
  const preRollRemaining = Math.max(0, Math.ceil(preRollDuration - preRollElapsed));

  return (
    <div
      ref={containerRef}
      onMouseMove={revealControls}
      onTouchStart={revealControls}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-black text-white select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Pemutar video ${item.title}`}
    >
      {/* Visual Surface: Uploaded Pre-Roll <video>, Uploaded Film <video>, or Built-in Cinema <canvas> */}
      {stage !== 'main' && preRollBlobUrl ? (
        <video
          ref={preRollVideoRef}
          src={preRollBlobUrl}
          playsInline
          autoPlay
          muted={isMuted}
          onLoadedMetadata={(e) => {
            const vid = e.currentTarget;
            vid.volume = volume;
            vid.muted = isMuted;
            if (Number.isFinite(vid.duration) && vid.duration > 0) {
              setPreRollDuration(vid.duration);
            }
          }}
          onTimeUpdate={(e) => setPreRollElapsed(e.currentTarget.currentTime)}
          onEnded={advanceStage}
          onClick={() => {
            setIsPlaying((p) => !p);
            revealControls();
          }}
          className="absolute inset-0 h-full w-full object-contain cursor-pointer"
        />
      ) : stage === 'main' && mainVideoBlobUrl ? (
        <video
          ref={mainVideoRef}
          src={mainVideoBlobUrl}
          playsInline
          autoPlay
          muted={isMuted}
          onLoadedMetadata={(e) => {
            const vid = e.currentTarget;
            vid.volume = volume;
            vid.muted = isMuted;
            if (Number.isFinite(vid.duration) && vid.duration > 0) {
              setUploadedDuration(isTrailerMode ? vid.duration : Math.round(vid.duration));
            }
            if (!isTrailerMode && initialTime > 0 && initialTime < vid.duration - 4) {
              vid.currentTime = initialTime;
            }
          }}
          onTimeUpdate={(e) => {
            const vid = e.currentTarget;
            if (
              isTrailerMode &&
              customTrailerCap &&
              vid.duration > customTrailerCap + 1.5 &&
              vid.currentTime >= customTrailerCap
            ) {
              vid.pause();
              setCurrentTime(customTrailerCap);
              setIsPlaying(false);
              setTrailerEnded(true);
              return;
            }
            setCurrentTime(vid.currentTime);
            if (trailerEnded) setTrailerEnded(false);
          }}
          onEnded={() => {
            setIsPlaying(false);
            if (isTrailerMode) {
              setTrailerEnded(true);
            } else if (nextEpisode && onChangeEpisode) {
              setNextEpCountdown(5);
            }
          }}
          onClick={() => {
            setIsPlaying((p) => !p);
            revealControls();
          }}
          className="absolute inset-0 h-full w-full object-contain cursor-pointer"
        />
      ) : (
        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          onClick={() => {
            setIsPlaying((p) => !p);
            revealControls();
          }}
          className="absolute inset-0 h-full w-full object-contain cursor-pointer"
        />
      )}

      {/* Synchronized Subtitles (Main built-in cinema) */}
      {activeSubtitle && (
        <div
          className={`pointer-events-none absolute inset-x-0 z-20 flex justify-center px-6 transition-all duration-200 ${
            controlsVisible ? 'bottom-28 sm:bottom-32' : 'bottom-12'
          }`}
        >
          <p className="max-w-2xl rounded-lg bg-black/75 px-4 py-2 text-center text-sm sm:text-lg font-medium leading-snug text-white shadow-lg">
            {activeSubtitle}
          </p>
        </div>
      )}

      {/* Top Overlay Controls */}
      <div
        className={`relative z-30 flex items-center justify-between gap-4 bg-gradient-to-b from-black/85 via-black/40 to-transparent px-4 py-4 sm:px-8 transition-opacity duration-200 ${
          controlsVisible || stage !== 'main' ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Kembali ke katalog"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            {stage !== 'main' && activePreRollSlot ? (
              <>
                <p className="text-xs font-semibold text-[#e50914]">{preRollIndexLabel}</p>
                <h2 className="truncate font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                  {activePreRollSlot.title}
                </h2>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2.5">
                  {isTrailerMode && (
                    <span className="rounded bg-[#e50914] px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white">
                      TRAILER
                    </span>
                  )}
                  <h2 className="truncate font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                    {item.title}
                  </h2>
                </div>
                {!isTrailerMode && activeEpisode && (
                  <p className="truncate text-xs sm:text-sm text-zinc-300">
                    Episode {activeEpisode.number} · {activeEpisode.title}
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isTrailerMode && onSwitchToMain && (
            <button
              type="button"
              onClick={onSwitchToMain}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-zinc-200 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 fill-zinc-950" />
              <span>{item.kind === 'series' ? 'Tonton Serial' : 'Tonton Film Penuh'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={cycleQuality}
            className="min-h-[40px] rounded-lg border border-white/20 bg-black/50 px-3 py-1.5 font-mono text-xs font-medium text-zinc-200 transition hover:border-white/50 whitespace-nowrap shrink-0"
          >
            {quality}
          </button>
        </div>
      </div>

      {/* Center Play/Pause Affordance when paused */}
      {!isPlaying && nextEpCountdown === null && !trailerEnded && (
        <div className="pointer-events-none relative z-20 flex items-center justify-center">
          <button
            type="button"
            onClick={() => setIsPlaying(true)}
            aria-label="Lanjutkan pemutaran"
            className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/95 text-zinc-950 shadow-2xl transition hover:scale-105"
          >
            <Play className="h-7 w-7 fill-zinc-950 ml-1" />
          </button>
        </div>
      )}

      {/* Trailer End Card */}
      {isTrailerMode && trailerEnded && (
        <div className="pointer-events-none relative z-20 flex items-center justify-center px-4">
          <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-zinc-700/90 bg-zinc-950/95 p-6 text-center shadow-2xl backdrop-blur-md">
            <p className="font-mono text-xs font-semibold tracking-wider text-[#e50914]">
              TRAILER SELESAI
            </p>
            <h3 className="mt-1.5 font-display text-3xl font-bold text-white">
              {item.title}
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              {item.productionHouse || 'MZ CINEMA Studio'} · {item.year}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {onSwitchToMain && (
                <button
                  type="button"
                  onClick={onSwitchToMain}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-white px-5 py-2 text-sm font-bold text-zinc-950 transition hover:bg-zinc-200"
                >
                  <Play className="h-4 w-4 fill-zinc-950" />
                  <span>{item.kind === 'series' ? 'Mulai Serial' : 'Tonton Sekarang'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setTrailerEnded(false);
                  setCurrentTime(0);
                  if (mainVideoRef.current) mainVideoRef.current.currentTime = 0;
                  setIsPlaying(true);
                }}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:border-zinc-500"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Putar Ulang</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Connected Episode Auto-Play Prompt */}
      {!isTrailerMode && nextEpCountdown !== null && nextEpisode && onChangeEpisode && (
        <div className="absolute right-4 bottom-28 sm:right-8 sm:bottom-32 z-40 w-[calc(100%-2rem)] max-w-sm rounded-xl border border-zinc-700/90 bg-zinc-950/95 p-4 shadow-2xl backdrop-blur-md">
          <p className="font-mono text-[11px] font-semibold text-[#e50914]">
            SAMBUNGAN EPISODE · MULAI DALAM {nextEpCountdown}D
          </p>
          <p className="mt-1 truncate font-display text-xl font-bold text-white">
            Episode {nextEpisode.number} · {nextEpisode.title}
          </p>
          <p className="mt-1 line-clamp-2 text-xs text-zinc-400">
            {nextEpisode.synopsis}
          </p>
          <div className="mt-3.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const targetId = nextEpisode.id;
                setNextEpCountdown(null);
                onChangeEpisode(targetId);
              }}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-zinc-950 transition hover:bg-zinc-200"
            >
              <Play className="h-3.5 w-3.5 fill-zinc-950" />
              <span>Putar Sekarang</span>
            </button>
            <button
              type="button"
              onClick={() => setNextEpCountdown(null)}
              className="min-h-[40px] rounded-lg border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-500 hover:text-white"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Bottom Controls: Pre-roll stage vs Main Film stage */}
      {stage !== 'main' ? (
        <div className="relative z-30 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-4 pb-6 pt-10 sm:px-8">
          <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full bg-[#e50914] transition-all duration-100"
              style={{ width: `${Math.min(100, (preRollElapsed / Math.max(1, preRollDuration)) * 100)}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Jeda' : 'Putar'}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-white transition hover:bg-white/10"
              >
                {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-white" />}
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted || volume === 0 ? 'Aktifkan suara' : 'Bisukan suara'}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-200 transition hover:bg-white/10 hover:text-white"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-5 w-5" />
                ) : volume < 0.5 ? (
                  <Volume1 className="h-5 w-5" />
                ) : (
                  <Volume2 className="h-5 w-5" />
                )}
              </button>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  aria-label="Atur volume"
                  min={0}
                  max={1}
                  step={0.01}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  className="h-1.5 w-20 sm:w-28 cursor-pointer appearance-none rounded-full bg-zinc-700 accent-white"
                  style={{
                    background: `linear-gradient(to right, #ffffff ${(isMuted ? 0 : volume) * 100}%, #3f3f46 ${(isMuted ? 0 : volume) * 100}%)`,
                  }}
                />
                <span className="font-mono text-xs text-zinc-300 tabular-nums w-9">
                  {Math.round((isMuted ? 0 : volume) * 100)}%
                </span>
              </div>
              <span className="hidden md:inline font-mono text-xs text-zinc-300 tabular-nums ml-1">
                {preRollIndexLabel} · {preRollRemaining}d
              </span>
            </div>

            {preRollConfig.allowSkip ? (
              <button
                type="button"
                onClick={advanceStage}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-white/25 bg-black/75 px-4 py-2 text-xs sm:text-sm font-semibold text-white backdrop-blur-sm transition hover:border-white hover:bg-white hover:text-zinc-950"
              >
                <span>
                  {preRollIndex + 1 < enabledPreRolls.length
                    ? `Lanjut ke Video ${preRollIndex + 2}`
                    : 'Lewati ke Film'}
                </span>
                <SkipForward className="h-4 w-4" />
              </button>
            ) : (
              <span className="font-mono text-xs text-zinc-400 tabular-nums">
                Film dimulai dalam {preRollRemaining}d
              </span>
            )}
          </div>
        </div>
      ) : (
        <div
          className={`relative z-30 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-4 pb-5 pt-10 sm:px-8 transition-opacity duration-200 ${
            controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* Seek Scrubber */}
          <div className="mb-3 flex items-center gap-3">
            <span className="font-mono text-xs text-zinc-300 tabular-nums w-11">
              {formatTimecode(currentTime)}
            </span>
            <div className="relative flex flex-1 items-center">
              <input
                type="range"
                aria-label="Garis waktu video"
                min={0}
                max={totalDuration}
                step={0.5}
                value={currentTime}
                onChange={(e) => handleSeekInput(Number(e.target.value))}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-zinc-700 accent-[#e50914]"
                style={{
                  background: `linear-gradient(to right, #e50914 ${progressPct}%, #3f3f46 ${progressPct}%)`,
                }}
              />
            </div>
            <span className="font-mono text-xs text-zinc-400 tabular-nums w-11 text-right">
              {formatTimecode(totalDuration)}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Jeda' : 'Putar'}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-white transition hover:bg-white/10"
              >
                {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-white" />}
              </button>

              <button
                type="button"
                onClick={() => seekBy(-10)}
                aria-label="Mundur 10 detik"
                className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-200 transition hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => seekBy(10)}
                aria-label="Maju 10 detik"
                className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-200 transition hover:bg-white/10 hover:text-white"
              >
                <RotateCw className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-2 ml-1">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={isMuted || volume === 0 ? 'Aktifkan suara' : 'Bisukan suara'}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-200 transition hover:bg-white/10 hover:text-white"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="h-5 w-5" />
                  ) : volume < 0.5 ? (
                    <Volume1 className="h-5 w-5" />
                  ) : (
                    <Volume2 className="h-5 w-5" />
                  )}
                </button>
                <input
                  type="range"
                  aria-label="Volume"
                  min={0}
                  max={1}
                  step={0.01}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  className="h-1.5 w-16 sm:w-24 cursor-pointer appearance-none rounded-full bg-zinc-700 accent-white"
                  style={{
                    background: `linear-gradient(to right, #ffffff ${(isMuted ? 0 : volume) * 100}%, #3f3f46 ${(isMuted ? 0 : volume) * 100}%)`,
                  }}
                />
                <span className="hidden sm:inline font-mono text-xs text-zinc-300 tabular-nums w-9">
                  {Math.round((isMuted ? 0 : volume) * 100)}%
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {!isTrailerMode && nextEpisode && onChangeEpisode && (
                <button
                  type="button"
                  onClick={() => onChangeEpisode(nextEpisode.id)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25 whitespace-nowrap shrink-0"
                >
                  <SkipForward className="h-4 w-4" />
                  <span className="hidden sm:inline">Episode Berikutnya</span>
                  <span className="sm:hidden">Lanjut</span>
                </button>
              )}

              {!mainVideoBlobUrl && (
                <button
                  type="button"
                  onClick={cycleSubtitle}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10 whitespace-nowrap shrink-0"
                >
                  <Captions className="h-4 w-4" />
                  <span>
                    {subtitleLang === 'id' ? 'Sub: ID' : subtitleLang === 'en' ? 'Sub: EN' : 'Sub: Mati'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={cycleSpeed}
                className="min-h-[40px] rounded-lg px-2.5 py-1.5 font-mono text-xs font-medium text-zinc-200 transition hover:bg-white/10 tabular-nums"
              >
                {playbackRate}x
              </button>

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-200 transition hover:bg-white/10 hover:text-white"
              >
                {isFullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
