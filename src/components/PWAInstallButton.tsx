import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  appName?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  appName = 'MZ Cinema',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900/90 px-3 py-2 text-xs font-semibold text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-800 whitespace-nowrap shrink-0'
            : 'inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-800 whitespace-nowrap shrink-0'
        }
      >
        <Download className="h-4 w-4 text-[#e50914]" />
        <span>{isInstallable ? 'Pasang Aplikasi' : isIOS ? 'Pasang di iOS' : 'Pasang Aplikasi'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="pwa-guide-title" className="font-display text-2xl font-bold text-white tracking-tight">
                  Pasang Aplikasi {appName}
                </h3>
                <p className="mt-1 text-sm text-zinc-400">
                  Jalankan {appName} dalam layar penuh seperti aplikasi native di ponsel atau desktop.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan instalasi"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-900 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm text-zinc-300">
              {isIOS ? (
                <>
                  <div className="flex items-start gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zinc-800 font-mono text-xs font-semibold text-white">
                      1
                    </span>
                    <p>
                      Ketuk tombol <strong className="text-white inline-flex items-center gap-1">Bagikan <Share className="h-3.5 w-3.5 inline" /></strong> pada bilah Safari.
                    </p>
                  </div>
                  <div className="flex items-start gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zinc-800 font-mono text-xs font-semibold text-white">
                      2
                    </span>
                    <p>
                      Gulir ke bawah lalu pilih <strong className="text-white">Tambahkan ke Layar Utama</strong>.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zinc-800 font-mono text-xs font-semibold text-white">
                      1
                    </span>
                    <p>
                      Buka menu browser (ikon titik tiga atau ikon instalasi di bilah alamat Chrome/Edge).
                    </p>
                  </div>
                  <div className="flex items-start gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zinc-800 font-mono text-xs font-semibold text-white">
                      2
                    </span>
                    <p>
                      Pilih <strong className="text-white">Instal {appName}</strong> atau <strong className="text-white">Tambahkan ke Layar Utama</strong>.
                    </p>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-lg bg-[#e50914] py-2.5 text-sm font-semibold text-white transition hover:bg-[#f6121d]"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
