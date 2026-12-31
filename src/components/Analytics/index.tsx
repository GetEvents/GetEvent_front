"use client";

import { useEffect } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

// Pages dont l'adresse contient un secret (jeton, lien de scan).
const SECRET_PATHS = ["/auth", "/scan", "/tickets/verify", "/orders"];

const isSecretPath = (path: string) =>
  SECRET_PATHS.some(
    (secret) => path === secret || path.startsWith(`${secret}/`),
  );

type UmamiPayload = { url?: string; referrer?: string };

const pathOf = (url: string) =>
  URL.canParse(url, window.location.origin)
    ? new URL(url, window.location.origin).pathname
    : "/auth";

/** Appelée par Umami avant chaque envoi : rien ne part des pages sensibles. */
const beforeSend = (_type: string, payload: UmamiPayload) => {
  if (payload.url && isSecretPath(pathOf(payload.url))) return null;
  if (payload.referrer && isSecretPath(pathOf(payload.referrer))) {
    return { ...payload, referrer: "" };
  }
  return payload;
};

/**
 * Mesure d'audience Umami : sans cookie ni donnée personnelle, sans les
 * paramètres d'URL, et jamais chargée sur les pages dont l'adresse est secrète.
 * data-domains : seules les visites sur getevents.fr sont comptées.
 */
export default function Analytics() {
  const pathname = usePathname();
  useEffect(() => {
    Object.assign(window, { geteventBeforeSend: beforeSend });
  }, []);
  if (isSecretPath(pathname)) return null;
  return (
    <Script
      src="https://cloud.umami.is/script.js"
      strategy="afterInteractive"
      data-website-id="c4a15d4f-8766-44df-9462-c376507e331c"
      data-domains="getevents.fr"
      data-exclude-search="true"
      data-exclude-hash="true"
      data-before-send="geteventBeforeSend"
    />
  );
}
