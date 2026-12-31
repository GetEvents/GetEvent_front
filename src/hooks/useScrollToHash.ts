import { useEffect } from "react";

/**
 * Arrivée sur une adresse avec ancre (/#faq, /legal/…#vos-droits) : la page est
 * derrière loading.tsx, donc le défilement a lieu avant qu'elle soit affichée
 * et reste en haut. On défile vers l'ancre une fois la page montée.
 */
export function useScrollToHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return undefined;
    const frame = requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
}
