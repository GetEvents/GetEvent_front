// Commission GetEvent sur chaque billet payant, en pourcentage.
// Doit rester égale à PLATFORM_FEE_PERCENT du back (src/utils/fee.js).
export const PLATFORM_FEE_PERCENT = 5;

/** Répartition d'une vente : même arrondi que le back. */
export function splitSale(amount: number) {
  const total = Math.max(0, Math.round(Number(amount) || 0));
  const fee = Math.round((total * PLATFORM_FEE_PERCENT) / 100);
  return { total, fee, organizer: total - fee };
}
