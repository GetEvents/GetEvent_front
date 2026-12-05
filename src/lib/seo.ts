import type { Metadata } from "next";

/** Adresse publique du site, sans barre finale. */
// `process` n'existe pas dans les tests exécutés dans le navigateur ; Next.js
// remplace de toute façon la variable par sa valeur au moment du build.
export const SITE_URL = (
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_SITE_URL) ||
  "https://getevents.fr"
).replace(/\/+$/, "");

/** Image d'aperçu par défaut (1200×630) affichée lors d'un partage du lien. */
export const DEFAULT_SHARE_IMAGE = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: "GetEvent : créez votre événement et vendez vos billets en ligne, avec paiement Mobile Money et billets QR code",
};

type ShareImage = {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
};

/**
 * Balises Open Graph et Twitter d'une page. Next.js remplace en entier
 * `openGraph` et `twitter` d'un segment parent : chaque page publique les
 * redonne donc au complet, avec son propre titre et sa propre URL.
 */
export function shareMetadata({
  title,
  description,
  path,
  image = DEFAULT_SHARE_IMAGE,
}: {
  title: string;
  description: string;
  path: string;
  image?: ShareImage;
}): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      type: "website",
      locale: "fr_FR",
      siteName: "GetEvent",
      title,
      description,
      url: path,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image.url],
    },
  };
}
