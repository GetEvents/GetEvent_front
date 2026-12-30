/**
 * Version des documents juridiques (date de mise à jour affichée).
 * À changer en même temps que TERMS_VERSION du back (src/utils/terms.js), puis
 * relancer `npm run terms:pdf` dans le back.
 */
export const TERMS_VERSION = "2026-12-31";

export const TERMS_VERSION_LABEL = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(TERMS_VERSION));

/** Âge minimum pour avoir un compte (Code du numérique béninois, art. 446). */
export const MIN_AGE = 16;
