"use client";

import { useEffect } from "react";
import { PAGE_NIGHT } from "@/lib/theme-colors";

// Demandes en cours (barre de navigation publique, page, mise en page…) :
// la dernière montée gagne ; quand il n'en reste aucune, on remet les valeurs
// d'origine du site.
const requests: { id: symbol; color: string }[] = [];
let original: { theme?: string; rootBg: string; bodyBg: string } | null = null;

function apply() {
  const root = document.documentElement;
  const body = document.body;
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  const current = requests[requests.length - 1];

  if (current) {
    if (!original) {
      original = {
        theme: meta?.content,
        rootBg: root.style.backgroundColor,
        bodyBg: body.style.backgroundColor,
      };
    }
    if (meta) meta.content = current.color;
    root.style.setProperty("--status-strip", current.color);
    root.style.backgroundColor = current.color;
    body.style.backgroundColor = current.color;
    return;
  }

  if (original) {
    if (meta && original.theme !== undefined) meta.content = original.theme;
    root.style.removeProperty("--status-strip");
    root.style.backgroundColor = original.rootBg;
    body.style.backgroundColor = original.bodyBg;
    original = null;
  }
}

/**
 * Pages dont le haut est sombre : la couleur de thème du site est claire
 * (#ecedef). Sur iPhone, Safari l'étale en fondu sous la barre d'état, ce qui
 * voile le haut de la page. Tant que le composant est monté, la couleur de
 * thème et le fond du document prennent la couleur du haut de la page.
 */
export default function DarkBrowserChrome({
  color = PAGE_NIGHT,
}: {
  color?: string;
}) {
  useEffect(() => {
    const id = Symbol("dark-browser-chrome");
    requests.push({ id, color });
    apply();

    return () => {
      const index = requests.findIndex((request) => request.id === id);
      if (index !== -1) requests.splice(index, 1);
      apply();
    };
  }, [color]);

  return null;
}
