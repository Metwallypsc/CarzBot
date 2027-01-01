/**
 * Rewrites local raster car/part image paths (`/cars/*.jpg|webp`, `/parts/*.jpg|webp`) to our
 * compressed WebP AWS CloudFront CDN (`NEXT_PUBLIC_MEDIA_CDN_URL`) so production & local builds
 * serve fast WebP assets without bundling 36+ MB of raw JPGs into Git/Vercel.
 */
const DEFAULT_CDN_BASE = 'https://d1dfoij4a8h63a.cloudfront.net';
const CDN_BASE = (process.env.NEXT_PUBLIC_MEDIA_CDN_URL?.trim() || DEFAULT_CDN_BASE).replace(/\/+$/, '');

export function cdnImageUrl(src: string): string {
  if (!CDN_BASE || !src) return src;
  if (/^https?:\/\//i.test(src)) return src;
  if (/^\/(?:cars|parts)\/[^/]+\.(?:jpg|jpeg|png|webp)$/i.test(src)) {
    const webpPath = src.replace(/\.(?:jpg|jpeg|png)$/i, '.webp');
    return `${CDN_BASE}${webpPath}`;
  }
  return src;
}
