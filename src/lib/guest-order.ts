import type { GuestAccess } from "@/services/api/guestOrders";

export interface GuestBuyer {
  prenom: string;
  nom: string;
  email: string;
}

/** Page où l'acheteur sans compte retrouve ses billets. */
export const guestOrderPath = ({ orderNumber, exp, sig }: GuestAccess) =>
  `/orders/${encodeURIComponent(orderNumber)}?exp=${encodeURIComponent(exp)}&sig=${encodeURIComponent(sig)}`;

/** Message d'erreur si les coordonnées sont incomplètes, sinon null. */
export const getBuyerError = ({ prenom, nom, email }: GuestBuyer) => {
  if (prenom.trim().length < 2) return "Indiquez votre prénom.";
  if (nom.trim().length < 2) return "Indiquez votre nom.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()))
    return "Indiquez une adresse e-mail valide : vos billets y seront envoyés.";
  return null;
};
