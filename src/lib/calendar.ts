/** Lien public du fichier calendrier (.ics) d'un événement, servi par le backend. */
export function getCalendarUrl(eventId: number | string) {
  const base =
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_API_ENDPOINT ||
    "http://localhost:3001";
  return `${base.replace(/\/$/, "")}/api/documents/calendar/${Number(eventId)}.ics`;
}
