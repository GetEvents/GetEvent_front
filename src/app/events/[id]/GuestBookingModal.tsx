"use client";

import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { GuestBuyer } from "@/lib/guest-order";
import GuestBuyerFields from "@/components/GuestBuyerFields";
import styles from "./style.module.scss";

interface GuestBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: number;
  /** « 2 billets · 4 000 FCFA » */
  summary: string;
  buyer: GuestBuyer;
  // eslint-disable-next-line no-unused-vars
  onBuyerChange: (buyer: GuestBuyer) => void;
  accountExists: boolean;
  error: string;
  isPending: boolean;
  submitLabel: string;
  onSubmit: () => void;
  /** Champs ajoutés sous les coordonnées : noms des participants, conditions. */
  children: ReactNode;
  /** Paiement, affiché à la place du formulaire (billets payants). */
  payment?: ReactNode;
  /** Revenir aux coordonnées ; absent quand la commande est déjà créée. */
  onEdit?: () => void;
}

/**
 * Réservation sans compte, ouverte au clic sur « Réserver ». Fermée, elle reste
 * montée : un paiement en attente sur le téléphone continue d'être suivi.
 */
export default function GuestBookingModal({
  isOpen,
  onClose,
  eventId,
  summary,
  buyer,
  onBuyerChange,
  accountExists,
  error,
  isPending,
  submitLabel,
  onSubmit,
  children,
  payment,
  onEdit,
}: GuestBookingModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return undefined;
    dialog.showModal();
    dialog.querySelector("input")?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      dialog.close();
    };
  }, [isOpen]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isPending) onSubmit();
  };

  const errorMessage = error && (
    <p className={styles.guestError} role="alert">
      {error}
    </p>
  );

  return createPortal(
    <dialog
      ref={dialogRef}
      className={styles.guestModal}
      aria-labelledby="guest-booking-title"
      // Touche Échap.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // Clic en dehors de la fenêtre.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.guestModalBody}>
        <div className={styles.guestModalHeader}>
          <div>
            <h2 id="guest-booking-title" className={styles.guestModalTitle}>
              {payment ? "Paiement" : "Vos coordonnées"}
            </h2>
            <p className={styles.guestHint}>{summary}</p>
          </div>
          <button
            type="button"
            className={styles.guestModalClose}
            onClick={onClose}
            aria-label="Fermer"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {payment ? (
          <>
            <p className={styles.guestRecap}>
              <span>
                Billets envoyés à <strong>{buyer.email.trim()}</strong>
              </span>
              {onEdit && (
                <button type="button" onClick={onEdit} disabled={isPending}>
                  Modifier
                </button>
              )}
            </p>
            {errorMessage}
            {payment}
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <GuestBuyerFields
              eventId={eventId}
              value={buyer}
              onChange={onBuyerChange}
              accountExists={accountExists}
              disabled={isPending}
            />
            {children}
            {errorMessage}
            <button
              type="submit"
              className={`${styles.button} ${styles.primary}`}
              disabled={isPending}
            >
              {isPending ? "Préparation..." : submitLabel}
            </button>
          </form>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
