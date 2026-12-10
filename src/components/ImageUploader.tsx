import { useCallback, useRef, useState } from 'react';
import { ImagePlus, X, UploadCloud } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { Spinner } from './ui';

const MAX_MB = 8;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];

function validateFile(file: File): string | null {
  if (!ALLOWED.includes(file.type)) return 'Images must be JPEG, PNG, WebP or HEIC.';
  if (file.size > MAX_MB * 1024 * 1024) return `Image must be smaller than ${MAX_MB} MB.`;
  return null;
}

export default function ImageUploader({
  urls,
  onChange,
  disabled = false,
}: {
  urls: string[];
  onChange: (urls: string[]) => void;
  disabled?: boolean;
}) {
  const { user } = useAuth();
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0 || !user) return;
      setError(null);
      setBusy(true);
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const err = validateFile(file);
        if (err) {
          setError(err);
          continue;
        }
        const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('item-images')
          .upload(path, file, { contentType: file.type, upsert: false });
        if (upErr) {
          setError('Upload failed. Please try again.');
          continue;
        }
        const { data } = supabase.storage.from('item-images').getPublicUrl(path);
        uploaded.push(data.publicUrl);
      }
      if (uploaded.length > 0) onChange([...urls, ...uploaded].slice(0, 4));
      setBusy(false);
    },
    [user, urls, onChange],
  );

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload images"
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition ${
          dragOver ? 'border-primary bg-ice/70' : 'border-soft bg-softgrey/60 hover:border-primary/50 hover:bg-ice/40'
        }`}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (!disabled) void handleFiles(e.dataTransfer.files);
        }}
      >
        {busy ? (
          <Spinner className="h-6 w-6 text-primary" />
        ) : (
          <UploadCloud className="h-6 w-6 text-primary" />
        )}
        <p className="text-sm font-semibold text-navy">
          {busy ? 'Uploading…' : 'Drag & drop images here, or click to browse'}
        </p>
        <p className="text-xs text-ink/50">JPEG, PNG, WebP or HEIC · up to {MAX_MB} MB · max 4 images</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic"
          multiple
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
          disabled={disabled}
        />
      </div>

      {error && <p className="mt-2 text-xs font-medium text-error">{error}</p>}

      {urls.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {urls.map((u, i) => (
            <div key={u} className="group relative overflow-hidden rounded-xl border border-soft/70">
              <img src={u} alt={`Upload preview ${i + 1}`} className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105" />
              <button
                type="button"
                className="absolute right-1.5 top-1.5 rounded-lg bg-white/90 p-1 text-error shadow-soft transition hover:bg-white"
                onClick={() => onChange(urls.filter((x) => x !== u))}
                aria-label={`Remove image ${i + 1}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
