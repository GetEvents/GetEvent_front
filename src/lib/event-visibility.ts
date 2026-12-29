import type { Event } from "@/actions/types/event";

type Visibility = Pick<Event, "hiddenAt" | "hiddenByAdmin">;

/** Texte et droit du bouton « Masquer / Réafficher » d'un événement. */
export const getVisibilityControl = (event: Visibility, isAdmin = false) => {
  const hidden = Boolean(event.hiddenAt);
  const locked = hidden && Boolean(event.hiddenByAdmin) && !isAdmin;
  return {
    hidden,
    /** Masqué par GetEvent : l'organisateur ne peut pas le réafficher. */
    locked,
    label: hidden ? "Réafficher" : "Masquer",
    note: locked
      ? "GetEvent a masqué cet événement. Contactez le support pour le réafficher."
      : hidden
        ? "Cet événement est masqué : il n'apparaît plus sur le site et ne se réserve plus. Les participants déjà inscrits gardent leur billet et l'accès à cette page."
        : "",
  };
};
