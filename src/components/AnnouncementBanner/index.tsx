"use client";

import { useSyncExternalStore } from "react";
import { Info, X } from "lucide-react";
import { useSiteSettings } from "@/context/SiteSettingsContext";
import styles from "./style.module.scss";

const STORAGE_KEY = "getevent-announcement-dismissed";
const CHANGE_EVENT = "ge-announcement-change";

const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
};

const readDismissed = () => {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

/**
 * Message d'information écrit par un administrateur. Fermé, il ne revient pas
 * pendant la visite, sauf si le message change.
 */
export default function AnnouncementBanner({
  isLoggedIn = false,
}: {
  isLoggedIn?: boolean;
}) {
  const { announcement } = useSiteSettings();
  const dismissed = useSyncExternalStore(subscribe, readDismissed, () => null);

  if (!announcement || dismissed === announcement) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(STORAGE_KEY, announcement);
    } catch {
      // Stockage bloqué : le message reste affiché.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  };

  return (
    <aside
      className={`${styles.banner} ${isLoggedIn ? styles.withSidebar : ""}`}
      aria-label="Message d'information"
    >
      <Info size={18} aria-hidden="true" />
      <p>{announcement}</p>
      <button type="button" onClick={dismiss} aria-label="Fermer le message">
        <X size={18} aria-hidden="true" />
      </button>
    </aside>
  );
}
