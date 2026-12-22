// Empty: requests go to this console, which forwards /api to the API (next.config.ts).
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/$/, '');

const CLOUDINARY_IMAGE = /^(https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/)(.+)$/;
const HAS_TRANSFORMATION = /^[a-z]{1,4}_[^/,]+(?:,[a-z]{1,4}_[^/,]+)*\//;

/**
 * Link for showing a stored image in the console. Server paths (/uploads/…,
 * /static/…) go through the API origin; Cloudinary images are fetched as a
 * small, automatically compressed preview instead of the full original.
 */
export const previewUrl = (path: string | null | undefined, width = 800) => {
  if (!path) return null;
  if (path.startsWith('/')) return `${API_URL}${path}`;
  const m = CLOUDINARY_IMAGE.exec(path);
  if (!m || HAS_TRANSFORMATION.test(m[2])) return path;
  return `${m[1]}f_auto,q_auto,c_limit,w_${width}/${m[2]}`;
};
