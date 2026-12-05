import type { MetadataRoute } from "next";
import { events } from "@/services/api/events";
import type { Event } from "@/actions/types/event";
import { SITE_URL } from "@/lib/seo";

// Le plan du site est recalculé au plus une fois par heure.
export const revalidate = 3600;

const PAGE_SIZE = 48; // maximum accepté par l'API
const MAX_PAGES = 20; // garde-fou : au plus 960 événements

/** Événements à venir ou en cours, page par page. */
async function getUpcomingEvents(): Promise<Event[]> {
  const all: Event[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const response = await events.getAll({
      page,
      pageSize: PAGE_SIZE,
      upcoming: true,
    });
    if (!response.success) break;
    const data = response.data as { events?: Event[]; totalPages?: number };
    all.push(...(data.events || []));
    if (!data.events?.length || page >= (data.totalPages ?? 1)) break;
  }
  return all;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/events`, changeFrequency: "daily", priority: 0.9 },
    {
      url: `${SITE_URL}/auth/register`,
      changeFrequency: "yearly",
      priority: 0.5,
    },
    { url: `${SITE_URL}/auth/login`, changeFrequency: "yearly", priority: 0.3 },
    {
      url: `${SITE_URL}/legal/terms-of-use`,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${SITE_URL}/legal/privacy-policy`,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${SITE_URL}/legal/legal-notice`,
      changeFrequency: "yearly",
      priority: 0.2,
    },
  ];

  // Si l'API ne répond pas, le plan garde au moins les pages fixes.
  const upcoming = await getUpcomingEvents().catch(() => []);
  const eventPages: MetadataRoute.Sitemap = upcoming
    .filter((event) => event?.id)
    .map((event) => ({
      url: `${SITE_URL}/events/${event.id}`,
      changeFrequency: "weekly",
      priority: 0.8,
      images: event.image ? [event.image] : undefined,
    }));

  return [...staticPages, ...eventPages];
}
