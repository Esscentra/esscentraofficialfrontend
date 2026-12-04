import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { PlatformLogo } from './PlatformLogo';

/**
 * Logo picker for the platform form.
 *
 * Picking a file only previews it; the parent uploads it when the form is
 * saved (so "Cancel" really cancels). Removing an existing logo is immediate,
 * through `onRemove`, after a confirmation.
 */
export function PlatformLogoField({
  slug,
  name,
  currentUrl,
  file,
  onFileChange,
  onRemove,
  removing,
}: {
  slug: string;
  name: string;
  /** The logo stored now (edit mode). */
  currentUrl?: string | null;
  /** The file picked but not yet uploaded. */
  file: File | null;
  onFileChange: (file: File | null) => void;
  /** Present only when there is a stored logo that can be removed. */
  onRemove?: () => void;
  removing?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(picked.type)) {
      setError('Use a PNG, JPG or WEBP image.');
      return;
    }
    if (picked.size > 5 * 1024 * 1024) {
      setError('Keep the logo under 5 MB.');
      return;
    }
    setError(null);
    onFileChange(picked);
  };

  const shown = preview ?? currentUrl ?? null;

  return (
    <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <PlatformLogo
        slug={slug || 'new'}
        name={name || 'Platform'}
        logoUrl={shown}
        className="h-16 w-16 rounded-2xl"
        letterClassName="text-2xl"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-200">Logo</p>
        <p className="mt-0.5 text-xs text-slate-500">
          {file
            ? `${file.name} — uploads when you save`
            : currentUrl
              ? 'Shown in the sidebar, cards and platform dashboard.'
              : 'No logo yet — a lettered badge is shown. PNG, JPG or WEBP, square works best.'}
        </p>
        {error && <p className="mt-1 text-xs text-rose-300">{error}</p>}
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
          >
            {currentUrl || file ? <Upload className="h-3.5 w-3.5" /> : <ImagePlus className="h-3.5 w-3.5" />}
            {currentUrl || file ? 'Replace' : 'Upload logo'}
          </button>
          {file && (
            <button
              type="button"
              onClick={() => onFileChange(null)}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              Undo
            </button>
          )}
          {!file && currentUrl && onRemove && (
            <button
              type="button"
              onClick={onRemove}
              disabled={removing}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {removing ? 'Removing…' : 'Remove'}
            </button>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={onPick}
      />
    </div>
  );
}
