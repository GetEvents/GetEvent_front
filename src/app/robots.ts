import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/**
 * Les robots peuvent parcourir les pages publiques. Les espaces réservés aux
 * comptes (tableau de bord, billets, messagerie…) et les étapes techniques de
 * connexion ne leur apportent rien : ils sont exclus.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard",
        "/settings",
        "/messages",
        "/tickets",
        "/favorites",
        "/events/new",
        "/events/*/edit",
        "/auth/callback",
        "/auth/verify-email",
        "/auth/forgot-password",
        "/auth/reset-password",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
