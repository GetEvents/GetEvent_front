/**
 * Adresse de l'API GetEvent : une seule variable, NEXT_PUBLIC_API_URL
 * (ex. https://api.getevents.fr), pour les appels HTTP, Socket.IO, la
 * connexion Google et les liens (calendrier...).
 *
 * NEXT_PUBLIC_API_URL est intégrée au build par Next.js : elle doit être
 * lue ici sous cette forme exacte (process.env.NEXT_PUBLIC_API_URL).
 */
const DEFAULT_API_URL = "http://localhost:3001";

const withoutTrailingSlash = (url: string) => url.replace(/\/+$/, "");

/** URL de l'API vue depuis le navigateur. */
export const PUBLIC_API_URL = withoutTrailingSlash(
  process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL,
);

/**
 * URL de l'API vue depuis le serveur Next.js (actions serveur, proxy).
 * Identique à PUBLIC_API_URL, sauf si API_INTERNAL_URL est définie : utile
 * uniquement quand le serveur joint l'API par une autre adresse que le
 * navigateur (ex. conteneur Docker -> http://host.docker.internal:8080).
 */
export function getServerApiUrl(): string {
  return withoutTrailingSlash(process.env.API_INTERNAL_URL || PUBLIC_API_URL);
}
