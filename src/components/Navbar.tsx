import React, { useEffect, useState } from 'react';
import { Bookmark, Home, Search, Settings, User } from 'lucide-react';
import { SiteSettings, UserProfile } from '../types/streaming';
import { getMediaBlobUrl } from '../utils/mediaStorage';

export type NavSection = 'home' | 'series' | 'movies' | 'mylist' | 'search';

interface NavbarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  activeProfile: UserProfile;
  siteSettings: SiteSettings;
  onOpenProfiles: () => void;
  scrolled: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  onSelectSection,
  activeProfile,
  siteSettings,
  onOpenProfiles,
  scrolled,
}) => {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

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
        setLogoUrl(url);
      });
    } else {
      setLogoUrl(null);
    }
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [siteSettings.logoAssetKey]);

  useEffect(() => {
    let active = true;
    let created: string | null = null;
    if (activeProfile.avatarAssetKey) {
      void getMediaBlobUrl(activeProfile.avatarAssetKey).then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        created = url;
        setAvatarUrl(url);
      });
    } else {
      setAvatarUrl(null);
    }
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [activeProfile.avatarAssetKey]);

  const navItems: { id: NavSection; label: string }[] = [
    { id: 'home', label: 'Beranda' },
    { id: 'series', label: 'Serial' },
    { id: 'movies', label: 'Film' },
    { id: 'mylist', label: 'Daftar Saya' },
    { id: 'search', label: 'Cari' },
  ];

  const brandName = siteSettings.appName.trim() || 'MZ CINEMA';
  const accent = siteSettings.accentColor || '#e50914';

  return (
    <>
      {/* Desktop Top Bar — Strict 3-zone contract */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-colors duration-200 ${
          scrolled
            ? 'bg-[#09090b]/95 border-b border-zinc-800/80 backdrop-blur-md'
            : 'bg-gradient-to-b from-black/85 via-black/45 to-transparent'
        }`}
      >
        <div className="mx-auto flex h-14 md:h-16 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-10">
          {/* Zone 1: Brand wordmark / custom logo */}
          <button
            type="button"
            onClick={() => onSelectSection('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 rounded"
          >
            {logoUrl && (
              <img
                src={logoUrl}
                alt={brandName}
                className="h-8 w-auto max-w-[140px] object-contain"
              />
            )}
            {(!logoUrl || siteSettings.showBrandTextWithLogo) && (
              <span className="font-brand text-xl sm:text-2xl font-extrabold tracking-[0.14em] text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.18)]">
                {brandName}
              </span>
            )}
          </button>

          {/* Zone 2: 5 concise single-line text nav links (Desktop) */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Navigasi utama">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded ${
                    isActive ? 'text-white' : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      className="absolute bottom-0 left-0 right-0 h-0.5"
                      style={{ backgroundColor: accent }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action (Profile & Settings Trigger — Focus Mode Target) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenProfiles}
              className="flex min-h-[40px] items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-zinc-100 transition hover:bg-zinc-800/80 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              aria-label={`Profil dan pengaturan, aktif ${activeProfile.name}`}
            >
              <span
                className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-md text-xs font-bold text-white"
                style={{ backgroundColor: activeProfile.accentColor }}
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={activeProfile.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  activeProfile.initials
                )}
              </span>
              <span className="hidden sm:inline">{activeProfile.name}</span>
              <Settings className="h-4 w-4 text-zinc-400" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-zinc-800/90 bg-[#09090b]/95 backdrop-blur-md md:hidden pb-safe"
        aria-label="Navigasi seluler"
      >
        <div className="grid h-[60px] grid-cols-4 items-center">
          <button
            type="button"
            onClick={() => onSelectSection('home')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors ${
              activeSection === 'home' || activeSection === 'series' || activeSection === 'movies'
                ? 'text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Home
              className="h-5 w-5"
              style={
                activeSection === 'home' || activeSection === 'series' || activeSection === 'movies'
                  ? { color: accent }
                  : undefined
              }
            />
            <span className="text-[11px] font-medium leading-none">Beranda</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('search')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors ${
              activeSection === 'search' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Search
              className="h-5 w-5"
              style={activeSection === 'search' ? { color: accent } : undefined}
            />
            <span className="text-[11px] font-medium leading-none">Cari</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('mylist')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors ${
              activeSection === 'mylist' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Bookmark
              className="h-5 w-5"
              style={activeSection === 'mylist' ? { color: accent } : undefined}
            />
            <span className="text-[11px] font-medium leading-none">Daftar Saya</span>
          </button>

          <button
            type="button"
            onClick={onOpenProfiles}
            className="flex min-h-[44px] flex-col items-center justify-center gap-1 text-zinc-400 transition-colors hover:text-zinc-200"
          >
            <User className="h-5 w-5" />
            <span className="text-[11px] font-medium leading-none">{activeProfile.name}</span>
          </button>
        </div>
      </nav>
    </>
  );
};
