"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  COOKIE_NAME,
  onConsentOpen,
  readConsent,
  saveConsent,
} from "@/lib/cookie-consent";
import styles from "./CookieConsent.module.scss";

export default function CookieConsent({ hasMobileSidebar = false }) {
  // Toujours false au premier rendu (serveur ET client) pour éviter tout mismatch d'hydratation
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setVisible(!readConsent());
    });

    const stopListening = onConsentOpen(() => setVisible(true));

    return () => {
      active = false;
      stopListening();
    };
  }, []);

  const choose = (optionalCookies) => {
    saveConsent(optionalCookies);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <section
      className={`${styles.banner} ${hasMobileSidebar ? styles.withMobileSidebar : ""}`}
      aria-label="Gestion des cookies"
    >
      <div className={styles.content}>
        <h2>Vos préférences de cookies</h2>
        <p>
          GetEvent utilise des cookies nécessaires pour sécuriser votre session.
          Google Maps (carte et suggestions d’adresses) n’est chargé qu’avec
          votre accord. <Link href="/legal/privacy-policy">En savoir plus</Link>
        </p>
      </div>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.secondary}
          onClick={() => choose(false)}
        >
          Refuser les optionnels
        </button>
        <button
          type="button"
          className={styles.primary}
          onClick={() => choose(true)}
        >
          Tout accepter
        </button>
      </div>
    </section>
  );
}

export { COOKIE_NAME, readConsent };
