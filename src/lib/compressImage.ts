/**
 * Shrinks a photo in the browser before it is uploaded.
 *
 * Phone photos are often 3–8 MB and 4000+ pixels wide, far more than any
 * screen shows (the largest picture the site displays is 2000px wide). Sending
 * them whole makes uploads slow on hotel Wi-Fi or mobile data. This resizes to
 * at most MAX_SIDE on the longest side and re-encodes as WebP (JPEG where the
 * browser can't make WebP), which usually takes a photo to a few hundred KB
 * with no visible difference. Small images, and anything that fails, are sent
 * unchanged, so an upload never breaks because of this step.
 */
const MAX_SIDE = 2400;
const QUALITY = 0.85;
/** Below this size (and within MAX_SIDE) a file is already fine as it is. */
const SMALL_ENOUGH = 400 * 1024;

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));

export async function compressImage(file: File): Promise<File> {
  if (typeof window === 'undefined' || typeof createImageBitmap !== 'function') return file;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return file;
  }
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= SMALL_ENOUGH) return file;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    // WebP keeps transparency (logos). Some browsers can't encode it and hand
    // back a PNG instead; then use JPEG for photos and keep PNGs as they were.
    let blob = await toBlob(canvas, 'image/webp');
    if (!blob || blob.type !== 'image/webp') {
      if (file.type === 'image/png') return file;
      blob = await toBlob(canvas, 'image/jpeg');
    }
    if (!blob || blob.size >= file.size) return file;

    const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
    const name = `${file.name.replace(/\.[^.]+$/, '') || 'image'}.${ext}`;
    return new File([blob], name, { type: blob.type, lastModified: Date.now() });
  } catch {
    return file;
  } finally {
    bitmap.close();
  }
}
