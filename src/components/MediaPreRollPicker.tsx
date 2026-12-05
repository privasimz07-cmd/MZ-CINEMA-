import React, { useEffect, useState } from 'react';
import { Play, Plus, Trash2, Upload, Video } from 'lucide-react';
import { PreRollConfig } from '../types/streaming';
import { getMediaBlobUrl } from '../utils/mediaStorage';

interface MediaPreRollPickerProps {
  mediaId: string;
  mediaTitle: string;
  preRollConfig: PreRollConfig;
  onSetMediaPreRollMode: (mediaId: string, mode: 'global' | 'custom' | 'none') => void;
  onToggleMediaGlobalSlot: (mediaId: string, slotId: string) => void;
  onAddMediaCustomPreRoll: (mediaId: string, file: File, customTitle?: string) => Promise<void>;
  onUpdateMediaCustomPreRoll: (mediaId: string, slotId: string, file: File) => Promise<void>;
  onUpdateMediaCustomPreRollTitle: (mediaId: string, slotId: string, title: string) => void;
  onToggleMediaCustomPreRollEnabled: (mediaId: string, slotId: string) => void;
  onDeleteMediaCustomPreRoll: (mediaId: string, slotId: string) => Promise<void>;
}

export const MediaPreRollPicker: React.FC<MediaPreRollPickerProps> = ({
  mediaId,
  mediaTitle,
  preRollConfig,
  onSetMediaPreRollMode,
  onToggleMediaGlobalSlot,
  onAddMediaCustomPreRoll,
  onUpdateMediaCustomPreRoll,
  onUpdateMediaCustomPreRollTitle,
  onToggleMediaCustomPreRollEnabled,
  onDeleteMediaCustomPreRoll,
}) => {
  const override = preRollConfig.overridesByMedia?.[mediaId];
  const mode = override?.mode || 'global';
  const selectedSlotIds = override?.selectedSlotIds || [];
  const customSlots = override?.customSlots || [];

  const [isUploading, setIsUploading] = useState(false);
  const [replacingSlotId, setReplacingSlotId] = useState<string | null>(null);
  const [previewSlotId, setPreviewSlotId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    setPreviewSlotId(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaId]);

  const handleUploadNewCustom = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsUploading(true);
    try {
      for (let i = 0; i < files.length; i++) {
        await onAddMediaCustomPreRoll(mediaId, files[i]);
      }
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleReplaceCustom = async (slotId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReplacingSlotId(slotId);
    try {
      await onUpdateMediaCustomPreRoll(mediaId, slotId, file);
    } finally {
      setReplacingSlotId(null);
      e.target.value = '';
    }
  };

  const handlePreview = async (slotId: string, assetKey: string) => {
    if (previewSlotId === slotId) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setPreviewSlotId(null);
      return;
    }
    const url = await getMediaBlobUrl(assetKey);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(url);
    setPreviewSlotId(slotId);
  };

  return (
    <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/45 p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold text-white">
            <Video className="h-3.5 w-3.5 text-[#e50914]" />
            <span>Video Pembuka untuk &ldquo;{mediaTitle}&rdquo;</span>
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            Atur apakah judul ini memakai pembuka bawaan global, video khusus tersendiri, atau tanpa pembuka.
          </p>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onSetMediaPreRollMode(mediaId, 'global')}
          className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            mode === 'global'
              ? 'bg-white text-zinc-950'
              : 'border border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500 hover:text-white'
          }`}
        >
          Ikuti Global Default
        </button>
        <button
          type="button"
          onClick={() => onSetMediaPreRollMode(mediaId, 'custom')}
          className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            mode === 'custom'
              ? 'bg-[#e50914] text-white'
              : 'border border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500 hover:text-white'
          }`}
        >
          Video Pembuka Khusus
        </button>
        <button
          type="button"
          onClick={() => onSetMediaPreRollMode(mediaId, 'none')}
          className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            mode === 'none'
              ? 'bg-zinc-200 text-zinc-950'
              : 'border border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500 hover:text-white'
          }`}
        >
          Tanpa Pembuka
        </button>
      </div>

      {mode === 'global' && (
        <p className="text-xs text-zinc-400">
          Menggunakan pengaturan slot Video Pembuka Global saat ini (
          {preRollConfig.playbackMode === 'per-title'
            ? '1 slot berbeda otomatis per judul'
            : `${preRollConfig.slots.filter((s) => s.enabled).length} slot aktif berurutan`}
          ).
        </p>
      )}

      {mode === 'none' && (
        <p className="text-xs text-zinc-400">
          Film/serial ini akan langsung memutar tayangan utama tanpa video pembuka.
        </p>
      )}

      {mode === 'custom' && (
        <div className="space-y-4 border-t border-zinc-800/80 pt-3.5">
          {/* Option A: Select from existing Global Slots */}
          {preRollConfig.slots.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                Pilih dari Slot Video Tersedia (Opsional)
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {preRollConfig.slots.map((slot) => {
                  const checked = selectedSlotIds.includes(slot.id);
                  return (
                    <label
                      key={slot.id}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition ${
                        checked
                          ? 'border-[#e50914] bg-[#e50914]/10 text-white'
                          : 'border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleMediaGlobalSlot(mediaId, slot.id)}
                        className="h-4 w-4 accent-[#e50914]"
                      />
                      <span className="truncate font-medium">
                        Slot {slot.slot} · {slot.title}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Option B: Upload custom opening video(s) dedicated for this Film/Series */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                Video Khusus Judul Ini ({customSlots.length})
              </p>
              <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200">
                <Plus className="h-3.5 w-3.5" />
                <span>{isUploading ? 'Mengunggah...' : 'Upload Video Pembuka Khusus'}</span>
                <input
                  type="file"
                  accept="video/*"
                  multiple
                  onChange={(e) => void handleUploadNewCustom(e)}
                  className="sr-only"
                />
              </label>
            </div>

            {customSlots.length === 0 ? (
              <p className="rounded-lg border border-dashed border-zinc-800 bg-zinc-950/40 px-3 py-3 text-center text-xs text-zinc-400">
                {selectedSlotIds.length > 0
                  ? 'Hanya slot terpilih di atas yang akan diputar, atau unggah video pembuka khusus baru di sini.'
                  : 'Belum ada video pembuka dipilih/diunggah untuk judul ini. Unggah video khusus atau centang slot di atas.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {customSlots.map((cs, idx) => (
                  <div
                    key={cs.id}
                    className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-3 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-1 items-center gap-2 min-w-0">
                        <span className="font-mono text-[11px] font-semibold text-[#e50914] shrink-0">
                          KHUSUS {String(idx + 1).padStart(2, '0')}
                        </span>
                        <input
                          type="text"
                          value={cs.title}
                          onChange={(e) =>
                            onUpdateMediaCustomPreRollTitle(mediaId, cs.id, e.target.value)
                          }
                          aria-label={`Nama pembuka khusus ${idx + 1}`}
                          className="h-8 min-w-0 flex-1 rounded border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-semibold text-white focus:border-zinc-500 focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-300">
                          <input
                            type="checkbox"
                            checked={cs.enabled}
                            onChange={() => onToggleMediaCustomPreRollEnabled(mediaId, cs.id)}
                            className="h-3.5 w-3.5 accent-[#e50914]"
                          />
                          <span>{cs.enabled ? 'Aktif' : 'Nonaktif'}</span>
                        </label>

                        <button
                          type="button"
                          onClick={() => {
                            if (previewSlotId === cs.id) setPreviewSlotId(null);
                            void onDeleteMediaCustomPreRoll(mediaId, cs.id);
                          }}
                          aria-label={`Hapus pembuka khusus ${cs.title}`}
                          className="flex h-7 w-7 items-center justify-center rounded border border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="truncate text-[11px] text-zinc-400">
                        {cs.fileName || cs.title} · {cs.durationSeconds}d
                      </span>
                      <div className="flex items-center gap-1.5">
                        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-2.5 text-[11px] font-medium text-zinc-200 hover:border-zinc-500">
                          <Upload className="h-3 w-3 text-[#e50914]" />
                          <span>
                            {replacingSlotId === cs.id ? 'Mengganti...' : 'Ganti Video'}
                          </span>
                          <input
                            type="file"
                            accept="video/*"
                            onChange={(e) => void handleReplaceCustom(cs.id, e)}
                            className="sr-only"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => void handlePreview(cs.id, cs.assetKey)}
                          className="inline-flex h-8 items-center gap-1 rounded border border-zinc-700 px-2.5 text-[11px] font-medium text-zinc-200 hover:border-zinc-500"
                        >
                          <Play className="h-3 w-3" />
                          <span>{previewSlotId === cs.id ? 'Tutup' : 'Pratinjau'}</span>
                        </button>
                      </div>
                    </div>

                    {previewSlotId === cs.id && previewUrl && (
                      <div className="overflow-hidden rounded bg-black">
                        <video
                          src={previewUrl}
                          controls
                          autoPlay
                          className="aspect-video w-full object-contain"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface DraftPreRollSelectorProps {
  label: string;
  value: {
    mode: 'global' | 'custom' | 'none';
    selectedSlotIds: string[];
    customFiles: File[];
  };
  globalSlots: PreRollConfig['slots'];
  onChange: (next: {
    mode: 'global' | 'custom' | 'none';
    selectedSlotIds: string[];
    customFiles: File[];
  }) => void;
}

export const DraftPreRollSelector: React.FC<DraftPreRollSelectorProps> = ({
  label,
  value,
  globalSlots,
  onChange,
}) => {
  const toggleSlot = (slotId: string) => {
    const exists = value.selectedSlotIds.includes(slotId);
    const nextIds = exists
      ? value.selectedSlotIds.filter((id) => id !== slotId)
      : [...value.selectedSlotIds, slotId];
    onChange({ ...value, mode: 'custom', selectedSlotIds: nextIds });
  };

  const handleAddFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    onChange({
      ...value,
      mode: 'custom',
      customFiles: [...value.customFiles, ...Array.from(files)],
    });
    e.target.value = '';
  };

  const removeCustomFile = (idx: number) => {
    onChange({
      ...value,
      customFiles: value.customFiles.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/40 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-semibold text-white">
          <Video className="h-3.5 w-3.5 text-[#e50914]" />
          <span>{label}</span>
        </p>
        <div className="flex flex-wrap gap-1.5">
          {(['global', 'custom', 'none'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChange({ ...value, mode: m })}
              className={`min-h-[32px] rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                value.mode === m
                  ? m === 'custom'
                    ? 'bg-[#e50914] text-white'
                    : 'bg-white text-zinc-950'
                  : 'border border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500'
              }`}
            >
              {m === 'global'
                ? 'Ikuti Global'
                : m === 'custom'
                ? 'Video Pembuka Khusus'
                : 'Tanpa Pembuka'}
            </button>
          ))}
        </div>
      </div>

      {value.mode === 'custom' && (
        <div className="space-y-3 border-t border-zinc-800/70 pt-3">
          {globalSlots.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {globalSlots.map((slot) => {
                const checked = value.selectedSlotIds.includes(slot.id);
                return (
                  <label
                    key={slot.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                      checked
                        ? 'border-[#e50914] bg-[#e50914]/10 text-white'
                        : 'border-zinc-800 bg-zinc-950/70 text-zinc-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSlot(slot.id)}
                      className="h-3.5 w-3.5 accent-[#e50914]"
                    />
                    <span className="truncate">
                      Slot {slot.slot} · {slot.title}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-zinc-600 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-white hover:border-zinc-400">
              <Upload className="h-3.5 w-3.5 text-[#e50914]" />
              <span>Upload Video Pembuka Khusus</span>
              <input
                type="file"
                accept="video/*"
                multiple
                onChange={handleAddFiles}
                className="sr-only"
              />
            </label>

            {value.customFiles.map((f, idx) => (
              <span
                key={`${f.name}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-200"
              >
                <span className="max-w-[160px] truncate">{f.name}</span>
                <button
                  type="button"
                  onClick={() => removeCustomFile(idx)}
                  aria-label={`Hapus ${f.name}`}
                  className="text-zinc-400 hover:text-white"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
