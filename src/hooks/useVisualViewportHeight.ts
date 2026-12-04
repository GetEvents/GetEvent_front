"use client";

import { useEffect } from "react";

// Écart (px) au-delà duquel on considère que le clavier virtuel est ouvert.
const KEYBOARD_THRESHOLD = 120;

/**
 * Hauteur réellement visible de l'écran, clavier compris.
 *
 * Sur iPhone, Safari ne réduit pas 100vh / 100dvh quand le clavier s'ouvre :
 * le clavier passe par-dessus la page. Une page plein écran garde donc son
 * bas « théorique » et un grand vide apparaît entre le champ et le clavier.
 *
 * Ce hook expose sur <html> la hauteur visible (`--visual-vh`), le décalage
 * de la zone visible depuis le haut de la fenêtre (`--visual-top` : Safari
 * fait défiler cette zone quand le clavier s'ouvre) et l'attribut
 * `data-keyboard-open` quand le clavier est ouvert.
 */
export function useVisualViewportHeight(enabled = true) {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!enabled || !viewport) return;

    const root = document.documentElement;
    const update = () => {
      root.style.setProperty("--visual-vh", `${Math.round(viewport.height)}px`);
      root.style.setProperty(
        "--visual-top",
        `${Math.max(0, Math.round(viewport.offsetTop))}px`,
      );
      const keyboardOpen =
        window.innerHeight - viewport.height > KEYBOARD_THRESHOLD;
      if (keyboardOpen) {
        root.setAttribute("data-keyboard-open", "");
      } else {
        root.removeAttribute("data-keyboard-open");
      }
    };

    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      root.style.removeProperty("--visual-vh");
      root.style.removeProperty("--visual-top");
      root.removeAttribute("data-keyboard-open");
    };
  }, [enabled]);
}
