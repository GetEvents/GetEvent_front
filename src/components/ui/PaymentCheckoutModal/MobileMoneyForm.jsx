"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2, Smartphone } from "lucide-react";
import { getPaymentStatus, sendMobileMoneyPayment } from "@/actions/payment";
import styles from "./style.module.scss";

export const OPERATORS = [
  { id: "mtn", label: "MTN" },
  { id: "moov", label: "Moov" },
  { id: "celtiis", label: "Celtiis" },
];

const POLL_INTERVAL_MS = 3000;
// Au-delà (3 min), on arrête de vérifier tout seul et on propose de relancer.
const MAX_POLLS = 60;

/** Chiffres du numéro, sans indicatif 229, 10 au plus. */
export const phoneDigits = (value) => {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("00229")) digits = digits.slice(5);
  else if (digits.startsWith("229") && digits.length > 10)
    digits = digits.slice(3);
  return digits.slice(0, 10);
};

/** « 0190000000 » → « 01 90 00 00 00 ». */
export const formatPhone = (value) =>
  phoneDigits(value).replace(/(\d{2})(?=\d)/g, "$1 ");

/**
 * Paiement Mobile Money sur GetEvent : opérateur + numéro, puis attente de la
 * validation sur le téléphone. `onPaid` est appelé une fois le paiement
 * approuvé (les billets sont alors créés côté serveur).
 */
export default function MobileMoneyForm({
  transactionId,
  totalLabel,
  onPaid,
  onRestart,
}) {
  const [operator, setOperator] = useState("");
  const [phone, setPhone] = useState("");
  const [step, setStep] = useState("form"); // form | sending | waiting | failed | timeout
  const [error, setError] = useState("");
  const pollTimer = useRef(null);
  const polls = useRef(0);
  const active = useRef(true);
  const onPaidRef = useRef(onPaid);

  useEffect(() => {
    onPaidRef.current = onPaid;
  }, [onPaid]);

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
      const result = await getPaymentStatus(transactionId);
      if (!active.current) return;

      if (result.status === "SUCCESS") {
        onPaidRef.current?.();
      } else if (result.status === "FAILED") {
        setStep("failed");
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
  }, [transactionId]);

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
    const result = await sendMobileMoneyPayment(
      transactionId,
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
          Le paiement a été refusé ou annulé sur votre téléphone. Recommencez
          l&apos;achat pour réessayer.
        </p>
        <div className={styles.momoStatusActions}>
          <button type="button" className={styles.payBtn} onClick={onRestart}>
            Recommencer
          </button>
        </div>
      </div>
    );
  }

  const isSending = step === "sending";

  return (
    <form className={styles.momoForm} onSubmit={handleSubmit} noValidate>
      <fieldset className={styles.momoFieldset} disabled={isSending}>
        <legend className={styles.fieldLabel}>Opérateur</legend>
        <div className={styles.operators} role="radiogroup">
          {OPERATORS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={operator === item.id}
              className={`${styles.operator} ${
                operator === item.id ? styles.operatorActive : ""
              }`}
              onClick={() => {
                setOperator(item.id);
                setError("");
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className={styles.fieldLabel} htmlFor="momo-phone">
        Numéro Mobile Money
      </label>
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
      />
      <p id="momo-phone-hint" className={styles.fieldHint}>
        Numéro à 10 chiffres. Vous recevrez une demande de validation sur ce
        téléphone.
      </p>

      {error && (
        <p className={styles.formError} role="alert">
          {error}
        </p>
      )}

      <button type="submit" className={styles.payBtn} disabled={isSending}>
        {isSending ? (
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
