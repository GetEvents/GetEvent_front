// Réglages du site modifiables par un administrateur (Dashboard > Réglages),
// et leur valeur quand l'API ne répond pas. L'API applique elle-même les
// blocages : ces valeurs ne servent qu'à l'affichage.
import type { BeninOperator } from "@/lib/benin-operators";

export type SiteSettings = {
  /** Achats de billets payants ouverts. */
  purchases: boolean;
  /** Retraits des organisateurs ouverts. */
  payouts: boolean;
  /** Ventes retirables 24 h après la fin de l'événement, sinon dès la fin. */
  payoutDelay: boolean;
  /** Paiement par carte (Visa, Mastercard) proposé. */
  cardPayments: boolean;
  /** Bouton « Autre pays », qui ouvre la page FedaPay. */
  otherCountry: boolean;
  /** Opérateurs Mobile Money du Bénin disponibles. */
  operators: Record<BeninOperator, boolean>;
  /** Message d'information affiché en haut du site. */
  announcement: string | null;
};

export const DEFAULT_SETTINGS: SiteSettings = {
  purchases: true,
  payouts: true,
  payoutDelay: true,
  cardPayments: false,
  otherCountry: true,
  operators: { mtn: true, moov: true, celtiis: true },
  announcement: null,
};
