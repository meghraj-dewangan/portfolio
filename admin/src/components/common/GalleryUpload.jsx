import { closestCenter, DndContext } from '@dnd-kit/core';
import { arrayMove, rectSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ImagePlus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { IMAGE_TYPES, useUpload } from '../../hooks/useUpload.js';
import { cn } from '../../lib/utils.js';
import { useSortSensors } from './SortableList.jsx';
import { StorageBadge } from './StorageBadge.jsx';
import { UploadProgress } from './UploadProgress.jsx';

const MAX_IMAGES = 20;

function Thumb({ asset, index, onRemove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: asset.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('relative aspect-video overflow-hidden rounded-lg border bg-surface-2', isDragging && 'z-10 shadow-xl')}
    >
      <img
        src={asset.thumb}
        alt={`Gallery image ${index + 1}`}
        className="size-full cursor-grab touch-none object-cover"
        {...attributes}
        {...listeners}
      />
      {/* solid backing so it stays readable over any picture */}
      <span className="pointer-events-none absolute bottom-1 left-1 flex rounded bg-surface/95">
        <StorageBadge driver={asset.driver} />
      </span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove gallery image ${index + 1}`}
        className="absolute top-1.5 right-1.5 rounded-full bg-black/65 p-1 text-white hover:bg-red-600"
      >
        <X className="size-3.5" />
      </button>
    </li>
  );
}

/** `onChange` receives an updater function, so uploads finishing later never overwrite each other. */
export function GalleryUpload({ label, value, onChange, category, itemName, needsName, onBusyChange }) {
  const input = useRef(null);
  const [queued, setQueued] = useState(0);
  const [over, setOver] = useState(false);
  const { upload, progress, uploading, maxFileSizeMb } = useUpload();
  const sensors = useSortSensors();
  const blocked = needsName && !itemName?.trim();
  const busy = uploading || queued > 0;

  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  async function handle(fileList) {
    if (blocked || busy) return;
    const room = MAX_IMAGES - value.length;
    const files = [...fileList].slice(0, room);
    if (fileList.length > room) toast.warning(`A gallery can hold up to ${MAX_IMAGES} images`);

    for (let index = 0; index < files.length; index += 1) {
      setQueued(files.length - index);
      const asset = await upload(files[index], { category, itemName, role: 'gallery' });
      if (asset) onChange((current) => [...current, asset]);
    }
    setQueued(0);
  }

  function reorder({ active, over: target }) {
    if (!target || active.id === target.id) return;
    onChange((current) => {
      const from = current.findIndex((item) => item.id === active.id);
      const to = current.findIndex((item) => item.id === target.id);
      return arrayMove(current, from, to);
    });
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium">{label}</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={reorder}>
        <SortableContext items={value.map((item) => item.id)} strategy={rectSortingStrategy}>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {value.map((asset, index) => (
              <Thumb
                key={asset.id}
                asset={asset}
                index={index}
                onRemove={() => onChange((current) => current.filter((item) => item.id !== asset.id))}
              />
            ))}
            {value.length < MAX_IMAGES && (
              <li
                className={cn(
                  'grid aspect-video place-items-center rounded-lg border border-dashed border-line-strong',
                  over ? 'border-accent bg-accent-soft' : 'bg-surface-2/50',
                )}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!blocked) setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setOver(false);
                  handle(event.dataTransfer.files);
                }}
              >
                {busy ? (
                  <div className="text-center">
                    <UploadProgress value={progress ?? 100} />
                    {queued > 1 && <p className="text-xs text-muted">{queued - 1} waiting</p>}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => input.current?.click()}
                    disabled={blocked}
                    className="flex size-full flex-col items-center justify-center gap-1 px-2 text-center text-muted hover:text-ink disabled:opacity-60"
                  >
                    <ImagePlus className="size-4.5" />
                    <span className="text-xs font-medium">{blocked ? 'Enter the title first' : 'Add images'}</span>
                  </button>
                )}
              </li>
            )}
          </ul>
        </SortableContext>
      </DndContext>
      <input
        ref={input}
        type="file"
        multiple
        accept={IMAGE_TYPES.join(',')}
        className="hidden"
        onChange={(event) => {
          handle([...event.target.files]);
          event.target.value = '';
        }}
      />
      <p className="text-2xs text-muted">
        Drag to reorder · up to {MAX_IMAGES} images, {maxFileSizeMb}MB each
      </p>
    </div>
  );
}
