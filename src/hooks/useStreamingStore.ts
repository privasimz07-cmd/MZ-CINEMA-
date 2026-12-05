import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_PROFILES, INITIAL_MY_LIST, INITIAL_PROGRESS } from '../data/catalog';
import {
  Episode,
  GenreKey,
  MediaItem,
  MediaPreRollOverride,
  PreRollConfig,
  PreRollGlobalMode,
  PreRollSetupInput,
  PreRollSlot,
  Season,
  SiteSettings,
  UserProfile,
  WatchProgressEntry,
} from '../types/streaming';
import {
  deleteMediaBlob,
  formatDurationLabel,
  readVideoDuration,
  saveMediaBlob,
} from '../utils/mediaStorage';

const STORAGE_KEY = 'mz_cinema_state_v2';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  appName: 'MZ CINEMA',
  footerDescription:
    'Platform web & aplikasi streaming sinematik untuk film, serial, dan unggahan pribadi Anda.',
  copyrightText: '© 2026 MZ CINEMA Studio. Semua hak dilindungi.',
  accentColor: '#e50914',
  showBrandTextWithLogo: true,
  customPosterKeys: {},
  customTrailers: {},
  defaultQuality: '4K HDR',
  defaultSubtitle: 'id',
  showTop10: true,
};

const DEFAULT_PREROLL_CONFIG: PreRollConfig = {
  allowSkip: true,
  playbackMode: 'sequential',
  slots: [
    {
      id: 'slot-1',
      slot: 1,
      title: 'Video Bawaan 1 · Bumper MZ Cinema',
      enabled: true,
      hasCustomVideo: false,
      durationSeconds: 5,
      assetKey: 'mz_preroll_1',
    },
    {
      id: 'slot-2',
      slot: 2,
      title: 'Video Bawaan 2 · Pengumuman Tayangan',
      enabled: true,
      hasCustomVideo: false,
      durationSeconds: 5,
      assetKey: 'mz_preroll_2',
    },
  ],
  overridesByMedia: {},
};

interface PersistedState {
  activeProfileId: string;
  profiles: UserProfile[];
  myListByProfile: Record<string, string[]>;
  likedByProfile: Record<string, string[]>;
  progressByProfile: Record<string, Record<string, WatchProgressEntry>>;
  uploadedFilms: MediaItem[];
  preRollConfig: PreRollConfig;
  siteSettings: SiteSettings;
}

function loadInitialState(): PersistedState {
  if (typeof window === 'undefined') {
    return {
      activeProfileId: 'dewi',
      profiles: DEFAULT_PROFILES,
      myListByProfile: INITIAL_MY_LIST,
      likedByProfile: {},
      progressByProfile: INITIAL_PROGRESS,
      uploadedFilms: [],
      preRollConfig: DEFAULT_PREROLL_CONFIG,
      siteSettings: DEFAULT_SITE_SETTINGS,
    };
  }
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem('layar_streaming_state_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const rawPreRoll = parsed.preRollConfig || DEFAULT_PREROLL_CONFIG;
      const normalizedSlots = (rawPreRoll.slots || DEFAULT_PREROLL_CONFIG.slots).map(
        (s, idx) => ({
          ...s,
          id: s.id || `slot-${s.slot || idx + 1}`,
          slot: idx + 1,
        })
      );
      return {
        activeProfileId: parsed.activeProfileId || 'dewi',
        profiles:
          parsed.profiles && parsed.profiles.length > 0
            ? parsed.profiles
            : DEFAULT_PROFILES,
        myListByProfile: parsed.myListByProfile || INITIAL_MY_LIST,
        likedByProfile: parsed.likedByProfile || {},
        progressByProfile: parsed.progressByProfile || INITIAL_PROGRESS,
        uploadedFilms: parsed.uploadedFilms || [],
        preRollConfig: {
          allowSkip: rawPreRoll.allowSkip ?? true,
          playbackMode: rawPreRoll.playbackMode || 'sequential',
          slots: normalizedSlots,
          overridesByMedia: rawPreRoll.overridesByMedia || {},
        },
        siteSettings: {
          ...DEFAULT_SITE_SETTINGS,
          ...(parsed.siteSettings || {}),
          appName:
            !parsed.siteSettings?.appName || parsed.siteSettings.appName === 'MZ Cinema'
              ? 'MZ CINEMA'
              : parsed.siteSettings.appName,
          customPosterKeys: parsed.siteSettings?.customPosterKeys || {},
          customTrailers: parsed.siteSettings?.customTrailers || {},
        },
      };
    }
  } catch {
    // Fallback
  }
  return {
    activeProfileId: 'dewi',
    profiles: DEFAULT_PROFILES,
    myListByProfile: INITIAL_MY_LIST,
    likedByProfile: {},
    progressByProfile: INITIAL_PROGRESS,
    uploadedFilms: [],
    preRollConfig: DEFAULT_PREROLL_CONFIG,
    siteSettings: DEFAULT_SITE_SETTINGS,
  };
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MZ';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function useStreamingStore() {
  const [state, setState] = useState<PersistedState>(loadInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  // Sync browser document title with custom app name
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = `${state.siteSettings.appName || 'MZ CINEMA'} — Streaming Film & Serial`;
    }
  }, [state.siteSettings.appName]);

  const activeProfile: UserProfile =
    state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0];

  const myList = state.myListByProfile[activeProfile.id] || [];
  const likedList = state.likedByProfile[activeProfile.id] || [];
  const progressMap = state.progressByProfile[activeProfile.id] || {};

  const setActiveProfile = useCallback((profileId: string) => {
    setState((prev) => ({
      ...prev,
      activeProfileId: profileId,
    }));
  }, []);

  const updateProfile = useCallback(
    async (
      profileId: string,
      updates: { name?: string; accentColor?: string; isKids?: boolean; avatarFile?: File | null }
    ) => {
      let avatarKey: string | undefined;
      if (updates.avatarFile) {
        avatarKey = `mz_profile_avatar_${profileId}_${Date.now()}`;
        await saveMediaBlob(avatarKey, updates.avatarFile);
      }

      setState((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) => {
          if (p.id !== profileId) return p;
          const nextName = updates.name !== undefined ? updates.name.trim() || p.name : p.name;
          let nextAvatarKey = p.avatarAssetKey;
          if (updates.avatarFile === null) {
            if (p.avatarAssetKey) void deleteMediaBlob(p.avatarAssetKey);
            nextAvatarKey = undefined;
          } else if (avatarKey) {
            if (p.avatarAssetKey) void deleteMediaBlob(p.avatarAssetKey);
            nextAvatarKey = avatarKey;
          }
          return {
            ...p,
            name: nextName,
            initials: makeInitials(nextName),
            accentColor: updates.accentColor ?? p.accentColor,
            isKids: updates.isKids ?? p.isKids,
            avatarAssetKey: nextAvatarKey,
          };
        }),
      }));
    },
    []
  );

  const updateSiteSettings = useCallback((patch: Partial<SiteSettings>) => {
    setState((prev) => ({
      ...prev,
      siteSettings: {
        ...prev.siteSettings,
        ...patch,
      },
    }));
  }, []);

  const setBrandLogo = useCallback(async (file: File | null) => {
    if (!file) {
      setState((prev) => {
        if (prev.siteSettings.logoAssetKey) {
          void deleteMediaBlob(prev.siteSettings.logoAssetKey);
        }
        return {
          ...prev,
          siteSettings: {
            ...prev.siteSettings,
            logoAssetKey: undefined,
          },
        };
      });
      return;
    }

    const key = `mz_brand_logo_${Date.now()}`;
    await saveMediaBlob(key, file);
    setState((prev) => {
      if (prev.siteSettings.logoAssetKey) {
        void deleteMediaBlob(prev.siteSettings.logoAssetKey);
      }
      return {
        ...prev,
        siteSettings: {
          ...prev.siteSettings,
          logoAssetKey: key,
        },
      };
    });
  }, []);

  const setHeroImage = useCallback(async (file: File | null) => {
    if (!file) {
      setState((prev) => {
        if (prev.siteSettings.heroAssetKey) {
          void deleteMediaBlob(prev.siteSettings.heroAssetKey);
        }
        return {
          ...prev,
          siteSettings: {
            ...prev.siteSettings,
            heroAssetKey: undefined,
          },
        };
      });
      return;
    }

    const key = `mz_hero_backdrop_${Date.now()}`;
    await saveMediaBlob(key, file);
    setState((prev) => {
      if (prev.siteSettings.heroAssetKey) {
        void deleteMediaBlob(prev.siteSettings.heroAssetKey);
      }
      return {
        ...prev,
        siteSettings: {
          ...prev.siteSettings,
          heroAssetKey: key,
        },
      };
    });
  }, []);

  const setCustomPosterForMedia = useCallback(async (mediaId: string, file: File | null) => {
    if (!file) {
      setState((prev) => {
        const prevKey = prev.siteSettings.customPosterKeys[mediaId];
        if (prevKey) void deleteMediaBlob(prevKey);
        const nextKeys = { ...prev.siteSettings.customPosterKeys };
        delete nextKeys[mediaId];
        return {
          ...prev,
          siteSettings: {
            ...prev.siteSettings,
            customPosterKeys: nextKeys,
          },
        };
      });
      return;
    }

    const key = `mz_custom_poster_${mediaId}_${Date.now()}`;
    await saveMediaBlob(key, file);
    setState((prev) => {
      const prevKey = prev.siteSettings.customPosterKeys[mediaId];
      if (prevKey) void deleteMediaBlob(prevKey);
      return {
        ...prev,
        siteSettings: {
          ...prev.siteSettings,
          customPosterKeys: {
            ...prev.siteSettings.customPosterKeys,
            [mediaId]: key,
          },
        },
      };
    });
  }, []);

  const setCustomTrailerForMedia = useCallback(async (mediaId: string, file: File | null) => {
    if (!file) {
      setState((prev) => {
        const prevEntry = prev.siteSettings.customTrailers?.[mediaId];
        if (prevEntry?.assetKey) void deleteMediaBlob(prevEntry.assetKey);
        const nextTrailers = { ...(prev.siteSettings.customTrailers || {}) };
        delete nextTrailers[mediaId];
        return {
          ...prev,
          siteSettings: {
            ...prev.siteSettings,
            customTrailers: nextTrailers,
          },
        };
      });
      return;
    }

    const key = `mz_custom_trailer_${mediaId}_${Date.now()}`;
    await saveMediaBlob(key, file);
    const durSec = Math.max(1, Math.round(await readVideoDuration(file)));
    setState((prev) => {
      const prevEntry = prev.siteSettings.customTrailers?.[mediaId];
      if (prevEntry?.assetKey) void deleteMediaBlob(prevEntry.assetKey);
      return {
        ...prev,
        siteSettings: {
          ...prev.siteSettings,
          customTrailers: {
            ...(prev.siteSettings.customTrailers || {}),
            [mediaId]: { assetKey: key, durationSeconds: durSec },
          },
        },
      };
    });
  }, []);

  const resetAllSiteSettings = useCallback(async () => {
    setState((prev) => {
      if (prev.siteSettings.logoAssetKey) void deleteMediaBlob(prev.siteSettings.logoAssetKey);
      if (prev.siteSettings.heroAssetKey) void deleteMediaBlob(prev.siteSettings.heroAssetKey);
      Object.values(prev.siteSettings.customPosterKeys).forEach((k) => void deleteMediaBlob(k));
      Object.values(prev.siteSettings.customTrailers || {}).forEach((t) => {
        if (t?.assetKey) void deleteMediaBlob(t.assetKey);
      });
      return {
        ...prev,
        siteSettings: DEFAULT_SITE_SETTINGS,
      };
    });
  }, []);

  const toggleMyList = useCallback((mediaId: string) => {
    setState((prev) => {
      const pid = prev.activeProfileId;
      const current = prev.myListByProfile[pid] || [];
      const exists = current.includes(mediaId);
      const next = exists ? current.filter((id) => id !== mediaId) : [mediaId, ...current];
      return {
        ...prev,
        myListByProfile: {
          ...prev.myListByProfile,
          [pid]: next,
        },
      };
    });
  }, []);

  const toggleLike = useCallback((mediaId: string) => {
    setState((prev) => {
      const pid = prev.activeProfileId;
      const current = prev.likedByProfile[pid] || [];
      const exists = current.includes(mediaId);
      const next = exists ? current.filter((id) => id !== mediaId) : [mediaId, ...current];
      return {
        ...prev,
        likedByProfile: {
          ...prev.likedByProfile,
          [pid]: next,
        },
      };
    });
  }, []);

  const saveProgress = useCallback(
    (mediaId: string, currentTime: number, duration: number, episodeId?: string) => {
      setState((prev) => {
        const pid = prev.activeProfileId;
        const existingMap = prev.progressByProfile[pid] || {};
        return {
          ...prev,
          progressByProfile: {
            ...prev.progressByProfile,
            [pid]: {
              ...existingMap,
              [mediaId]: {
                mediaId,
                episodeId,
                currentTime,
                duration,
                updatedAt: Date.now(),
              },
            },
          },
        };
      });
    },
    []
  );

  const removeFromProgress = useCallback((mediaId: string) => {
    setState((prev) => {
      const pid = prev.activeProfileId;
      const existingMap = { ...(prev.progressByProfile[pid] || {}) };
      delete existingMap[mediaId];
      return {
        ...prev,
        progressByProfile: {
          ...prev.progressByProfile,
          [pid]: existingMap,
        },
      };
    });
  }, []);

  const addUploadedFilm = useCallback(
    async (
      item: MediaItem,
      videoFile: File,
      posterFile?: File,
      bannerFile?: File,
      preRollSetup?: PreRollSetupInput,
      trailerFile?: File
    ) => {
      const videoKey = `mz_film_video_${item.id}`;
      await saveMediaBlob(videoKey, videoFile);

      let trailerKey: string | undefined;
      let trailerDurationSec: number | undefined;
      if (trailerFile) {
        trailerKey = `mz_film_trailer_${item.id}`;
        await saveMediaBlob(trailerKey, trailerFile);
        trailerDurationSec = Math.max(1, Math.round(await readVideoDuration(trailerFile)));
      }

      let posterKey: string | undefined;
      if (posterFile) {
        posterKey = `mz_film_poster_${item.id}`;
        await saveMediaBlob(posterKey, posterFile);
      }

      let bannerKey: string | undefined;
      if (bannerFile) {
        bannerKey = `mz_film_banner_${item.id}`;
        await saveMediaBlob(bannerKey, bannerFile);
      }

      let mediaOverride: MediaPreRollOverride | undefined;
      if (preRollSetup && preRollSetup.mode !== 'global') {
        const customSlots: PreRollSlot[] = [];
        for (let i = 0; i < preRollSetup.customFiles.length; i++) {
          const f = preRollSetup.customFiles[i];
          const uid = `custom-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`;
          const assetKey = `mz_preroll_media_${item.id}_${uid}`;
          await saveMediaBlob(assetKey, f);
          const dur = Math.max(2, await readVideoDuration(f));
          customSlots.push({
            id: uid,
            slot: i + 1,
            title: f.name.replace(/\.[^/.]+$/, ''),
            enabled: true,
            hasCustomVideo: true,
            fileName: f.name,
            durationSeconds: dur,
            assetKey,
          });
        }
        mediaOverride = {
          mode: preRollSetup.mode,
          selectedSlotIds: preRollSetup.selectedSlotIds,
          customSlots,
        };
      }

      const newItem: MediaItem = {
        ...item,
        isUploaded: true,
        videoAssetKey: videoKey,
        trailerAssetKey: trailerKey,
        trailerDurationSeconds: trailerDurationSec ?? item.trailerDurationSeconds,
        posterAssetKey: posterKey,
        backdropAssetKey: bannerKey,
      };

      setState((prev) => ({
        ...prev,
        uploadedFilms: [newItem, ...prev.uploadedFilms],
        preRollConfig: mediaOverride
          ? {
              ...prev.preRollConfig,
              overridesByMedia: {
                ...(prev.preRollConfig.overridesByMedia || {}),
                [item.id]: mediaOverride,
              },
            }
          : prev.preRollConfig,
      }));
    },
    []
  );

  const deleteUploadedFilm = useCallback(async (mediaId: string) => {
    setState((prev) => {
      const target = prev.uploadedFilms.find((f) => f.id === mediaId);
      if (target?.videoAssetKey) void deleteMediaBlob(target.videoAssetKey);
      if (target?.trailerAssetKey) void deleteMediaBlob(target.trailerAssetKey);
      if (target?.posterAssetKey) void deleteMediaBlob(target.posterAssetKey);
      if (target?.backdropAssetKey) void deleteMediaBlob(target.backdropAssetKey);
      if (target?.seasons) {
        target.seasons.forEach((season) => {
          season.episodes.forEach((ep) => {
            if (ep.videoAssetKey) void deleteMediaBlob(ep.videoAssetKey);
            if (ep.posterAssetKey) void deleteMediaBlob(ep.posterAssetKey);
            if (ep.backdropAssetKey) void deleteMediaBlob(ep.backdropAssetKey);
          });
        });
      }

      const prevOverrides = { ...(prev.preRollConfig.overridesByMedia || {}) };
      const targetOverride = prevOverrides[mediaId];
      if (targetOverride?.customSlots) {
        targetOverride.customSlots.forEach((cs) => {
          if (cs.hasCustomVideo && cs.assetKey) {
            void deleteMediaBlob(cs.assetKey);
          }
        });
      }
      delete prevOverrides[mediaId];

      return {
        ...prev,
        uploadedFilms: prev.uploadedFilms.filter((f) => f.id !== mediaId),
        preRollConfig: {
          ...prev.preRollConfig,
          overridesByMedia: prevOverrides,
        },
        siteSettings:
          prev.siteSettings.featuredHeroId === mediaId
            ? { ...prev.siteSettings, featuredHeroId: undefined }
            : prev.siteSettings,
      };
    });
  }, []);

  const updateUploadedFilm = useCallback(
    async (
      mediaId: string,
      updates: {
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
    ) => {
      let newVideoKey: string | undefined;
      let newDurationSec: number | undefined;
      if (updates.videoFile) {
        newVideoKey = `mz_film_video_${mediaId}_${Date.now()}`;
        await saveMediaBlob(newVideoKey, updates.videoFile);
        newDurationSec = await readVideoDuration(updates.videoFile);
      }

      let newTrailerKey: string | undefined;
      let newTrailerDurationSec: number | undefined;
      if (updates.trailerFile) {
        newTrailerKey = `mz_film_trailer_${mediaId}_${Date.now()}`;
        await saveMediaBlob(newTrailerKey, updates.trailerFile);
        newTrailerDurationSec = Math.max(1, Math.round(await readVideoDuration(updates.trailerFile)));
      }

      let newPosterKey: string | undefined;
      if (updates.posterFile) {
        newPosterKey = `mz_film_poster_${mediaId}_${Date.now()}`;
        await saveMediaBlob(newPosterKey, updates.posterFile);
      }

      let newBannerKey: string | undefined;
      if (updates.bannerFile) {
        newBannerKey = `mz_film_banner_${mediaId}_${Date.now()}`;
        await saveMediaBlob(newBannerKey, updates.bannerFile);
      }

      setState((prev) => {
        const nextFilms = prev.uploadedFilms.map((film) => {
          if (film.id !== mediaId) return film;

          if (newVideoKey && film.videoAssetKey) {
            void deleteMediaBlob(film.videoAssetKey);
          }

          let resolvedTrailerKey = film.trailerAssetKey;
          let resolvedTrailerDuration = film.trailerDurationSeconds;
          if (updates.trailerFile === null) {
            if (film.trailerAssetKey) void deleteMediaBlob(film.trailerAssetKey);
            resolvedTrailerKey = undefined;
            resolvedTrailerDuration = undefined;
          } else if (newTrailerKey) {
            if (film.trailerAssetKey) void deleteMediaBlob(film.trailerAssetKey);
            resolvedTrailerKey = newTrailerKey;
            resolvedTrailerDuration = newTrailerDurationSec;
          } else if (updates.trailerDurationSeconds === null) {
            resolvedTrailerDuration = undefined;
          } else if (typeof updates.trailerDurationSeconds === 'number') {
            resolvedTrailerDuration = Math.max(1, Math.round(updates.trailerDurationSeconds));
          }

          let resolvedPosterKey = film.posterAssetKey;
          if (updates.posterFile === null) {
            if (film.posterAssetKey) void deleteMediaBlob(film.posterAssetKey);
            resolvedPosterKey = undefined;
          } else if (newPosterKey) {
            if (film.posterAssetKey) void deleteMediaBlob(film.posterAssetKey);
            resolvedPosterKey = newPosterKey;
          }

          let resolvedBannerKey = film.backdropAssetKey;
          if (updates.bannerFile === null) {
            if (film.backdropAssetKey) void deleteMediaBlob(film.backdropAssetKey);
            resolvedBannerKey = undefined;
          } else if (newBannerKey) {
            if (film.backdropAssetKey) void deleteMediaBlob(film.backdropAssetKey);
            resolvedBannerKey = newBannerKey;
          }

          const nextDuration = newDurationSec ? Math.max(5, newDurationSec) : film.durationSeconds;
          const parsedCast =
            updates.castText !== undefined
              ? updates.castText
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
              : film.cast;

          return {
            ...film,
            title: updates.title !== undefined ? updates.title.trim() || film.title : film.title,
            tagline: updates.tagline !== undefined ? updates.tagline.trim() : film.tagline,
            genres: updates.genre ? [updates.genre] : film.genres,
            year: updates.year !== undefined ? updates.year : film.year,
            maturity: updates.maturity !== undefined ? updates.maturity : film.maturity,
            quality: updates.quality !== undefined ? updates.quality : film.quality,
            director:
              updates.director !== undefined
                ? updates.director.trim() || 'Unggahan Studio'
                : film.director,
            productionHouse:
              updates.productionHouse !== undefined
                ? updates.productionHouse.trim() || 'MZ CINEMA Studio'
                : film.productionHouse,
            cast: parsedCast.length > 0 ? parsedCast : ['Koleksi Pribadi'],
            synopsis: updates.synopsis !== undefined ? updates.synopsis.trim() : film.synopsis,
            trending: updates.trending !== undefined ? updates.trending : film.trending,
            kidsFriendly:
              updates.kidsFriendly !== undefined
                ? updates.kidsFriendly
                : updates.maturity === 'SU'
                ? true
                : film.kidsFriendly,
            durationSeconds: nextDuration,
            durationLabel: newDurationSec ? formatDurationLabel(nextDuration) : film.durationLabel,
            videoAssetKey: newVideoKey || film.videoAssetKey,
            trailerAssetKey: resolvedTrailerKey,
            trailerDurationSeconds: resolvedTrailerDuration,
            posterAssetKey: resolvedPosterKey,
            backdropAssetKey: resolvedBannerKey,
          };
        });

        let nextFeaturedHeroId = prev.siteSettings.featuredHeroId;
        if (updates.isFeaturedHero === true) {
          nextFeaturedHeroId = mediaId;
        } else if (updates.isFeaturedHero === false && nextFeaturedHeroId === mediaId) {
          nextFeaturedHeroId = undefined;
        }

        return {
          ...prev,
          uploadedFilms: nextFilms,
          siteSettings: {
            ...prev.siteSettings,
            featuredHeroId: nextFeaturedHeroId,
          },
        };
      });
    },
    []
  );

  const addUploadedSeries = useCallback(
    async (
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
    ) => {
      let posterKey: string | undefined;
      if (posterFile) {
        posterKey = `mz_film_poster_${item.id}`;
        await saveMediaBlob(posterKey, posterFile);
      }

      let bannerKey: string | undefined;
      if (bannerFile) {
        bannerKey = `mz_film_banner_${item.id}`;
        await saveMediaBlob(bannerKey, bannerFile);
      }

      let trailerKey: string | undefined;
      let trailerDurationSec: number | undefined;
      if (trailerFile) {
        trailerKey = `mz_film_trailer_${item.id}`;
        await saveMediaBlob(trailerKey, trailerFile);
        trailerDurationSec = Math.max(1, Math.round(await readVideoDuration(trailerFile)));
      }

      const builtEpisodes: Episode[] = [];
      for (let i = 0; i < episodesInput.length; i++) {
        const epInput = episodesInput[i];
        const epKey = `mz_ep_video_${item.id}_${epInput.id}`;
        await saveMediaBlob(epKey, epInput.videoFile);
        const durSec = Math.max(5, await readVideoDuration(epInput.videoFile));

        let epPosterKey: string | undefined;
        if (epInput.posterFile) {
          epPosterKey = `mz_ep_poster_${item.id}_${epInput.id}`;
          await saveMediaBlob(epPosterKey, epInput.posterFile);
        }

        let epBannerKey: string | undefined;
        if (epInput.bannerFile) {
          epBannerKey = `mz_ep_banner_${item.id}_${epInput.id}`;
          await saveMediaBlob(epBannerKey, epInput.bannerFile);
        }

        builtEpisodes.push({
          id: epInput.id,
          number: i + 1,
          title: epInput.title.trim() || `Episode ${i + 1}`,
          durationMinutes: Math.max(1, Math.round(durSec / 60)),
          durationSeconds: durSec,
          synopsis:
            epInput.synopsis.trim() ||
            `Episode ${i + 1} dari serial ${item.title}.`,
          subtitles: [],
          videoAssetKey: epKey,
          posterAssetKey: epPosterKey,
          backdropAssetKey: epBannerKey,
        });
      }

      let mediaOverride: MediaPreRollOverride | undefined;
      if (preRollSetup && preRollSetup.mode !== 'global') {
        const customSlots: PreRollSlot[] = [];
        for (let i = 0; i < preRollSetup.customFiles.length; i++) {
          const f = preRollSetup.customFiles[i];
          const uid = `custom-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`;
          const assetKey = `mz_preroll_media_${item.id}_${uid}`;
          await saveMediaBlob(assetKey, f);
          const dur = Math.max(2, await readVideoDuration(f));
          customSlots.push({
            id: uid,
            slot: i + 1,
            title: f.name.replace(/\.[^/.]+$/, ''),
            enabled: true,
            hasCustomVideo: true,
            fileName: f.name,
            durationSeconds: dur,
            assetKey,
          });
        }
        mediaOverride = {
          mode: preRollSetup.mode,
          selectedSlotIds: preRollSetup.selectedSlotIds,
          customSlots,
        };
      }

      const firstEp = builtEpisodes[0];
      const seasons: Season[] = [
        {
          number: seasonNumber,
          label: seasonLabel.trim() || `Musim ${seasonNumber}`,
          episodes: builtEpisodes,
        },
      ];

      const newSeries: MediaItem = {
        ...item,
        kind: 'series',
        isUploaded: true,
        trailerAssetKey: trailerKey,
        trailerDurationSeconds: trailerDurationSec ?? item.trailerDurationSeconds,
        posterAssetKey: posterKey,
        backdropAssetKey: bannerKey,
        durationSeconds: firstEp?.durationSeconds || 120,
        durationLabel: `${seasons.length} Musim · ${builtEpisodes.length} Episode`,
        seasons,
      };

      setState((prev) => ({
        ...prev,
        uploadedFilms: [newSeries, ...prev.uploadedFilms],
        preRollConfig: mediaOverride
          ? {
              ...prev.preRollConfig,
              overridesByMedia: {
                ...(prev.preRollConfig.overridesByMedia || {}),
                [item.id]: mediaOverride,
              },
            }
          : prev.preRollConfig,
      }));
    },
    []
  );

  const addEpisodeToSeries = useCallback(
    async (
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
    ) => {
      const epId = `ep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const epKey = `mz_ep_video_${seriesId}_${epId}`;
      await saveMediaBlob(epKey, episodeData.videoFile);
      const durSec = Math.max(5, await readVideoDuration(episodeData.videoFile));

      let epPosterKey: string | undefined;
      if (episodeData.posterFile) {
        epPosterKey = `mz_ep_poster_${seriesId}_${epId}`;
        await saveMediaBlob(epPosterKey, episodeData.posterFile);
      }

      let epBannerKey: string | undefined;
      if (episodeData.bannerFile) {
        epBannerKey = `mz_ep_banner_${seriesId}_${epId}`;
        await saveMediaBlob(epBannerKey, episodeData.bannerFile);
      }

      setState((prev) => ({
        ...prev,
        uploadedFilms: prev.uploadedFilms.map((series) => {
          if (series.id !== seriesId) return series;
          const existingSeasons = series.seasons ? [...series.seasons] : [];
          const seasonIdx = existingSeasons.findIndex((s) => s.number === seasonNumber);

          if (seasonIdx >= 0) {
            const targetSeason = existingSeasons[seasonIdx];
            const nextNumber = targetSeason.episodes.length + 1;
            const newEp: Episode = {
              id: epId,
              number: nextNumber,
              title: episodeData.title.trim() || `Episode ${nextNumber}`,
              durationMinutes: Math.max(1, Math.round(durSec / 60)),
              durationSeconds: durSec,
              synopsis:
                episodeData.synopsis.trim() ||
                `Episode ${nextNumber} dari ${series.title}.`,
              subtitles: [],
              videoAssetKey: epKey,
              posterAssetKey: epPosterKey,
              backdropAssetKey: epBannerKey,
            };
            existingSeasons[seasonIdx] = {
              ...targetSeason,
              episodes: [...targetSeason.episodes, newEp],
            };
          } else {
            const newEp: Episode = {
              id: epId,
              number: 1,
              title: episodeData.title.trim() || 'Episode 1',
              durationMinutes: Math.max(1, Math.round(durSec / 60)),
              durationSeconds: durSec,
              synopsis:
                episodeData.synopsis.trim() ||
                `Episode 1 ${seasonLabel || `Musim ${seasonNumber}`} dari ${series.title}.`,
              subtitles: [],
              videoAssetKey: epKey,
              posterAssetKey: epPosterKey,
              backdropAssetKey: epBannerKey,
            };
            existingSeasons.push({
              number: seasonNumber,
              label: seasonLabel.trim() || `Musim ${seasonNumber}`,
              episodes: [newEp],
            });
            existingSeasons.sort((a, b) => a.number - b.number);
          }

          const totalEps = existingSeasons.reduce((acc, s) => acc + s.episodes.length, 0);
          return {
            ...series,
            seasons: existingSeasons,
            durationLabel: `${existingSeasons.length} Musim · ${totalEps} Episode`,
          };
        }),
      }));
    },
    []
  );

  const updateSeriesEpisode = useCallback(
    async (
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
    ) => {
      let newEpKey: string | undefined;
      let newDurSec: number | undefined;
      if (updates.videoFile) {
        newEpKey = `mz_ep_video_${seriesId}_${episodeId}_${Date.now()}`;
        await saveMediaBlob(newEpKey, updates.videoFile);
        newDurSec = Math.max(5, await readVideoDuration(updates.videoFile));
      }

      let newEpPosterKey: string | undefined;
      if (updates.posterFile) {
        newEpPosterKey = `mz_ep_poster_${seriesId}_${episodeId}_${Date.now()}`;
        await saveMediaBlob(newEpPosterKey, updates.posterFile);
      }

      let newEpBannerKey: string | undefined;
      if (updates.bannerFile) {
        newEpBannerKey = `mz_ep_banner_${seriesId}_${episodeId}_${Date.now()}`;
        await saveMediaBlob(newEpBannerKey, updates.bannerFile);
      }

      setState((prev) => ({
        ...prev,
        uploadedFilms: prev.uploadedFilms.map((series) => {
          if (series.id !== seriesId || !series.seasons) return series;
          const nextSeasons = series.seasons.map((season) => {
            if (season.number !== seasonNumber) return season;
            return {
              ...season,
              episodes: season.episodes.map((ep) => {
                if (ep.id !== episodeId) return ep;
                if (newEpKey && ep.videoAssetKey) {
                  void deleteMediaBlob(ep.videoAssetKey);
                }

                let resolvedPosterKey = ep.posterAssetKey;
                if (updates.posterFile === null) {
                  if (ep.posterAssetKey) void deleteMediaBlob(ep.posterAssetKey);
                  resolvedPosterKey = undefined;
                } else if (newEpPosterKey) {
                  if (ep.posterAssetKey) void deleteMediaBlob(ep.posterAssetKey);
                  resolvedPosterKey = newEpPosterKey;
                }

                let resolvedBannerKey = ep.backdropAssetKey;
                if (updates.bannerFile === null) {
                  if (ep.backdropAssetKey) void deleteMediaBlob(ep.backdropAssetKey);
                  resolvedBannerKey = undefined;
                } else if (newEpBannerKey) {
                  if (ep.backdropAssetKey) void deleteMediaBlob(ep.backdropAssetKey);
                  resolvedBannerKey = newEpBannerKey;
                }

                const durSec = newDurSec ?? ep.durationSeconds;
                return {
                  ...ep,
                  title: updates.title !== undefined ? updates.title.trim() || ep.title : ep.title,
                  synopsis:
                    updates.synopsis !== undefined ? updates.synopsis.trim() : ep.synopsis,
                  durationSeconds: durSec,
                  durationMinutes: Math.max(1, Math.round(durSec / 60)),
                  videoAssetKey: newEpKey || ep.videoAssetKey,
                  posterAssetKey: resolvedPosterKey,
                  backdropAssetKey: resolvedBannerKey,
                };
              }),
            };
          });
          return {
            ...series,
            seasons: nextSeasons,
          };
        }),
      }));
    },
    []
  );

  const deleteSeriesEpisode = useCallback(
    async (seriesId: string, seasonNumber: number, episodeId: string) => {
      setState((prev) => ({
        ...prev,
        uploadedFilms: prev.uploadedFilms.map((series) => {
          if (series.id !== seriesId || !series.seasons) return series;
          let nextSeasons = series.seasons.map((season) => {
            if (season.number !== seasonNumber) return season;
            const target = season.episodes.find((ep) => ep.id === episodeId);
            if (target?.videoAssetKey) void deleteMediaBlob(target.videoAssetKey);
            if (target?.posterAssetKey) void deleteMediaBlob(target.posterAssetKey);
            if (target?.backdropAssetKey) void deleteMediaBlob(target.backdropAssetKey);
            const remaining = season.episodes
              .filter((ep) => ep.id !== episodeId)
              .map((ep, idx) => ({ ...ep, number: idx + 1 }));
            return { ...season, episodes: remaining };
          });

          if (nextSeasons.length > 1) {
            nextSeasons = nextSeasons.filter((s) => s.episodes.length > 0);
          }

          const totalEps = nextSeasons.reduce((acc, s) => acc + s.episodes.length, 0);
          return {
            ...series,
            seasons: nextSeasons,
            durationLabel: `${nextSeasons.length} Musim · ${totalEps} Episode`,
          };
        }),
      }));
    },
    []
  );

  const moveSeriesEpisode = useCallback(
    (seriesId: string, seasonNumber: number, episodeId: string, direction: 'up' | 'down') => {
      setState((prev) => ({
        ...prev,
        uploadedFilms: prev.uploadedFilms.map((series) => {
          if (series.id !== seriesId || !series.seasons) return series;
          return {
            ...series,
            seasons: series.seasons.map((season) => {
              if (season.number !== seasonNumber) return season;
              const idx = season.episodes.findIndex((ep) => ep.id === episodeId);
              if (idx < 0) return season;
              const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
              if (swapIdx < 0 || swapIdx >= season.episodes.length) return season;
              const reordered = [...season.episodes];
              const temp = reordered[idx];
              reordered[idx] = reordered[swapIdx];
              reordered[swapIdx] = temp;
              return {
                ...season,
                episodes: reordered.map((ep, i) => ({ ...ep, number: i + 1 })),
              };
            }),
          };
        }),
      }));
    },
    []
  );

  const updatePreRollVideo = useCallback(
    async (slotId: string, file: File, customTitle?: string) => {
      const dur = await readVideoDuration(file);
      const nextAssetKey = `mz_preroll_${slotId}_${Date.now()}`;
      await saveMediaBlob(nextAssetKey, file);

      setState((prev) => {
        const nextSlots = prev.preRollConfig.slots.map((s) => {
          if (s.id !== slotId) return s;
          if (s.hasCustomVideo && s.assetKey) {
            void deleteMediaBlob(s.assetKey);
          }
          return {
            ...s,
            title: customTitle?.trim() || file.name.replace(/\.[^/.]+$/, ''),
            enabled: true,
            hasCustomVideo: true,
            fileName: file.name,
            durationSeconds: Math.max(2, dur),
            assetKey: nextAssetKey,
          };
        });

        return {
          ...prev,
          preRollConfig: {
            ...prev.preRollConfig,
            slots: nextSlots,
          },
        };
      });
    },
    []
  );

  const addPreRollSlot = useCallback(async (file?: File, customTitle?: string) => {
    const uniqueId = `slot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const assetKey = `mz_preroll_${uniqueId}`;
    let dur = 5;
    let hasCustom = false;
    let fileName: string | undefined;

    if (file) {
      await saveMediaBlob(assetKey, file);
      dur = Math.max(2, await readVideoDuration(file));
      hasCustom = true;
      fileName = file.name;
    }

    setState((prev) => {
      const nextSlotNum = prev.preRollConfig.slots.length + 1;
      const newSlot = {
        id: uniqueId,
        slot: nextSlotNum,
        title:
          customTitle?.trim() ||
          (file ? file.name.replace(/\.[^/.]+$/, '') : `Video Pembuka ${nextSlotNum}`),
        enabled: true,
        hasCustomVideo: hasCustom,
        fileName,
        durationSeconds: dur,
        assetKey,
      };

      return {
        ...prev,
        preRollConfig: {
          ...prev.preRollConfig,
          slots: [...prev.preRollConfig.slots, newSlot],
        },
      };
    });
  }, []);

  const updatePreRollSlotTitle = useCallback((slotId: string, title: string) => {
    setState((prev) => ({
      ...prev,
      preRollConfig: {
        ...prev.preRollConfig,
        slots: prev.preRollConfig.slots.map((s) =>
          s.id === slotId ? { ...s, title } : s
        ),
      },
    }));
  }, []);

  const resetPreRollSlot = useCallback(async (slotId: string) => {
    setState((prev) => {
      const nextSlots = prev.preRollConfig.slots.map((s) => {
        if (s.id !== slotId) return s;
        if (s.hasCustomVideo && s.assetKey) {
          void deleteMediaBlob(s.assetKey);
        }
        const defaultMatch = DEFAULT_PREROLL_CONFIG.slots.find((d) => d.id === slotId);
        return {
          ...s,
          title: defaultMatch?.title || `Video Bawaan ${s.slot} · Bumper MZ Cinema`,
          hasCustomVideo: false,
          fileName: undefined,
          durationSeconds: 5,
        };
      });

      return {
        ...prev,
        preRollConfig: {
          ...prev.preRollConfig,
          slots: nextSlots,
        },
      };
    });
  }, []);

  const deletePreRollSlot = useCallback(async (slotId: string) => {
    setState((prev) => {
      const target = prev.preRollConfig.slots.find((s) => s.id === slotId);
      if (target?.hasCustomVideo && target.assetKey) {
        void deleteMediaBlob(target.assetKey);
      }
      const nextSlots = prev.preRollConfig.slots
        .filter((s) => s.id !== slotId)
        .map((s, idx) => ({ ...s, slot: idx + 1 }));

      const nextOverrides: Record<string, MediaPreRollOverride> = {};
      Object.entries(prev.preRollConfig.overridesByMedia || {}).forEach(([mediaId, ov]) => {
        nextOverrides[mediaId] = {
          ...ov,
          selectedSlotIds: ov.selectedSlotIds.filter((id) => id !== slotId),
        };
      });

      return {
        ...prev,
        preRollConfig: {
          ...prev.preRollConfig,
          slots: nextSlots,
          overridesByMedia: nextOverrides,
        },
      };
    });
  }, []);

  const movePreRollSlot = useCallback((slotId: string, direction: 'up' | 'down') => {
    setState((prev) => {
      const slots = [...prev.preRollConfig.slots];
      const idx = slots.findIndex((s) => s.id === slotId);
      if (idx < 0) return prev;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= slots.length) return prev;
      const temp = slots[idx];
      slots[idx] = slots[swapIdx];
      slots[swapIdx] = temp;
      return {
        ...prev,
        preRollConfig: {
          ...prev.preRollConfig,
          slots: slots.map((s, i) => ({ ...s, slot: i + 1 })),
        },
      };
    });
  }, []);

  const togglePreRollEnabled = useCallback((slotId: string) => {
    setState((prev) => {
      const nextSlots = prev.preRollConfig.slots.map((s) =>
        s.id === slotId ? { ...s, enabled: !s.enabled } : s
      );

      return {
        ...prev,
        preRollConfig: {
          ...prev.preRollConfig,
          slots: nextSlots,
        },
      };
    });
  }, []);

  const setPreRollAllowSkip = useCallback((allowSkip: boolean) => {
    setState((prev) => ({
      ...prev,
      preRollConfig: {
        ...prev.preRollConfig,
        allowSkip,
      },
    }));
  }, []);

  const setPreRollPlaybackMode = useCallback((playbackMode: PreRollGlobalMode) => {
    setState((prev) => ({
      ...prev,
      preRollConfig: {
        ...prev.preRollConfig,
        playbackMode,
      },
    }));
  }, []);

  const setMediaPreRollMode = useCallback(
    (mediaId: string, mode: 'global' | 'custom' | 'none') => {
      setState((prev) => {
        const existingOverrides = { ...(prev.preRollConfig.overridesByMedia || {}) };
        const current = existingOverrides[mediaId];

        if (mode === 'global') {
          if (current?.customSlots) {
            current.customSlots.forEach((cs) => {
              if (cs.hasCustomVideo && cs.assetKey) {
                void deleteMediaBlob(cs.assetKey);
              }
            });
          }
          delete existingOverrides[mediaId];
        } else {
          existingOverrides[mediaId] = {
            mode,
            selectedSlotIds: current?.selectedSlotIds || [],
            customSlots: current?.customSlots || [],
          };
        }

        return {
          ...prev,
          preRollConfig: {
            ...prev.preRollConfig,
            overridesByMedia: existingOverrides,
          },
        };
      });
    },
    []
  );

  const toggleMediaPreRollGlobalSlot = useCallback((mediaId: string, slotId: string) => {
    setState((prev) => {
      const existingOverrides = { ...(prev.preRollConfig.overridesByMedia || {}) };
      const current: MediaPreRollOverride = existingOverrides[mediaId] || {
        mode: 'custom',
        selectedSlotIds: [],
        customSlots: [],
      };
      const exists = current.selectedSlotIds.includes(slotId);
      const nextSlotIds = exists
        ? current.selectedSlotIds.filter((id) => id !== slotId)
        : [...current.selectedSlotIds, slotId];

      existingOverrides[mediaId] = {
        ...current,
        mode: 'custom',
        selectedSlotIds: nextSlotIds,
      };

      return {
        ...prev,
        preRollConfig: {
          ...prev.preRollConfig,
          overridesByMedia: existingOverrides,
        },
      };
    });
  }, []);

  const addMediaCustomPreRoll = useCallback(
    async (mediaId: string, file: File, customTitle?: string) => {
      const dur = Math.max(2, await readVideoDuration(file));
      const uniqueId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const assetKey = `mz_preroll_media_${mediaId}_${uniqueId}`;
      await saveMediaBlob(assetKey, file);

      setState((prev) => {
        const existingOverrides = { ...(prev.preRollConfig.overridesByMedia || {}) };
        const current: MediaPreRollOverride = existingOverrides[mediaId] || {
          mode: 'custom',
          selectedSlotIds: [],
          customSlots: [],
        };
        const nextNum = current.customSlots.length + 1;
        const newSlot: PreRollSlot = {
          id: uniqueId,
          slot: nextNum,
          title: customTitle?.trim() || file.name.replace(/\.[^/.]+$/, ''),
          enabled: true,
          hasCustomVideo: true,
          fileName: file.name,
          durationSeconds: dur,
          assetKey,
        };

        existingOverrides[mediaId] = {
          ...current,
          mode: 'custom',
          customSlots: [...current.customSlots, newSlot],
        };

        return {
          ...prev,
          preRollConfig: {
            ...prev.preRollConfig,
            overridesByMedia: existingOverrides,
          },
        };
      });
    },
    []
  );

  const updateMediaCustomPreRoll = useCallback(
    async (mediaId: string, slotId: string, file: File) => {
      const dur = Math.max(2, await readVideoDuration(file));
      const nextAssetKey = `mz_preroll_media_${mediaId}_${slotId}_${Date.now()}`;
      await saveMediaBlob(nextAssetKey, file);

      setState((prev) => {
        const existingOverrides = { ...(prev.preRollConfig.overridesByMedia || {}) };
        const current = existingOverrides[mediaId];
        if (!current) return prev;

        existingOverrides[mediaId] = {
          ...current,
          customSlots: current.customSlots.map((cs) => {
            if (cs.id !== slotId) return cs;
            if (cs.hasCustomVideo && cs.assetKey) {
              void deleteMediaBlob(cs.assetKey);
            }
            return {
              ...cs,
              title: file.name.replace(/\.[^/.]+$/, ''),
              fileName: file.name,
              durationSeconds: dur,
              assetKey: nextAssetKey,
            };
          }),
        };

        return {
          ...prev,
          preRollConfig: {
            ...prev.preRollConfig,
            overridesByMedia: existingOverrides,
          },
        };
      });
    },
    []
  );

  const updateMediaCustomPreRollTitle = useCallback(
    (mediaId: string, slotId: string, title: string) => {
      setState((prev) => {
        const existingOverrides = { ...(prev.preRollConfig.overridesByMedia || {}) };
        const current = existingOverrides[mediaId];
        if (!current) return prev;
        existingOverrides[mediaId] = {
          ...current,
          customSlots: current.customSlots.map((cs) =>
            cs.id === slotId ? { ...cs, title } : cs
          ),
        };
        return {
          ...prev,
          preRollConfig: {
            ...prev.preRollConfig,
            overridesByMedia: existingOverrides,
          },
        };
      });
    },
    []
  );

  const toggleMediaCustomPreRollEnabled = useCallback((mediaId: string, slotId: string) => {
    setState((prev) => {
      const existingOverrides = { ...(prev.preRollConfig.overridesByMedia || {}) };
      const current = existingOverrides[mediaId];
      if (!current) return prev;
      existingOverrides[mediaId] = {
        ...current,
        customSlots: current.customSlots.map((cs) =>
          cs.id === slotId ? { ...cs, enabled: !cs.enabled } : cs
        ),
      };
      return {
        ...prev,
        preRollConfig: {
          ...prev.preRollConfig,
          overridesByMedia: existingOverrides,
        },
      };
    });
  }, []);

  const deleteMediaCustomPreRoll = useCallback(async (mediaId: string, slotId: string) => {
    setState((prev) => {
      const existingOverrides = { ...(prev.preRollConfig.overridesByMedia || {}) };
      const current = existingOverrides[mediaId];
      if (!current) return prev;
      const target = current.customSlots.find((cs) => cs.id === slotId);
      if (target?.hasCustomVideo && target.assetKey) {
        void deleteMediaBlob(target.assetKey);
      }
      existingOverrides[mediaId] = {
        ...current,
        customSlots: current.customSlots
          .filter((cs) => cs.id !== slotId)
          .map((cs, idx) => ({ ...cs, slot: idx + 1 })),
      };
      return {
        ...prev,
        preRollConfig: {
          ...prev.preRollConfig,
          overridesByMedia: existingOverrides,
        },
      };
    });
  }, []);

  return {
    profiles: state.profiles,
    activeProfile,
    setActiveProfile,
    updateProfile,
    siteSettings: state.siteSettings,
    updateSiteSettings,
    setBrandLogo,
    setHeroImage,
    setCustomPosterForMedia,
    setCustomTrailerForMedia,
    resetAllSiteSettings,
    myList,
    likedList,
    progressMap,
    uploadedFilms: state.uploadedFilms,
    preRollConfig: state.preRollConfig,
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
  };
}
