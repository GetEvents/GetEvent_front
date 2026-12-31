"use client";

import { useState } from "react";
import Link from "next/link";
import { PLATFORM_FEE_PERCENT, ticketPrice } from "@/lib/fees";
import { usePayoutTiming } from "@/context/SiteSettingsContext";
import styles from "./Simulator.module.scss";

const formatXof = (value) => `${value.toLocaleString("fr-FR")} F`;

const PAYERS = [
  { buyerPays: false, label: "Vous", hint: "retirée de vos ventes" },
  { buyerPays: true, label: "Les participants", hint: "ajoutée au prix" },
];

/** Un montant réglable au clavier ou au curseur (le curseur s'arrête à `max`). */
function Amount({ id, label, unit, value, onChange, max, step, limit }) {
  const update = (e) => {
    const next = Math.floor(Number(e.target.value.replace(/\D/g, "")));
    onChange(Math.min(limit, next));
  };

  return (
    <div className={styles.amount}>
      <div className={styles.amountHead}>
        <label htmlFor={id}>{label}</label>
        <span className={styles.field}>
          <input
            id={id}
            type="text"
            inputMode="numeric"
            value={value.toLocaleString("fr-FR")}
            onChange={update}
          />
          {unit && <span aria-hidden="true">{unit}</span>}
        </span>
      </div>
      <input
        type="range"
        aria-label={`${label}, curseur`}
        min="0"
        max={max}
        step={step}
        value={Math.min(value, max)}
        onChange={update}
        style={{ "--fill": `${(Math.min(value, max) / max) * 100}%` }}
      />
    </div>
  );
}

/** Simulateur de recettes : mêmes calculs que la vente d'un vrai billet. */
export default function Simulator() {
  const payoutTiming = usePayoutTiming();
  const [price, setPrice] = useState(2000);
  const [quantity, setQuantity] = useState(120);
  const [buyerPays, setBuyerPays] = useState(false);

  const { shown, organizer } = ticketPrice(price, buyerPays);
  const fee = shown - organizer;

  return (
    <section className={styles.sim} aria-label="Simulateur de recettes">
      <div className={styles.controls}>
        <h3>Simulez vos recettes</h3>
        <Amount
          id="simPrice"
          label="Votre prix par billet"
          unit="F"
          value={price}
          onChange={setPrice}
          max={20000}
          step={500}
          limit={1000000}
        />
        <Amount
          id="simQty"
          label="Billets vendus"
          value={quantity}
          onChange={setQuantity}
          max={500}
          step={10}
          limit={100000}
        />
        <fieldset className={styles.payer}>
          <legend>Qui paie la commission ?</legend>
          <div>
            {PAYERS.map((option) => (
              <label key={option.label}>
                <input
                  type="radio"
                  name="simPayer"
                  checked={buyerPays === option.buyerPays}
                  onChange={() => setBuyerPays(option.buyerPays)}
                />
                <strong>{option.label}</strong>
                <span>{option.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className={styles.result}>
        <p className={styles.net} aria-live="polite">
          <span>Vous touchez</span>
          <strong>{formatXof(organizer * quantity)}</strong>
          <span>
            {buyerPays
              ? "Vous gardez 100 % de votre prix"
              : `Vous gardez ${100 - PLATFORM_FEE_PERCENT} % de vos ventes`}
          </span>
        </p>

        <div className={styles.ticket}>
          <div>
            <span>Pour vous, par billet</span>
            <strong>{formatXof(organizer)}</strong>
          </div>
          <div>
            <span>GetEvent, {PLATFORM_FEE_PERCENT}&nbsp;%</span>
            <strong>{formatXof(fee)}</strong>
          </div>
        </div>

        <dl className={styles.lines}>
          <div>
            <dt>Prix affiché du billet</dt>
            <dd>{formatXof(shown)}</dd>
          </div>
          <div>
            <dt>Total payé par les participants</dt>
            <dd>{formatXof(shown * quantity)}</dd>
          </div>
          <div>
            <dt>Commission GetEvent</dt>
            <dd>{formatXof(fee * quantity)}</dd>
          </div>
        </dl>
        <small>
          Retirable en Mobile Money {payoutTiming} de l&apos;événement. Hors
          frais de service FedaPay, affichés à l&apos;acheteur au moment du
          paiement.
        </small>
        <Link href="/events/new" className={styles.cta}>
          Créer mon événement
        </Link>
      </div>
    </section>
  );
}
