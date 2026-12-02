// Transmission de l'adresse IP du visiteur au backend.
//
// Les actions serveur appellent le backend depuis le serveur Next.js : sans
// ces en-têtes, le backend verrait la même adresse pour tous les visiteurs, et
// la limitation des appels (5 connexions ratées, etc.) bloquerait tout le site.
// La clé partagée INTERNAL_API_KEY prouve que l'en-tête vient bien de notre
// serveur : sans elle, le backend l'ignore (impossible de s'inventer une IP).

// eslint-disable-next-line no-unused-vars
type HeaderSource = { get(name: string): string | null };

/** IP du visiteur d'après les en-têtes de la requête reçue par Next.js. */
export function pickClientIp(source: HeaderSource): string | null {
  const ip =
    source.get("x-nf-client-connection-ip") || // Netlify
    source.get("x-forwarded-for")?.split(",")[0] ||
    source.get("x-real-ip");
  return ip?.trim() || null;
}

/** En-têtes à joindre à un appel au backend depuis le middleware (proxy). */
export function forwardHeadersFrom(
  source: HeaderSource,
): Record<string, string> {
  const key = process.env.INTERNAL_API_KEY;
  const ip = pickClientIp(source);
  return key && ip ? { "X-Client-IP": ip, "X-Internal-Key": key } : {};
}

/**
 * En-têtes à joindre à un appel au backend depuis une action serveur ou un
 * composant serveur. Dans le navigateur : rien (le backend voit déjà l'IP).
 */
export async function getClientForwardHeaders(): Promise<
  Record<string, string>
> {
  if (typeof window !== "undefined" || !process.env.INTERNAL_API_KEY) {
    return {};
  }
  try {
    const { headers } = await import("next/headers");
    return forwardHeadersFrom(await headers());
  } catch {
    // Hors d'une requête (build, tests) : pas d'IP à transmettre.
    return {};
  }
}
