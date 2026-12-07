// Affichage « billetterie » d'un événement : prix, bloc date façon
// calendrier et message d'urgence (places restantes, date proche).

type EventLike = {
  startDate?: string | null;
  startTime?: string | null;
  endDate?: string | null;
  endTime?: string | null;
  capacity?: number | null;
  paymentRequired?: boolean | null;
  paymentPrice?: number | string | null;
  currency?: string | null;
  tickets?: Array<{ status?: string | null }> | null;
};

export const FREE_LABEL = "Gratuit";

export function formatEventPrice(event: EventLike) {
  const price = Number(event.paymentPrice);
  if (!event.paymentRequired || !price) return FREE_LABEL;
  return `${price.toLocaleString("fr-FR")} ${event.currency || "XOF"}`;
}

export const isFreeEvent = (event: EventLike) =>
  formatEventPrice(event) === FREE_LABEL;

/** Date de début (avec l'heure si connue), ou null si absente ou invalide. */
export function getEventStart(event: EventLike): Date | null {
  if (!event.startDate) return null;
  const date = new Date(event.startDate);
  if (Number.isNaN(date.getTime())) return null;
  if (event.startTime && !event.startTime.includes("T")) {
    const [hours = "0", minutes = "0"] = event.startTime.split(":");
    date.setHours(Number(hours) || 0, Number(minutes) || 0, 0, 0);
  }
  return date;
}

/**
 * Date de fin (avec l'heure si connue). Sans date de fin, l'événement se
 * termine à la fin de son jour de début. Null si aucune date valide.
 */
export function getEventEnd(event: EventLike): Date | null {
  if (!event.endDate) {
    const start = getEventStart(event);
    if (!start) return null;
    start.setHours(23, 59, 59, 999);
    return start;
  }
  const date = new Date(event.endDate);
  if (Number.isNaN(date.getTime())) return null;
  if (event.endTime && !event.endTime.includes("T")) {
    const [hours = "0", minutes = "0"] = event.endTime.split(":");
    date.setHours(Number(hours) || 0, Number(minutes) || 0, 0, 0);
  }
  return date;
}

/** L'événement est terminé (fin passée). */
export function isEventExpired(event: EventLike, now = Date.now()) {
  const end = getEventEnd(event);
  return end ? end.getTime() < now : false;
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * L'événement peut figurer dans les listes « à venir » : pas terminé, et
 * pas déjà commencé s'il dure plus d'une journée (festival, salon…).
 */
export function isEventListable(event: EventLike, now = Date.now()) {
  if (isEventExpired(event, now)) return false;
  const start = getEventStart(event);
  const end = getEventEnd(event);
  if (start && end && start.getTime() <= now) {
    return end.getTime() - start.getTime() <= ONE_DAY_MS;
  }
  return true;
}

const shortLabel = (date: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("fr-FR", options)
    .format(date)
    .replace(".", "")
    .toUpperCase();

/** Bloc calendrier : { weekday: "VEN", day: "04", month: "DÉC" }. */
export function getDateBlock(event: EventLike) {
  const date = getEventStart(event);
  if (!date) return null;
  return {
    weekday: shortLabel(date, { weekday: "short" }),
    day: String(date.getDate()).padStart(2, "0"),
    month: shortLabel(date, { month: "short" }),
  };
}

/** Places encore disponibles, ou null si la jauge est inconnue. */
export function getRemainingPlaces(event: EventLike): number | null {
  const capacity = Number(event.capacity);
  if (!capacity || !Array.isArray(event.tickets)) return null;
  const taken = event.tickets.filter((t) => t.status !== "CANCELLED").length;
  return Math.max(capacity - taken, 0);
}

const DAY = 24 * 60 * 60 * 1000;

/** Jauge presque pleine (ou complète) : moins de 20 % des places, ou 5 au plus. */
export function isAlmostFull(event: EventLike) {
  const remaining = getRemainingPlaces(event);
  if (remaining === null) return false;
  const capacity = Number(event.capacity) || 0;
  return remaining <= Math.max(5, Math.ceil(capacity * 0.2));
}

const startOfDay = (time: number) => {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

/** Nombre de jours entre aujourd'hui et le début de l'événement. */
function daysUntil(event: EventLike, now: number) {
  const start = getEventStart(event);
  if (!start) return null;
  return Math.round((startOfDay(start.getTime()) - startOfDay(now)) / DAY);
}

export const isTonight = (event: EventLike, now: number) =>
  daysUntil(event, now) === 0;

/** Ce week-end : du samedi au dimanche qui viennent (aujourd'hui compris). */
export function isThisWeekend(event: EventLike, now: number) {
  const days = daysUntil(event, now);
  if (days === null || days < 0) return false;
  const today = new Date(now).getDay(); // 0 dimanche … 6 samedi
  const untilSunday = today === 0 ? 0 : 7 - today;
  if (days > untilSunday) return false;
  const day = (today + days) % 7;
  return day === 6 || day === 0;
}

export type UrgencyTone = "full" | "hot" | "soon";

export interface Urgency {
  label: string;
  tone: UrgencyTone;
}

/**
 * Message qui donne envie de réserver : jauge presque pleine en priorité,
 * sinon date toute proche. null quand rien ne presse.
 */
export function getEventUrgency(event: EventLike, now: number): Urgency | null {
  const remaining = getRemainingPlaces(event);
  if (remaining === 0) return { label: "Complet", tone: "full" };
  if (remaining !== null && isAlmostFull(event)) {
    return {
      label: `Plus que ${remaining} place${remaining > 1 ? "s" : ""}`,
      tone: "hot",
    };
  }

  const days = daysUntil(event, now);
  if (days === 0) return { label: "Ce soir", tone: "soon" };
  if (days === 1) return { label: "Demain", tone: "soon" };
  if (days !== null && days > 1 && days <= 7) {
    return { label: "Cette semaine", tone: "soon" };
  }
  return null;
}
