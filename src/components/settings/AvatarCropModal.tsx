import React, { useEffect, useRef, useState } from 'react';
import { Move, Upload, X, ZoomIn } from 'lucide-react';

interface AvatarCropModalProps {
  file: File | null;
  onClose: () => void;
  onConfirm: (croppedFile: File) => Promise<void>;
}

export function AvatarCropModal({ file, onClose, onConfirm }: AvatarCropModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setImageEl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImageEl(img);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setError(null);
    };
    img.onerror = () => {
      setError('Could not decode image file.');
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageEl) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    ctx.clearRect(0, 0, size, size);

    const baseScale = Math.max(size / imageEl.width, size / imageEl.height);
    const scale = baseScale * zoom;
    const drawW = imageEl.width * scale;
    const drawH = imageEl.height * scale;
    const drawX = (size - drawW) / 2 + offset.x;
    const drawY = (size - drawH) / 2 + offset.y;

    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(imageEl, drawX, drawY, drawW, drawH);
    ctx.restore();
  }, [imageEl, zoom, offset]);

  if (!file) return null;

  const handleConfirm = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setUploading(true);
    setError(null);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.9)
      );
      if (!blob) throw new Error('Unable to generate cropped image.');
      const cropped = new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
      await onConfirm(cropped);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-crop-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--ct-border)] pb-3">
          <h3 id="avatar-crop-title" className="font-display text-base font-semibold text-[var(--ct-ink)]">
            Crop &amp; Reposition Photo
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo cropper"
            className="rounded-lg p-1.5 text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center gap-4">
          <div className="relative flex h-56 w-56 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--color-selection-border)] bg-[var(--ct-canvas)] shadow-inner">
            <canvas
              ref={canvasRef}
              width={256}
              height={256}
              onPointerDown={(e) => {
                setDragging(true);
                setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
              }}
              onPointerMove={(e) => {
                if (!dragging) return;
                setOffset({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
              }}
              onPointerUp={() => setDragging(false)}
              onPointerLeave={() => setDragging(false)}
              className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
            />
          </div>

          <p className="flex items-center gap-1.5 text-xs text-[var(--ct-muted)]">
            <Move className="h-3.5 w-3.5" />
            Drag image to reposition · Use slider to zoom
          </p>

          <div className="flex w-full items-center gap-3 px-2">
            <ZoomIn className="h-4 w-4 text-[var(--ct-muted)]" />
            <input
              type="range"
              min={1}
              max={2.6}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              aria-label="Zoom profile photo"
              className="w-full accent-[var(--color-control-checked)]"
            />
            <span className="w-10 text-right font-mono text-xs text-[var(--ct-muted)]">
              {zoom.toFixed(1)}x
            </span>
          </div>

          {error && (
            <p className="w-full rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </p>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-[var(--ct-border)] pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="rounded-lg border border-[var(--ct-border)] px-4 py-2 text-xs font-medium text-[var(--ct-ink)] hover:bg-[var(--ct-surface-subtle)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={uploading || !imageEl}
            className="ct-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? 'Uploading...' : 'Save Photo'}
          </button>
        </div>
      </div>
    </div>
  );
}
