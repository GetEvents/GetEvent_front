// Libellé du lieu d'un événement : « En ligne » pour un événement sans lieu
// physique, sinon l'adresse (ou un texte de repli si elle manque).
export const ONLINE_LABEL = "En ligne";

type EventPlace = {
  isOnline?: boolean | null;
  location?: string | null;
};

export const isOnlineEvent = (event?: EventPlace | null) =>
  Boolean(event?.isOnline);

export function getEventLocationLabel(
  event?: EventPlace | null,
  fallback = "Lieu à confirmer",
) {
  if (isOnlineEvent(event)) return ONLINE_LABEL;
  return event?.location?.trim() || fallback;
}

/** Lien d'un événement en ligne : adresse http(s) valide (même règle que le backend). */
export function isValidOnlineUrl(value?: string | null) {
  const url = value?.trim();
  if (!url || url.length > 500) return false;
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}
