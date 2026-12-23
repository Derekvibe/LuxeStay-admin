'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { uploadImage } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

import { previewUrl } from '@/lib/images';
import { compressImage } from '@/lib/compressImage';

/**
 * Uploads an image and reports the stored server path. Large photos are
 * resized in the browser first; the server checks the real file type, so only
 * JPEG / PNG / WebP up to 5 MB (after resizing) get through.
 */
export function ImageUpload({
  value,
  onChange,
  label = 'Upload image',
  aspect = 'aspect-[4/3]',
  className,
  allowClear = true,
}: {
  value: string | null;
  onChange: (path: string | null) => void;
  label?: string;
  aspect?: string;
  className?: string;
  allowClear?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  const src = previewUrl(value);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    // Big phone photos are fine: they are shrunk in the browser before upload.
    if (file.size > 40 * 1024 * 1024) {
      toast({ title: 'Image too large', description: 'Please choose an image under 40 MB.', variant: 'destructive' });
      return;
    }
    setBusy(true);
    try {
      const small = await compressImage(file);
      if (small.size > 5 * 1024 * 1024) {
        toast({ title: 'Image too large', description: 'This image is still over 5 MB after resizing. Try a JPEG photo instead.', variant: 'destructive' });
        return;
      }
      onChange(await uploadImage(small));
    } catch (err) {
      toast({ title: 'Upload failed', description: errorMessage(err), variant: 'destructive' });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div className={cn('relative overflow-hidden rounded-lg border bg-muted', aspect, className)}>
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        <div className="grid h-full w-full place-items-center text-muted-foreground"><ImagePlus className="h-6 w-6" aria-hidden /></div>
      )}
      <div className="absolute inset-x-2 bottom-2 flex gap-2">
        <Button type="button" size="sm" variant="secondary" className="flex-1 gap-1.5 shadow" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
          {src ? 'Replace' : label}
        </Button>
        {src && allowClear && (
          <Button type="button" size="icon" variant="secondary" className="h-8 w-8 shadow" onClick={() => onChange(null)} aria-label="Remove image">
            <X className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
