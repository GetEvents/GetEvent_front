// Catégories d'événements (partagées entre création, filtres et fiches).
export const EVENT_CATEGORIES = [
  { value: "music", label: "Concert & Musique" },
  { value: "nightlife", label: "Soirée & Nightlife" },
  { value: "festival", label: "Festival" },
  { value: "art", label: "Art & Culture" },
  { value: "gastronomy", label: "Gastronomie" },
  { value: "sport", label: "Sport" },
  { value: "tech", label: "Technologie" },
  { value: "business", label: "Business & Affaires" },
  { value: "conference", label: "Conférence" },
  { value: "education", label: "Éducation & Atelier" },
  { value: "social", label: "Social & Communauté" },
  { value: "other", label: "Autre" },
] as const;

export const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  EVENT_CATEGORIES.map(({ value, label }) => [value, label]),
);

/** Libellé lisible d'une catégorie (valeur brute si inconnue). */
export function getCategoryLabel(value?: string | null) {
  if (!value) return "Événement";
  return CATEGORY_LABELS[value.toLowerCase()] || value;
}
