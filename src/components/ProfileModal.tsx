import React, { useEffect, useState } from 'react';
import {
  Check,
  Film,
  Image as ImageIcon,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Upload,
  User,
  X,
} from 'lucide-react';
import { MediaItem, SiteSettings, UserProfile } from '../types/streaming';
import { getMediaBlobUrl } from '../utils/mediaStorage';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileModalProps {
  profiles: UserProfile[];
  activeProfile: UserProfile;
  siteSettings: SiteSettings;
  catalogItems: MediaItem[];
  onSelectProfile: (profileId: string) => void;
  onUpdateProfile: (
    profileId: string,
    updates: { name?: string; accentColor?: string; isKids?: boolean; avatarFile?: File | null }
  ) => Promise<void>;
  onUpdateSiteSettings: (patch: Partial<SiteSettings>) => void;
  onSetBrandLogo: (file: File | null) => Promise<void>;
  onSetHeroImage: (file: File | null) => Promise<void>;
  onSetCustomPoster: (mediaId: string, file: File | null) => Promise<void>;
  onSetCustomTrailer: (mediaId: string, file: File | null) => Promise<void>;
  onResetAllSettings: () => Promise<void>;
  onOpenStudio: () => void;
  onClose: () => void;
}

const ACCENT_PRESETS = ['#e50914', '#f59e0b', '#10b981', '#2563eb', '#8b5cf6', '#ec4899'];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profiles,
  activeProfile,
  siteSettings,
  catalogItems,
  onSelectProfile,
  onUpdateProfile,
  onUpdateSiteSettings,
  onSetBrandLogo,
  onSetHeroImage,
  onSetCustomPoster,
  onSetCustomTrailer,
  onResetAllSettings,
  onOpenStudio,
  onClose,
}) => {
  const [tab, setTab] = useState<'profiles' | 'brand' | 'media'>('profiles');
  const [editingName, setEditingName] = useState(activeProfile.name);
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>(catalogItems[0]?.id || '');

  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [heroPreviewUrl, setHeroPreviewUrl] = useState<string | null>(null);
  const [avatarPreviews, setAvatarPreviews] = useState<Record<string, string>>({});

  useEffect(() => {
    setEditingName(activeProfile.name);
  }, [activeProfile.id, activeProfile.name]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    let urlToRevoke: string | null = null;
    if (siteSettings.logoAssetKey) {
      void getMediaBlobUrl(siteSettings.logoAssetKey).then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        urlToRevoke = url;
        setLogoPreviewUrl(url);
      });
    } else {
      setLogoPreviewUrl(null);
    }
    return () => {
      active = false;
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
    };
  }, [siteSettings.logoAssetKey]);

  useEffect(() => {
    let active = true;
    let urlToRevoke: string | null = null;
    if (siteSettings.heroAssetKey) {
      void getMediaBlobUrl(siteSettings.heroAssetKey).then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        urlToRevoke = url;
        setHeroPreviewUrl(url);
      });
    } else {
      setHeroPreviewUrl(null);
    }
    return () => {
      active = false;
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
    };
  }, [siteSettings.heroAssetKey]);

  useEffect(() => {
    let active = true;
    const created: string[] = [];
    void Promise.all(
      profiles.map(async (p) => {
        if (!p.avatarAssetKey) return [p.id, ''] as const;
        const url = await getMediaBlobUrl(p.avatarAssetKey);
        if (url) created.push(url);
        return [p.id, url || ''] as const;
      })
    ).then((entries) => {
      if (!active) {
        created.forEach((u) => URL.revokeObjectURL(u));
        return;
      }
      const next: Record<string, string> = {};
      entries.forEach(([id, u]) => {
        if (u) next[id] = u;
      });
      setAvatarPreviews(next);
    });
    return () => {
      active = false;
      created.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [profiles]);

  const handleSaveProfileName = (e: React.FormEvent) => {
    e.preventDefault();
    void onUpdateProfile(activeProfile.id, { name: editingName });
  };

  const hasCustomPosterForSelected = Boolean(
    selectedCatalogId && siteSettings.customPosterKeys[selectedCatalogId]
  );
  const customTrailerForSelected = selectedCatalogId
    ? siteSettings.customTrailers?.[selectedCatalogId]
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={onClose}
    >
      <div className="flex min-h-full items-start justify-center p-0 sm:p-6 md:p-10">
        <div
          className="relative w-full max-w-2xl overflow-hidden bg-zinc-950 sm:rounded-2xl border border-zinc-800 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-zinc-800/80 px-5 py-5 sm:px-7">
            <div>
              <h2 id="profile-modal-title" className="font-display text-3xl font-bold text-white">
                Profil & Pengaturan
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Ubah profil penonton, logo, nama aplikasi, gambar latar, dan preferensi pemutar.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pengaturan"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-900 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Tabs */}
          <div className="border-b border-zinc-800/80 px-5 py-3 sm:px-7">
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setTab('profiles')}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition whitespace-nowrap shrink-0 ${
                  tab === 'profiles'
                    ? 'bg-white text-zinc-950 font-semibold'
                    : 'bg-zinc-900/90 text-zinc-300 hover:bg-zinc-800 hover:text-white'
                }`}
              >
                <User className="h-4 w-4" />
                <span>Profil & Avatar</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('brand')}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition whitespace-nowrap shrink-0 ${
                  tab === 'brand'
                    ? 'bg-white text-zinc-950 font-semibold'
                    : 'bg-zinc-900/90 text-zinc-300 hover:bg-zinc-800 hover:text-white'
                }`}
              >
                <Palette className="h-4 w-4" />
                <span>Logo & Nama</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('media')}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition whitespace-nowrap shrink-0 ${
                  tab === 'media'
                    ? 'bg-white text-zinc-950 font-semibold'
                    : 'bg-zinc-900/90 text-zinc-300 hover:bg-zinc-800 hover:text-white'
                }`}
              >
                <ImageIcon className="h-4 w-4" />
                <span>Gambar & Lainnya</span>
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-5 sm:p-7 space-y-6">
            {tab === 'profiles' && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  {profiles.map((profile) => {
                    const isSelected = profile.id === activeProfile.id;
                    const avatarImg = avatarPreviews[profile.id];
                    return (
                      <button
                        key={profile.id}
                        type="button"
                        onClick={() => onSelectProfile(profile.id)}
                        className={`group flex flex-col items-center rounded-xl border p-4 transition ${
                          isSelected
                            ? 'border-white bg-zinc-900'
                            : 'border-zinc-800/90 bg-zinc-900/40 hover:border-zinc-600 hover:bg-zinc-900'
                        }`}
                      >
                        <div
                          className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl text-xl font-bold text-white shadow-md transition-transform group-hover:scale-105"
                          style={{ backgroundColor: profile.accentColor }}
                        >
                          {avatarImg ? (
                            <img
                              src={avatarImg}
                              alt={profile.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            profile.initials
                          )}
                          {isSelected && (
                            <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-zinc-950 shadow">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <span className="mt-3 truncate max-w-full text-sm font-semibold text-white">
                          {profile.name}
                        </span>
                        <span className="mt-0.5 text-xs text-zinc-400">
                          {profile.isKids ? 'Mode Anak' : 'Dewasa'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Edit active profile */}
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white">
                      Ubah Profil Aktif ({activeProfile.name})
                    </h3>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                      <input
                        type="checkbox"
                        checked={activeProfile.isKids}
                        onChange={(e) =>
                          void onUpdateProfile(activeProfile.id, { isKids: e.target.checked })
                        }
                        className="h-4 w-4 accent-[#e50914]"
                      />
                      <span>Mode Anak</span>
                    </label>
                  </div>

                  <form onSubmit={handleSaveProfileName} className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onBlur={() => void onUpdateProfile(activeProfile.id, { name: editingName })}
                      placeholder="Nama profil"
                      aria-label="Nama profil"
                      className="h-10 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="min-h-[40px] rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 whitespace-nowrap shrink-0"
                    >
                      Simpan Nama
                    </button>
                  </form>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-zinc-400">Warna:</span>
                      {ACCENT_PRESETS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() =>
                            void onUpdateProfile(activeProfile.id, { accentColor: color })
                          }
                          aria-label={`Pilih warna ${color}`}
                          className={`h-6 w-6 rounded-full border-2 transition ${
                            activeProfile.accentColor === color
                              ? 'border-white scale-110'
                              : 'border-transparent opacity-75 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:border-zinc-500">
                        <Upload className="h-3.5 w-3.5" />
                        <span>Foto Avatar</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void onUpdateProfile(activeProfile.id, { avatarFile: file });
                            e.target.value = '';
                          }}
                          className="sr-only"
                        />
                      </label>
                      {activeProfile.avatarAssetKey && (
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateProfile(activeProfile.id, { avatarFile: null })
                          }
                          className="min-h-[38px] rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:border-zinc-600 hover:text-white"
                        >
                          Hapus Foto
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-4 border-t border-zinc-800/80 pt-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <Film className="h-5 w-5 shrink-0 text-[#e50914] mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold text-white">Studio & Unggah Video</p>
                        <p className="text-xs text-zinc-400">
                          Unggah film Anda sendiri dan atur 2 video pembuka sebelum menonton.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenStudio();
                      }}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 whitespace-nowrap shrink-0"
                    >
                      Buka Studio
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-zinc-800/60 pt-4">
                    <div className="flex items-start gap-3">
                      <Smartphone className="h-5 w-5 shrink-0 text-[#e50914] mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold text-white">
                          Aplikasi {siteSettings.appName}
                        </p>
                        <p className="text-xs text-zinc-400">
                          Pasang di layar utama untuk akses cepat dan mode layar penuh.
                        </p>
                      </div>
                    </div>
                    <PWAInstallButton compact appName={siteSettings.appName} />
                  </div>
                </div>
              </>
            )}

            {tab === 'brand' && (
              <div className="space-y-5">
                <div>
                  <label htmlFor="site-app-name" className="block text-xs font-medium text-zinc-300">
                    Nama Website / Aplikasi
                  </label>
                  <input
                    id="site-app-name"
                    type="text"
                    value={siteSettings.appName}
                    onChange={(e) => onUpdateSiteSettings({ appName: e.target.value })}
                    placeholder="MZ CINEMA"
                    className="mt-1.5 h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                  />
                </div>

                {/* Custom Logo Upload */}
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-white">Logo Aplikasi</p>
                      <p className="text-xs text-zinc-400">
                        Unggah gambar logo (PNG transparan, SVG, atau JPG) untuk bilah atas.
                      </p>
                    </div>
                    {logoPreviewUrl && (
                      <div className="flex h-12 max-w-[140px] items-center justify-center rounded-lg border border-zinc-800 bg-black px-3">
                        <img
                          src={logoPreviewUrl}
                          alt="Logo pratinjau"
                          className="max-h-8 w-auto object-contain"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{logoPreviewUrl ? 'Ganti Logo' : 'Unggah Logo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void onSetBrandLogo(file);
                          e.target.value = '';
                        }}
                        className="sr-only"
                      />
                    </label>

                    {logoPreviewUrl && (
                      <>
                        <button
                          type="button"
                          onClick={() => void onSetBrandLogo(null)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-500 hover:text-white"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Pakai Teks Saja</span>
                        </button>

                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300 ml-auto">
                          <input
                            type="checkbox"
                            checked={siteSettings.showBrandTextWithLogo}
                            onChange={(e) =>
                              onUpdateSiteSettings({ showBrandTextWithLogo: e.target.checked })
                            }
                            className="h-4 w-4 accent-[#e50914]"
                          />
                          <span>Tampilkan nama di samping logo</span>
                        </label>
                      </>
                    )}
                  </div>
                </div>

                {/* Accent Color */}
                <div>
                  <label className="block text-xs font-medium text-zinc-300">
                    Warna Aksen Utama
                  </label>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    {ACCENT_PRESETS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => onUpdateSiteSettings({ accentColor: color })}
                        aria-label={`Warna aksen ${color}`}
                        className={`h-8 w-8 rounded-full border-2 transition ${
                          siteSettings.accentColor === color
                            ? 'border-white scale-110'
                            : 'border-transparent opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                    <label className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 cursor-pointer">
                      <input
                        type="color"
                        value={siteSettings.accentColor}
                        onChange={(e) => onUpdateSiteSettings({ accentColor: e.target.value })}
                        className="h-5 w-5 cursor-pointer bg-transparent border-0 p-0"
                      />
                      <span className="font-mono">{siteSettings.accentColor}</span>
                    </label>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="site-footer-desc" className="block text-xs font-medium text-zinc-300">
                      Deskripsi Footer
                    </label>
                    <input
                      id="site-footer-desc"
                      type="text"
                      value={siteSettings.footerDescription}
                      onChange={(e) =>
                        onUpdateSiteSettings({ footerDescription: e.target.value })
                      }
                      className="mt-1.5 h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="site-copyright" className="block text-xs font-medium text-zinc-300">
                      Teks Hak Cipta
                    </label>
                    <input
                      id="site-copyright"
                      type="text"
                      value={siteSettings.copyrightText}
                      onChange={(e) => onUpdateSiteSettings({ copyrightText: e.target.value })}
                      className="mt-1.5 h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {tab === 'media' && (
              <div className="space-y-6">
                {/* Custom Hero Banner Image & Featured Selection */}
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Banner Utama (Hero)</h3>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      Pilih film sorotan utama atau unggah gambar latar layar lebar Anda sendiri.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="hero-featured-select" className="block text-xs font-medium text-zinc-300">
                      Film / Serial di Banner Utama
                    </label>
                    <select
                      id="hero-featured-select"
                      value={siteSettings.featuredHeroId || ''}
                      onChange={(e) =>
                        onUpdateSiteSettings({
                          featuredHeroId: e.target.value || undefined,
                        })
                      }
                      className="mt-1.5 h-10 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                    >
                      <option value="">Bawaan (Otomatis)</option>
                      {catalogItems.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title} ({item.kind === 'series' ? 'Serial' : 'Film'})
                        </option>
                      ))}
                    </select>
                  </div>

                  {heroPreviewUrl && (
                    <div className="overflow-hidden rounded-lg border border-zinc-800">
                      <img
                        src={heroPreviewUrl}
                        alt="Pratinjau gambar hero"
                        className="aspect-video w-full object-cover"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{heroPreviewUrl ? 'Ganti Gambar Hero' : 'Unggah Gambar Hero'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void onSetHeroImage(file);
                          e.target.value = '';
                        }}
                        className="sr-only"
                      />
                    </label>

                    {heroPreviewUrl && (
                      <button
                        type="button"
                        onClick={() => void onSetHeroImage(null)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-500 hover:text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset Gambar Hero</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Replace Poster for any Catalog Title */}
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Ganti Poster Katalog</h3>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      Pilih judul film atau serial lalu unggah gambar poster baru.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <select
                      aria-label="Pilih judul untuk ganti poster"
                      value={selectedCatalogId}
                      onChange={(e) => setSelectedCatalogId(e.target.value)}
                      className="h-10 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                    >
                      {catalogItems.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </select>

                    <label className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 whitespace-nowrap shrink-0">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Unggah Poster</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file && selectedCatalogId) {
                            void onSetCustomPoster(selectedCatalogId, file);
                          }
                          e.target.value = '';
                        }}
                        className="sr-only"
                      />
                    </label>

                    {hasCustomPosterForSelected && (
                      <button
                        type="button"
                        onClick={() => void onSetCustomPoster(selectedCatalogId, null)}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-500 hover:text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Upload Custom Trailer for any Catalog Title */}
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-white">Trailer Film / Serial Katalog</h3>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        Unggah video trailer untuk judul yang dipilih; durasi tombol trailer otomatis menyesuaikan panjang video.
                      </p>
                    </div>
                    {customTrailerForSelected && (
                      <span className="rounded bg-zinc-800 px-2.5 py-1 font-mono text-xs text-emerald-400 tabular-nums">
                        Durasi: {String(Math.floor(customTrailerForSelected.durationSeconds / 60)).padStart(2, '0')}:
                        {String(customTrailerForSelected.durationSeconds % 60).padStart(2, '0')}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <select
                      aria-label="Pilih judul untuk unggah trailer"
                      value={selectedCatalogId}
                      onChange={(e) => setSelectedCatalogId(e.target.value)}
                      className="h-10 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                    >
                      {catalogItems.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </select>

                    <label className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 whitespace-nowrap shrink-0">
                      <Film className="h-3.5 w-3.5 text-[#e50914]" />
                      <span>{customTrailerForSelected ? 'Ganti Trailer' : 'Unggah Trailer'}</span>
                      <input
                        type="file"
                        accept="video/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file && selectedCatalogId) {
                            void onSetCustomTrailer(selectedCatalogId, file);
                          }
                          e.target.value = '';
                        }}
                        className="sr-only"
                      />
                    </label>

                    {customTrailerForSelected && (
                      <button
                        type="button"
                        onClick={() => void onSetCustomTrailer(selectedCatalogId, null)}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-500 hover:text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Player & Display Preferences */}
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-4">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="h-4 w-4 text-[#e50914]" />
                    <h3 className="text-sm font-semibold text-white">Pemutar & Tampilan</h3>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="pref-quality" className="block text-xs font-medium text-zinc-300">
                        Kualitas Video Bawaan
                      </label>
                      <select
                        id="pref-quality"
                        value={siteSettings.defaultQuality}
                        onChange={(e) =>
                          onUpdateSiteSettings({
                            defaultQuality: e.target.value as '4K HDR' | '1080p' | '720p',
                          })
                        }
                        className="mt-1.5 h-10 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                      >
                        <option value="4K HDR">4K HDR</option>
                        <option value="1080p">1080p</option>
                        <option value="720p">720p</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="pref-sub" className="block text-xs font-medium text-zinc-300">
                        Subtitle Bawaan
                      </label>
                      <select
                        id="pref-sub"
                        value={siteSettings.defaultSubtitle}
                        onChange={(e) =>
                          onUpdateSiteSettings({
                            defaultSubtitle: e.target.value as 'id' | 'en' | 'off',
                          })
                        }
                        className="mt-1.5 h-10 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-sm text-white focus:border-zinc-500 focus:outline-none"
                      >
                        <option value="id">Bahasa Indonesia</option>
                        <option value="en">English</option>
                        <option value="off">Mati</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-200">
                      <input
                        type="checkbox"
                        checked={siteSettings.showTop10}
                        onChange={(e) => onUpdateSiteSettings({ showTop10: e.target.checked })}
                        className="h-4 w-4 accent-[#e50914]"
                      />
                      <span>Tampilkan baris 10 Besar Hari Ini di Beranda</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => void onResetAllSettings()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:border-zinc-600 hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Atur Ulang Semua</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
