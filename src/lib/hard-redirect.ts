/**
 * Rechargement complet vers une autre page (pas de navigation côté client) :
 * le layout serveur relit alors les cookies. Isolé dans un module pour
 * pouvoir le remplacer dans les tests.
 */
export function hardRedirect(url: string): void {
  window.location.replace(url);
}
