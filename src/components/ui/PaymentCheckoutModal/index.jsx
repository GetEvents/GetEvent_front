"use client";

import { useCardPayments } from "@/context/SiteSettingsContext";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  CreditCard,
  ExternalLink,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";
import { openFedaPayCheckout } from "@/lib/fedapay-checkout";
import MobileMoneyForm from "./MobileMoneyForm";
import styles from "./style.module.scss";

const emptySubscribe = () => () => {};

const getSteps = (cardPayments) => [
  cardPayments
    ? "Choisissez Mobile Money ou carte"
    : "Choisissez votre opérateur Mobile Money",
  "Validez le paiement sur votre téléphone",
  "Votre billet QR arrive dans « Mes billets »",
];

const formatAmount = (amount, currency) =>
  `${Number(amount || 0).toLocaleString("fr-FR")} ${currency || "XOF"}`;

/**
 * Modale de paiement aux couleurs de GetEvent : récapitulatif de la commande
 * (bloc sombre) et, à côté, le paiement :
 *  - Mobile Money : opérateur et numéro saisis chez nous, la demande arrive
 *    sur le téléphone de l'acheteur (MobileMoneyForm) ;
 *  - autre pays (et carte, si activée) : page FedaPay intégrée (iframe).
 *
 * `onClose(outcome)` : "dismissed" (fermé sans payer), "failed" (paiement
 * Mobile Money refusé) ou "redirected" (repli sur la page FedaPay). Après un
 * paiement réussi, le navigateur part vers la page de confirmation.
 */
export default function PaymentCheckoutModal({ session, summary, onClose }) {
  const cardPayments = useCardPayments();
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const embedRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const [status, setStatus] = useState("loading");
  // Mobile Money du Bénin : notre formulaire ; le reste, dans FedaPay.
  const canUseMobileMoney = Boolean(session?.paymentTransactionId);
  const [method, setMethod] = useState(canUseMobileMoney ? "momo" : "card");

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Bloque le défilement de la page tant que la modale est ouverte.
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  // Monte le formulaire FedaPay dans le conteneur une fois la modale affichée.
  useEffect(() => {
    if (!isMounted || method !== "card" || !embedRef.current) return undefined;
    let active = true;
    const containerEl = embedRef.current;
    let iframeLoaded = false;
    let observedIframe = null;

    const markIframeLoaded = () => {
      iframeLoaded = true;
      if (active) setStatus((s) => (s === "completed" ? s : "ready"));
    };

    const bindIframe = () => {
      const iframe = containerEl.querySelector("iframe");
      if (iframe && iframe !== observedIframe) {
        observedIframe = iframe;
        iframe.addEventListener("load", markIframeLoaded, { once: true });
      }
    };

    const observer = new MutationObserver(bindIframe);
    observer.observe(containerEl, { childList: true, subtree: true });
    bindIframe();

    openFedaPayCheckout(session, { container: containerEl }).then((outcome) => {
      if (!active) return;
      if (outcome === "completed") setStatus("completed");
      else onCloseRef.current?.(outcome);
    });

    // Si l'iframe Checkout.js ne répond pas (ex. sandbox-checkout.fedapay.com lent
    // ou bloqueur tiers), on propose immédiatement le repli vers la page hébergée.
    const slowTimer = window.setTimeout(() => {
      if (active && !iframeLoaded) {
        setStatus((s) => (s === "loading" ? "slow" : s));
      }
    }, 6000);

    return () => {
      active = false;
      observer.disconnect();
      if (observedIframe) {
        observedIframe.removeEventListener("load", markIframeLoaded);
      }
      window.clearTimeout(slowTimer);
    };
  }, [isMounted, method, session]);

  const handleOpenHostedFallback = () => {
    if (!session?.paymentUrl) return;
    window.location.assign(session.paymentUrl);
  };

  const openHostedPage = () => {
    if (method === "card") return;
    setStatus("loading");
    setMethod("card");
  };

  // Paiement approuvé : les billets sont créés, on affiche la confirmation.
  const handleMobileMoneyPaid = () => {
    setStatus("completed");
    window.location.assign(
      `/tickets/callback?status=success&transactionId=${encodeURIComponent(
        String(session.paymentTransactionId),
      )}`,
    );
  };

  const isCompleted = status === "completed";

  useEffect(() => {
    if (isCompleted) return undefined;
    const handleKey = (event) => {
      if (event.key === "Escape") onCloseRef.current?.("dismissed");
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [isCompleted]);

  if (!isMounted) return null;

  const quantity = summary?.quantity || 1;
  const total = (Number(summary?.unitPrice) || 0) * quantity;

  return createPortal(
    <div className={styles.overlay} role="presentation">
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-modal-title"
      >
        {/* ---- Récapitulatif (bloc sombre) ---- */}
        <aside className={styles.recap}>
          <p className={styles.kicker}>
            <LockKeyhole size={13} aria-hidden="true" />
            Paiement sécurisé
          </p>
          <h2 id="payment-modal-title" className={styles.title}>
            {summary?.title || "Votre commande"}
          </h2>

          <dl className={styles.order}>
            <div>
              <dt>Billets</dt>
              <dd>× {quantity}</dd>
            </div>
            <div>
              <dt>Prix unitaire</dt>
              <dd>{formatAmount(summary?.unitPrice, summary?.currency)}</dd>
            </div>
          </dl>

          <div className={styles.total}>
            <span className={styles.totalLabel}>Total</span>
            <span className={styles.totalValue}>
              {formatAmount(total, summary?.currency)}
            </span>
            <span className={styles.totalHint}>
              Hors frais de service FedaPay
            </span>
          </div>

          <ol className={styles.steps}>
            {getSteps(cardPayments).map((step, index) => (
              <li key={step}>
                <span className={styles.stepNumber}>{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>

          <div className={styles.methods}>
            <span className={styles.method}>
              <Smartphone size={13} aria-hidden="true" />
              Mobile Money
            </span>
            {cardPayments && (
              <span className={styles.method}>
                <CreditCard size={13} aria-hidden="true" />
                Carte
              </span>
            )}
          </div>
        </aside>

        {/* ---- Formulaire FedaPay intégré ---- */}
        <section
          className={styles.checkout}
          aria-label="Formulaire de paiement"
        >
          <header className={styles.checkoutHeader}>
            <span className={styles.secured}>
              <ShieldCheck size={15} aria-hidden="true" />
              Opéré par FedaPay
            </span>
            <div className={styles.headerActions}>
              {!isCompleted && method === "card" && session?.paymentUrl && (
                <button
                  type="button"
                  className={styles.hostedLinkBtn}
                  onClick={handleOpenHostedFallback}
                >
                  <span>Page FedaPay</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </button>
              )}
              {!isCompleted && (
                <button
                  type="button"
                  className={styles.closeBtn}
                  onClick={() => onClose?.("dismissed")}
                  aria-label="Fermer le paiement"
                >
                  <X size={18} />
                </button>
              )}
            </div>
          </header>

          {cardPayments && !isCompleted && canUseMobileMoney && (
            <div
              className={styles.methodPicker}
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
                onClick={() => setMethod("momo")}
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
                onClick={openHostedPage}
              >
                <CreditCard size={20} aria-hidden="true" />
                <span>
                  <strong>Carte bancaire</strong>
                  <small>Visa, Mastercard</small>
                </span>
              </button>
            </div>
          )}

          {!cardPayments &&
            !isCompleted &&
            canUseMobileMoney &&
            method === "card" && (
              <button
                type="button"
                className={styles.linkBtn}
                onClick={() => setMethod("momo")}
              >
                Revenir au Mobile Money du Bénin
              </button>
            )}

          {method === "momo" ? (
            <div className={styles.momoPane}>
              {isCompleted ? (
                <div className={styles.done} aria-live="polite">
                  <Loader2
                    size={30}
                    className={styles.spin}
                    aria-hidden="true"
                  />
                  <strong>Paiement reçu</strong>
                  <span>Validation de vos billets en cours…</span>
                </div>
              ) : (
                <MobileMoneyForm
                  transactionId={session.paymentTransactionId}
                  totalLabel={formatAmount(total, summary?.currency)}
                  onPaid={handleMobileMoneyPaid}
                  onRestart={() => onClose?.("failed")}
                  onOtherCountry={openHostedPage}
                />
              )}
            </div>
          ) : (
            <div className={styles.embedFrame}>
              {status === "loading" && (
                <div className={styles.loader} aria-live="polite">
                  <Loader2
                    size={26}
                    className={styles.spin}
                    aria-hidden="true"
                  />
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
                    Continuez sans attendre sur la page de paiement sécurisée
                    FedaPay : votre réservation reste active.
                  </p>
                  <button
                    type="button"
                    className={styles.fallbackBtn}
                    onClick={handleOpenHostedFallback}
                  >
                    <span>Ouvrir la page sécurisée FedaPay</span>
                    <ExternalLink size={16} aria-hidden="true" />
                  </button>
                </div>
              )}

              {isCompleted && (
                <div className={styles.done} aria-live="polite">
                  <Loader2
                    size={30}
                    className={styles.spin}
                    aria-hidden="true"
                  />
                  <strong>Paiement reçu</strong>
                  <span>Validation de vos billets en cours…</span>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>,
    document.body,
  );
}
