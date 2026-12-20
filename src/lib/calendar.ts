import { PUBLIC_API_URL } from "@/lib/api-url";

/** Lien public du fichier calendrier (.ics) d'un événement, servi par le backend. */
export function getCalendarUrl(eventId: number | string) {
  return `${PUBLIC_API_URL}/api/documents/calendar/${Number(eventId)}.ics`;
}
