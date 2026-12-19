import { apiRequest } from "./client";

// =====================================================
// LIENS DE SCAN (agents d'accueil)
// =====================================================

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const enc = encodeURIComponent;

export const scanLinks = {
  /** Liens de scan d'un événement (organisateur). */
  list: async ({ eventId, token }: { eventId: number; token: string }) =>
    apiRequest("GET", `/scan-links/event/${eventId}`, {
      headers: auth(token),
    }),

  /** Crée un lien pour un agent (organisateur). */
  create: async ({
    eventId,
    label,
    token,
  }: {
    eventId: number;
    label: string;
    token: string;
  }) =>
    apiRequest("POST", `/scan-links/event/${eventId}`, {
      body: { label },
      headers: auth(token),
    }),

  /** Révoque un lien (organisateur). */
  revoke: async ({
    eventId,
    linkId,
    token,
  }: {
    eventId: number;
    linkId: string;
    token: string;
  }) =>
    apiRequest("POST", `/scan-links/event/${eventId}/${enc(linkId)}/revoke`, {
      headers: auth(token),
    }),

  /** Événement et compteurs pour l'agent (sans compte). */
  info: async (scanToken: string) =>
    apiRequest("GET", `/scan-links/public/${enc(scanToken)}`),

  /** Valide un billet avec le lien (sans compte). */
  validate: async (scanToken: string, qrCode: string) =>
    apiRequest("POST", `/scan-links/public/${enc(scanToken)}/validate`, {
      body: { qrCode },
    }),
};
