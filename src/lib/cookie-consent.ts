export const COOKIE_NAME = "getevent_cookie_consent";
const MAX_AGE = 60 * 60 * 24 * 180;
const CHANGE_EVENT = "cookie-consent-change";
const OPEN_EVENT = "cookie-consent-open";

/** Choix enregistré (texte JSON), ou null si l'utilisateur n'a pas choisi. */
export function readConsent(): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${COOKIE_NAME}=`;
  const value = document.cookie
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(prefix));
  return value ? decodeURIComponent(value.slice(prefix.length)) : null;
}

/** Vrai seulement si les services optionnels ont été acceptés. */
export function hasOptionalConsent(): boolean {
  try {
    return JSON.parse(readConsent() || "{}").optional === true;
  } catch {
    return false;
  }
}

export function saveConsent(optionalCookies: boolean): void {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  const choice = { necessary: true, optional: optionalCookies };
  document.cookie = `${COOKIE_NAME}=${encodeURIComponent(JSON.stringify(choice))}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax${secure}`;
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: choice }));
}

/** Prévient à chaque changement de choix. Renvoie la fonction d'arrêt. */
export function onConsentChange(listener: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
}

/** Rouvre la bannière pour changer d'avis. */
export function openConsentBanner(): void {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onConsentOpen(listener: () => void): () => void {
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}
