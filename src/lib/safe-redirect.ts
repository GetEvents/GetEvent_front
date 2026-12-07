// Chemin de retour après connexion ou inscription : uniquement une page
// interne (évite les redirections ouvertes vers un autre site).
export function getSafeRedirect(
  value?: string | string[] | null,
): string | undefined {
  const path = Array.isArray(value) ? value[0] : value;
  if (!path || !path.startsWith("/") || path.startsWith("//")) return undefined;
  if (path.startsWith("/auth/")) return undefined;
  return path;
}
