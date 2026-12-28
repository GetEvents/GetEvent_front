// Chemin de retour après connexion ou inscription : uniquement une page
// interne (évite les redirections ouvertes vers un autre site).
export function getSafeRedirect(
  value?: string | string[] | null,
): string | undefined {
  const path = Array.isArray(value) ? value[0] : value;
  if (!path || !path.startsWith("/") || path.startsWith("//")) return undefined;
  // « /\evil.com » et les caractères invisibles sont lus comme « //evil.com »
  // par les navigateurs.
  if (/[\\\u0000-\u001f\u007f]/.test(path)) return undefined;
  const base = "https://interne.invalid";
  if (!URL.canParse(path, base) || new URL(path, base).origin !== base) {
    return undefined;
  }
  if (path.startsWith("/auth/")) return undefined;
  return path;
}
