// Remplace « next/headers » dans les tests exécutés dans le navigateur
// (Vitest) : ce module n'existe que côté serveur Next.js. Le client HTTP ne
// l'importe que hors navigateur (voir src/lib/client-forwarding.ts).
export async function headers() {
  return new Headers();
}

export async function cookies() {
  return { get: () => undefined, getAll: () => [] };
}
