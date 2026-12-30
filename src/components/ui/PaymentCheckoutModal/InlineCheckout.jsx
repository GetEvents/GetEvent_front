"use client";

import { useSiteSettings } from "@/context/SiteSettingsContext";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ExternalLink,
  CreditCard,
  Loader2,
  Smartphone,
} from "lucide-react";
import { openFedaPayCheckout } from "@/lib/fedapay-checkout";
import { guestOrderPath } from "@/lib/guest-order";
import MobileMoneyForm from "./MobileMoneyForm";
import styles from "./style.module.scss";

const goToConfirmation = (transactionId) =>
  window.location.assign(
    `/tickets/callback?status=success&transactionId=${encodeURIComponent(
      String(transactionId),
    )}`,
  );

/** Page de paiement FedaPay (iframe) montée dans la page. */
function CardEmbed({ session, onOutcome }) {
  const embedRef = useRef(null);
  const onOutcomeRef = useRef(onOutcome);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    onOutcomeRef.current = onOutcome;
  }, [onOutcome]);

  useEffect(() => {
    const containerEl = embedRef.current;
    if (!containerEl) return undefined;
    let active = true;
    let iframeLoaded = false;

    const observer = new MutationObserver(() => {
      const iframe = containerEl.querySelector("iframe");
      if (!iframe) return;
      observer.disconnect();
      iframe.addEventListener(
        "load",
        () => {
          iframeLoaded = true;
          if (active) setStatus((s) => (s === "completed" ? s : "ready"));
        },
        { once: true },
      );
    });
    observer.observe(containerEl, { childList: true, subtree: true });

    openFedaPayCheckout(session, { container: containerEl }).then((outcome) => {
      if (!active) return;
      if (outcome === "completed") setStatus("completed");
      else onOutcomeRef.current?.(outcome);
    });

    // Iframe lente ou bloquée : on propose la page FedaPay hébergée.
    const slowTimer = window.setTimeout(() => {
      if (active && !iframeLoaded)
        setStatus((s) => (s === "loading" ? "slow" : s));
    }, 6000);

    return () => {
      active = false;
      observer.disconnect();
      window.clearTimeout(slowTimer);
    };
  }, [session]);

  return (
    <div className={`${styles.embedFrame} ${styles.inlineEmbed}`}>
      {status === "loading" && (
        <div className={styles.loader} aria-live="polite">
          <Loader2 size={26} className={styles.spin} aria-hidden="true" />
          <span>Chargement du paiement sécurisé…</span>
        </div>
      )}
      <div ref={embedRef} className={styles.embed} />

      {status === "slow" && session?.paymentUrl && (
        <div className={styles.fallbackOverlay} aria-live="polite">
          <AlertTriangle
            size={28}
            className={styles.fallbackIcon}
            aria-hidden="true"
          />
          <strong>Le module intégré FedaPay tarde à répondre</strong>
          <p>
            Continuez sur la page de paiement sécurisée FedaPay : votre
            réservation reste active.
          </p>
          <button
            type="button"
            className={styles.fallbackBtn}
            onClick={() => window.location.assign(session.paymentUrl)}
          >
            <span>Ouvrir la page sécurisée FedaPay</span>
            <ExternalLink size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {status === "completed" && (
        <div className={styles.done} aria-live="polite">
          <Loader2 size={30} className={styles.spin} aria-hidden="true" />
          <strong>Paiement reçu</strong>
          <span>Validation de vos billets en cours…</span>
        </div>
      )}
    </div>
  );
}

/**
 * Paiement affiché directement dans la page (sans modale) : choix Mobile
 * Money ou carte (si activée), puis un seul bouton « Payer ». `prepare()` crée la
 * réservation à ce moment-là et renvoie la session FedaPay
 * ({ paymentUrl, paymentTransactionId }), ou null si la commande est invalide.
 * `tone` : "dark" (carte sombre de la fiche) ou "light" (modale claire).
 */
export default function InlineCheckout({
  id,
  prepare,
  totalLabel,
  disabled = false,
  tone = "dark",
}) {
  const { cardPayments, purchases } = useSiteSettings();
  const [method, setMethod] = useState("momo");
  const [cardSession, setCardSession] = useState(null);
  const [preparingCard, setPreparingCard] = useState(false);
  // Achat sans compte : accès signé à la commande, renvoyé par `prepare()`.
  const guest = useRef(null);
  // Change à chaque « Recommencer » : nouvelle réservation au prochain clic.
  const [attempt, setAttempt] = useState(0);

  const prepareSession = async () => {
    const session = await prepare();
    guest.current = session?.guest ?? null;
    return session;
  };

  const handlePaid = (transactionId) =>
    guest.current
      ? window.location.assign(guestOrderPath(guest.current))
      : goToConfirmation(transactionId);

  const openHostedPage = async () => {
    if (preparingCard) return;
    setPreparingCard(true);
    const session = await prepareSession();
    setPreparingCard(false);
    if (session) setCardSession(session);
  };

  const handleCardOutcome = (outcome) => {
    if (outcome !== "redirected") setCardSession(null);
  };

  const chooseMethod = (next) => {
    if (cardSession) return;
    setMethod(next);
  };

  if (!purchases) {
    return (
      <p
        id={id}
        className={`${styles.closedNotice} ${
          tone === "dark" ? styles.closedNoticeDark : ""
        }`}
        role="status"
      >
        Les achats de billets sont momentanément suspendus. Réessayez plus tard.
      </p>
    );
  }

  return (
    <section
      id={id}
      className={`${styles.inlineCheckout} ${
        tone === "dark" ? styles.inlineDark : ""
      }`}
      aria-label="Paiement"
      data-disabled={disabled || undefined}
    >
      {cardPayments && (
        <div
          className={`${styles.methodPicker} ${styles.inlinePicker}`}
          role="radiogroup"
          aria-label="Moyen de paiement"
        >
          <button
            type="button"
            role="radio"
            aria-checked={method === "momo"}
            className={`${styles.methodOption} ${
              method === "momo" ? styles.methodOptionActive : ""
            }`}
            onClick={() => chooseMethod("momo")}
            disabled={disabled || Boolean(cardSession)}
          >
            <Smartphone size={20} aria-hidden="true" />
            <span>
              <strong>Mobile Money</strong>
              <small>MTN, Moov, Celtiis</small>
            </span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={method === "card"}
            className={`${styles.methodOption} ${
              method === "card" ? styles.methodOptionActive : ""
            }`}
            onClick={() => chooseMethod("card")}
            disabled={disabled || Boolean(cardSession)}
          >
            <CreditCard size={20} aria-hidden="true" />
            <span>
              <strong>Carte bancaire</strong>
              <small>Visa, Mastercard</small>
            </span>
          </button>
        </div>
      )}

      {cardSession ? (
        <>
          <button
            type="button"
            className={styles.linkBtn}
            onClick={() => setCardSession(null)}
          >
            Revenir au Mobile Money du Bénin
          </button>
          <CardEmbed session={cardSession} onOutcome={handleCardOutcome} />
        </>
      ) : method === "momo" ? (
        <div className={styles.inlinePane}>
          <MobileMoneyForm
            key={attempt}
            prepare={async () => {
              const session = await prepareSession();
              return session?.paymentTransactionId ?? null;
            }}
            totalLabel={totalLabel}
            getGuest={() => guest.current}
            onPaid={handlePaid}
            onRestart={() => setAttempt((n) => n + 1)}
            onOtherCountry={openHostedPage}
          />
        </div>
      ) : (
        <div className={styles.inlinePane}>
          <button
            type="button"
            className={styles.payBtn}
            onClick={openHostedPage}
            disabled={disabled || preparingCard}
          >
            {preparingCard ? (
              <>
                <Loader2 size={18} className={styles.spin} aria-hidden="true" />
                Préparation du paiement…
              </>
            ) : (
              `Payer ${totalLabel}`
            )}
          </button>
        </div>
      )}
    </section>
  );
}
