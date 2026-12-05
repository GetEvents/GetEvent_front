import type { Metadata } from "next";
import { shareMetadata } from "@/lib/seo";
import EventsClient from "./EventsClient";

export const metadata: Metadata = {
  title: "Tous les événements à venir",
  description:
    "Concerts, conférences, formations et soirées au Bénin : trouvez un événement, réservez votre place et recevez votre billet QR code.",
  alternates: { canonical: "/events" },
  ...shareMetadata({
    title: "Tous les événements à venir | GetEvent",
    description:
      "Concerts, conférences, formations et soirées au Bénin : trouvez un événement, réservez votre place et recevez votre billet QR code.",
    path: "/events",
  }),
};

export default function EventsPage() {
  return <EventsClient />;
}
