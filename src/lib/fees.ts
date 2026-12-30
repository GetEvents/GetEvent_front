// Commission GetEvent sur chaque billet payant, en pourcentage.
// Doit rester égale à PLATFORM_FEE_PERCENT du back (src/utils/fee.js).
export const PLATFORM_FEE_PERCENT = 5;

/**
 * Jours ouvrables après l'achat pendant lesquels un participant qui annule est
 * remboursé à 100 %. Doit rester égal au back (src/utils/refund.js).
 */
export const WITHDRAWAL_WORKING_DAYS = 15;

const toAmount = (amount: number) =>
  Math.max(0, Math.round(Number(amount) || 0));

/** Répartition d'une vente : même arrondi que le back. */
export function splitSale(amount: number, percent = PLATFORM_FEE_PERCENT) {
  const total = toAmount(amount);
  const fee = Math.round((total * percent) / 100);
  return { total, fee, organizer: total - fee };
}

/**
 * Prix d'un billet selon qui paie la commission : `shown` est le prix affiché
 * et payé en ligne, `organizer` ce que reçoit l'organisateur.
 */
export function ticketPrice(organizerPrice: number, feePaidByBuyer: boolean) {
  const { total, fee, organizer } = splitSale(organizerPrice);
  return feePaidByBuyer
    ? { shown: total + fee, organizer: total }
    : { shown: total, organizer };
}
