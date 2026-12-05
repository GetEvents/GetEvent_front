/**
 * Demande à Cloudinary une vignette carrée, recadrée, au format et à la
 * qualité adaptés au navigateur (WebP/AVIF), au lieu du fichier d'origine.
 * Sert aux images affichées en CSS (background-image), que `next/image`
 * n'optimise pas. Toute autre URL est rendue telle quelle.
 */
export function cloudinaryThumb(url: string, size: number): string {
  const marker = "/image/upload/";
  if (!url.includes("res.cloudinary.com") || !url.includes(marker)) return url;
  const [before, after] = url.split(marker);
  // Une transformation est déjà présente : on ne la double pas.
  if (/^[a-z]_[^/]*\//.test(after)) return url;
  return `${before}${marker}c_fill,g_face,w_${size},h_${size},f_auto,q_auto/${after}`;
}
