"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Button from "@/components/ui/button";
import { PLATFORM_FEE_PERCENT, ticketPrice } from "@/lib/fees";
import styles from "./style.module.scss";

const money = (amount) => `${amount.toLocaleString("fr-FR")} F`;

const OPTIONS = [
  {
    feePaidByBuyer: false,
    title: "Je la prends en charge",
    text: "Vos prix ne changent pas. Elle est retenue sur vos ventes.",
  },
  {
    feePaidByBuyer: true,
    title: "Les participants la paient",
    text: "Elle s'ajoute à vos prix. Le prix total est affiché partout.",
  },
];

/**
 * Demande à l'organisateur qui paie la commission, au moment de publier.
 * `tickets` : [{ name, price }], prix saisis par l'organisateur.
 */
export default function FeePayerModal({
  tickets,
  initialValue = false,
  confirmLabel = "Publier",
  onConfirm,
  onClose,
}) {
  const [feePaidByBuyer, setFeePaidByBuyer] = useState(initialValue);
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    dialogRef.current?.querySelector("input:checked")?.focus();
    const handleKey = (event) => {
      if (event.key === "Escape") onCloseRef.current?.();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  const paidTickets = tickets.filter(({ price }) => Number(price) > 0);

  return createPortal(
    <div className={styles.overlay} onClick={onClose}>
      <div
        ref={dialogRef}
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fee-payer-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="fee-payer-title" className={styles.title}>
          Qui paie la commission GetEvent&nbsp;?
        </h2>
        <p className={styles.intro}>
          {PLATFORM_FEE_PERCENT} % par billet vendu.
        </p>

        <fieldset className={styles.options}>
          <legend className={styles.srOnly}>Qui paie la commission</legend>
          {OPTIONS.map((option) => (
            <label
              key={option.title}
              className={`${styles.option} ${
                feePaidByBuyer === option.feePaidByBuyer
                  ? styles.optionActive
                  : ""
              }`}
            >
              <input
                type="radio"
                name="feePayer"
                checked={feePaidByBuyer === option.feePaidByBuyer}
                onChange={() => setFeePaidByBuyer(option.feePaidByBuyer)}
              />
              <span className={styles.optionBody}>
                <strong>{option.title}</strong>
                <span>{option.text}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <table className={styles.table} aria-live="polite">
          <thead>
            <tr>
              <th scope="col">Billet</th>
              <th scope="col">Prix affiché</th>
              <th scope="col">Vous recevez</th>
            </tr>
          </thead>
          <tbody>
            {paidTickets.map((ticket, index) => {
              const { shown, organizer } = ticketPrice(
                ticket.price,
                feePaidByBuyer,
              );
              return (
                <tr key={index}>
                  <th scope="row">{ticket.name}</th>
                  <td>{money(shown)}</td>
                  <td>{money(organizer)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className={styles.actions}>
          <Button type="button" variant="outline-dark" onClick={onClose}>
            Annuler
          </Button>
          <Button
            type="button"
            variant="accent"
            onClick={() => onConfirm(feePaidByBuyer)}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
