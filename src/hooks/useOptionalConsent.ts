"use client";

import { useSyncExternalStore } from "react";
import { hasOptionalConsent, onConsentChange } from "@/lib/cookie-consent";

/** Accord donné aux services optionnels (Google Maps). Faux côté serveur. */
export const useOptionalConsent = (): boolean =>
  useSyncExternalStore(onConsentChange, hasOptionalConsent, () => false);
