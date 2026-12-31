"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Globe, Loader2, Smartphone } from "lucide-react";
import { getGuestPaymentStatus, payGuestOrder } from "@/actions/guest";
import { getPaymentStatus, sendMobileMoneyPayment } from "@/actions/payment";
import {
  useAvailableOperators,
  useSiteSettings,
} from "@/context/SiteSettingsContext";
import {
  formatPhone,
  getNumberOperator,
  OPERATORS,
  phoneDigits,
} from "@/lib/benin-operators";
import styles from "./style.module.scss";

const POLL_INTERVAL_MS = 3000;
// Au-delà (3 min), on arrête de vérifier tout seul et on propose de relancer.
const MAX_POLLS = 60;
// Nouvel essai sur la même commande : FedaPay peut encore renvoyer l'échec
// précédent un moment. Le même motif est ignoré les 30 premières secondes.
const STALE_ERROR_POLLS = 10;

/**
 * Paiement Mobile Money sur GetEvent : opérateur + numéro, puis attente de la
 * validation sur le téléphone. `onPaid(transactionId)` est appelé une fois le
 * paiement approuvé (les billets sont alors créés côté serveur).
 *
 * Sans `transactionId`, `prepare()` crée la réservation au clic sur « Payer »
 * et renvoie l'id de la transaction (ou null si la commande est invalide).
 *
 * `getGuest()` : accès signé à la commande si elle est passée sans compte.
 *
 * `onOtherCountry()` : bouton « Autre pays » sous les opérateurs du Bénin, qui
 * ouvre la page FedaPay (Togo, Côte d'Ivoire, Sénégal, Niger).
 */
export default function MobileMoneyForm({
  transactionId,
  prepare,
  getGuest,
  totalLabel,
  onPaid,
  onRestart,
  onOtherCountry,
}) {
  const operators = useAvailableOperators();
  const { otherCountry } = useSiteSettings();
  const [openingOther, setOpeningOther] = useState(false);
  const [operator, setOperator] = useState("");
  const [phone, setPhone] = useState("");
  const [step, setStep] = useState("form"); // form | sending | waiting | failed | timeout
  const [error, setError] = useState("");
  // Motif d'échec donné par l'opérateur (via FedaPay).
  const [failure, setFailure] = useState("");
  const lastFailure = useRef("");
  const pollTimer = useRef(null);
  const polls = useRef(0);
  const active = useRef(true);
  const onPaidRef = useRef(onPaid);
  const txId = useRef(transactionId || null);
  const getGuestRef = useRef(getGuest);

  useEffect(() => {
    if (transactionId) txId.current = transactionId;
  }, [transactionId]);

  useEffect(() => {
    onPaidRef.current = onPaid;
    getGuestRef.current = getGuest;
  }, [onPaid, getGuest]);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      window.clearTimeout(pollTimer.current);
    };
  }, []);

  // Vérifie l'état toutes les 3 s jusqu'à l'approbation, le refus ou 3 min.
  const startPolling = useCallback(() => {
    const check = async () => {
      if (!active.current) return;
      polls.current += 1;
      const guest = getGuestRef.current?.();
      const result = guest
        ? await getGuestPaymentStatus(guest, operator)
        : await getPaymentStatus(txId.current, operator);
      if (!active.current) return;

      const reason = result.success ? result.message || "" : "";
      const isStale =
        reason === lastFailure.current && polls.current < STALE_ERROR_POLLS;

      if (result.status === "SUCCESS") {
        onPaidRef.current?.(txId.current);
      } else if (result.status === "FAILED") {
        setFailure(reason);
        setStep("failed");
      } else if (reason && !isStale) {
        // Commande toujours ouverte : retour au formulaire pour corriger.
        lastFailure.current = reason;
        setError(reason);
        setStep("form");
      } else if (polls.current >= MAX_POLLS) {
        setStep("timeout");
      } else {
        pollTimer.current = window.setTimeout(check, POLL_INTERVAL_MS);
      }
    };

    window.clearTimeout(pollTimer.current);
    polls.current = 0;
    setStep("waiting");
    pollTimer.current = window.setTimeout(check, POLL_INTERVAL_MS);
  }, [operator]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (step === "sending") return;

    if (!operator) {
      setError("Choisissez votre opérateur Mobile Money.");
      return;
    }
    if (phoneDigits(phone).length < 8) {
      setError("Saisissez votre numéro Mobile Money.");
      return;
    }

    setError("");
    setStep("sending");
    if (!txId.current && prepare) {
      const preparedId = await prepare();
      if (!active.current) return;
      if (!preparedId) {
        setStep("form");
        return;
      }
      txId.current = preparedId;
    }
    const guest = getGuest?.();
    const result = guest
      ? await payGuestOrder(guest, operator, phoneDigits(phone))
      : await sendMobileMoneyPayment(
          txId.current,
          operator,
          phoneDigits(phone),
        );
    if (!active.current) return;

    if (!result.success) {
      setStep("form");
      setError(result.message);
      return;
    }
    startPolling();
  };

  const handleOtherCountry = async () => {
    setError("");
    setOpeningOther(true);
    await onOtherCountry();
    if (active.current) setOpeningOther(false);
  };

  const backToForm = () => {
    window.clearTimeout(pollTimer.current);
    setStep("form");
  };

  if (step === "waiting" || step === "timeout") {
    const operatorLabel = OPERATORS.find((o) => o.id === operator)?.label;
    return (
      <div className={styles.momoStatus} aria-live="polite">
        {step === "waiting" ? (
          <Loader2 size={34} className={styles.spin} aria-hidden="true" />
        ) : (
          <Smartphone
            size={34}
            className={styles.momoStatusIcon}
            aria-hidden="true"
          />
        )}
        <strong>
          {step === "waiting"
            ? "Validez le paiement sur votre téléphone"
            : "Toujours en attente"}
        </strong>
        <p>
          {step === "waiting"
            ? `Une demande de ${totalLabel} a été envoyée au ${formatPhone(phone)} (${operatorLabel}). Confirmez-la avec votre code secret Mobile Money.`
            : "Nous n'avons pas encore reçu la confirmation. Si vous avez validé sur votre téléphone, vérifiez à nouveau."}
        </p>
        <div className={styles.momoStatusActions}>
          {step === "timeout" && (
            <button
              type="button"
              className={styles.payBtn}
              onClick={startPolling}
            >
              Vérifier à nouveau
            </button>
          )}
          <button type="button" className={styles.linkBtn} onClick={backToForm}>
            Je n&apos;ai rien reçu : changer de numéro
          </button>
        </div>
      </div>
    );
  }

  if (step === "failed") {
    return (
      <div className={styles.momoStatus} aria-live="polite">
        <AlertTriangle
          size={34}
          className={styles.momoStatusIconError}
          aria-hidden="true"
        />
        <strong>Paiement refusé</strong>
        <p>
          {failure || "Le paiement a été refusé ou annulé sur votre téléphone."}{" "}
          Recommencez l&apos;achat pour réessayer.
        </p>
        <div className={styles.momoStatusActions}>
          <button type="button" className={styles.payBtn} onClick={onRestart}>
            Recommencer
          </button>
        </div>
      </div>
    );
  }

  const isSending = step === "sending" || openingOther;
  const operatorName = OPERATORS.find((o) => o.id === operator)?.label;
  const numberOperator = getNumberOperator(phoneDigits(phone));
  const otherNetwork =
    operator && numberOperator && numberOperator !== operator
      ? OPERATORS.find((o) => o.id === numberOperator)?.label
      : null;

  const otherCountryButton = onOtherCountry && otherCountry && (
    <button
      type="button"
      className={styles.otherCountryBtn}
      onClick={handleOtherCountry}
      disabled={isSending}
    >
      {openingOther ? (
        <Loader2 size={18} className={styles.spin} aria-hidden="true" />
      ) : (
        <Globe size={18} aria-hidden="true" />
      )}
      {openingOther ? "Ouverture de FedaPay…" : "Autre pays"}
    </button>
  );

  // Tous les opérateurs coupés par un administrateur.
  if (operators.length === 0) {
    return (
      <div className={styles.momoForm}>
        <p className={styles.fieldHint} role="status">
          Le Mobile Money du Bénin est momentanément indisponible. Réessayez
          plus tard.
        </p>
        {otherCountryButton}
      </div>
    );
  }

  return (
    <form className={styles.momoForm} onSubmit={handleSubmit} noValidate>
      <fieldset className={styles.momoFieldset} disabled={isSending}>
        <legend className={styles.fieldLabel}>
          Opérateur
          <span className={styles.required} aria-hidden="true">
            *
          </span>
        </legend>
        <div
          className={styles.operators}
          role="radiogroup"
          aria-label="Opérateur"
          aria-required="true"
        >
          {operators.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={operator === item.id}
              aria-label={item.label}
              style={{ backgroundColor: item.color }}
              className={`${styles.operator} ${
                operator === item.id ? styles.operatorActive : ""
              }`}
              onClick={() => {
                setOperator(item.id);
                setError("");
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.logo} alt="" className={styles.operatorLogo} />
              {operator === item.id && (
                <span className={styles.operatorCheck} aria-hidden="true">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </button>
          ))}
        </div>
        {otherCountryButton}
      </fieldset>

      <label className={styles.fieldLabel} htmlFor="momo-phone">
        Numéro Mobile Money
        <span className={styles.required} aria-hidden="true">
          *
        </span>
      </label>
      <div
        className={`${styles.phoneField} ${
          phoneDigits(phone).length === 10 ? styles.phoneFieldValid : ""
        }`}
      >
        <span className={styles.phonePrefix} aria-hidden="true">
          <Smartphone size={16} />
          +229
        </span>
        <input
          id="momo-phone"
          className={styles.phoneInput}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="01 90 00 00 00"
          value={formatPhone(phone)}
          onChange={(event) => {
            setPhone(phoneDigits(event.target.value));
            setError("");
          }}
          disabled={isSending}
          aria-describedby="momo-phone-hint"
          aria-invalid={Boolean(error) || undefined}
          required
        />
        {phoneDigits(phone).length === 10 && (
          <Check
            size={18}
            strokeWidth={3}
            className={styles.phoneOk}
            aria-hidden="true"
          />
        )}
      </div>
      <p id="momo-phone-hint" className={styles.fieldHint}>
        Numéro à 10 chiffres. Vous recevrez une demande de validation sur ce
        téléphone.
      </p>
      {otherNetwork && !error && (
        <p className={styles.networkHint} role="status">
          Ce numéro semble être un numéro {otherNetwork}. Vérifiez qu&apos;il a
          bien un compte Mobile Money {operatorName}.
        </p>
      )}

      {error && (
        <p className={styles.formError} role="alert">
          {error}
        </p>
      )}

      <button type="submit" className={styles.payBtn} disabled={isSending}>
        {step === "sending" ? (
          <>
            <Loader2 size={18} className={styles.spin} aria-hidden="true" />
            Envoi de la demande…
          </>
        ) : (
          `Payer ${totalLabel}`
        )}
      </button>
    </form>
  );
}
