"use client";

import { useScrollToHash } from "@/hooks/useScrollToHash";

/** Ouvre la page à la partie indiquée dans l'adresse. */
export default function ScrollToSection() {
  useScrollToHash();
  return null;
}
