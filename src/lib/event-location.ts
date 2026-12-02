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
  const location = event?.location?.trim();
  if (!location) return fallback;
  // Google renvoie parfois un « Plus Code » (ex. « C84V+XR3, Godomey ») :
  // on garde seulement la partie lisible qui suit.
  return location.replace(PLUS_CODE_PREFIX, "").trim() || location;
}

const PLUS_CODE_PREFIX =
  /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}\b,?\s*/i;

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
