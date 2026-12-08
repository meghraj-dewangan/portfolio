import { ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { IMAGE_TYPES, useUpload } from '../../hooks/useUpload.js';
import { api } from '../../lib/api.js';
import { cn } from '../../lib/utils.js';
import { StorageBadge } from './StorageBadge.jsx';
import { UploadProgress } from './UploadProgress.jsx';

export function ImageUpload({
  label,
  hint,
  value,
  onChange,
  category,
  itemName,
  role = 'image',
  needsName = false,
  onBusyChange,
  className = 'aspect-video',
  round = false,
  fit = 'cover',
}) {
  const input = useRef(null);
  const fresh = useRef(new Set()); // uploaded here and not saved yet
  const [over, setOver] = useState(false);
  const { upload, progress, uploading, maxFileSizeMb } = useUpload();
  const blocked = needsName && !itemName?.trim();

  useEffect(() => {
    onBusyChange?.(uploading);
  }, [uploading, onBusyChange]);

  const discard = (asset) => {
    if (asset && fresh.current.delete(asset.id)) api.delete(`/admin/uploads/${asset.id}`).catch(() => {});
  };

  async function handle(file) {
    if (!file || blocked || uploading) return;
    const asset = await upload(file, { category, itemName, role });
    if (!asset) return;
    discard(value);
    fresh.current.add(asset.id);
    onChange(asset);
  }

  const open = () => input.current?.click();

  return (
    <div className="space-y-1.5">
      {label && <p className="text-xs font-medium">{label}</p>}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!blocked) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          handle(event.dataTransfer.files[0]);
        }}
        className={cn(
          'group relative overflow-hidden border border-dashed border-line-strong transition-colors',
          round ? 'size-28 rounded-full' : 'w-full rounded-lg',
          !round && className,
          over ? 'border-accent bg-accent-soft' : 'bg-surface-2/50',
          value && 'border-solid',
        )}
      >
        {value && (
          <img
            src={value.url}
            alt={`${label ?? 'Image'} preview`}
            className={cn('size-full', fit === 'cover' ? 'object-cover' : 'object-contain p-3')}
          />
        )}

        {uploading ? (
          <div className="absolute inset-0 grid place-items-center bg-surface/90">
            <UploadProgress value={progress} />
          </div>
        ) : value ? (
          <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/55 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:inset-auto pointer-coarse:right-1 pointer-coarse:bottom-1 pointer-coarse:rounded-lg pointer-coarse:p-1 pointer-coarse:opacity-100">
            <button type="button" onClick={open} aria-label="Replace image" className="rounded-full bg-white/95 p-2 text-gray-900 hover:bg-white">
              <RefreshCw className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Remove image"
              onClick={() => {
                discard(value);
                onChange(null);
              }}
              className="rounded-full bg-white/95 p-2 text-red-600 hover:bg-white"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={open}
            disabled={blocked}
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3 text-center text-muted hover:text-ink disabled:opacity-60"
          >
            <ImagePlus className="size-4.5" />
            <span className="text-xs font-medium">
              {blocked ? 'Enter the name first' : round ? 'Upload' : 'Click or drop an image'}
            </span>
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES.join(',')}
        className="hidden"
        onChange={(event) => {
          handle(event.target.files[0]);
          event.target.value = '';
        }}
      />
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-2xs text-muted">
        <StorageBadge driver={value?.driver} />
        <span>{hint ?? `JPG, PNG or WebP · up to ${maxFileSizeMb}MB`}</span>
      </p>
    </div>
  );
}
