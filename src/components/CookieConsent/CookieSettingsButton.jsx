"use client";

import { openConsentBanner } from "@/lib/cookie-consent";
import styles from "./CookieConsent.module.scss";

/** Permet de changer d'avis sur les cookies à tout moment. */
export default function CookieSettingsButton() {
  return (
    <button
      type="button"
      className={styles.settingsButton}
      onClick={openConsentBanner}
    >
      Modifier mes choix de cookies
    </button>
  );
}
