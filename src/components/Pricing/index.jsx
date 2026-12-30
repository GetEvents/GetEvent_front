"use client";

import { useState } from "react";
import { PLATFORM_FEE_PERCENT, splitSale } from "@/lib/fees";
import styles from "./Pricing.module.scss";

const formatXof = (value) => `${value.toLocaleString("fr-FR")} F`;

export default function PricingSection() {
  const [price, setPrice] = useState(2000);
  const [quantity, setQuantity] = useState(120);

  const { total, fee, organizer } = splitSale(price * quantity);

  return (
    <div className={styles.pricingSection}>
      <div className={styles.head}>
        <span className={styles.tag}>Tarifs</span>
        <h2>L&apos;argent, en clair, avant de publier</h2>
        <p>
          Ce que coûte GetEvent et ce que vous touchez, sans avoir à créer de
          compte pour le savoir.
        </p>
      </div>

      <div className={styles.grid}>
        <div className={styles.card}>
          <h3>Événements gratuits</h3>
          <div className={styles.big}>0 F</div>
          <p>
            Aucuns frais, aucune commission. Idéal pour les ateliers, rencontres
            et événements communautaires.
          </p>
        </div>
        <div className={styles.card}>
          <h3>Événements payants</h3>
          <div className={styles.big}>
            {PLATFORM_FEE_PERCENT} % <span>/ billet</span>
          </div>
          <p>
            À votre charge ou ajoutés au prix du billet : vous choisissez en
            publiant. Aucun abonnement.
          </p>
        </div>
        <div className={styles.card}>
          <h3>Retraits</h3>
          <div className={styles.big}>Mobile Money</div>
          <p>
            Vos ventes se retirent depuis le tableau de bord, 24 h après la fin
            de l&apos;événement.
          </p>
        </div>
      </div>

      <div className={styles.sim} aria-label="Simulateur de recettes">
        <div>
          <h3>Simulez vos recettes</h3>
          <label htmlFor="simPrice">
            Prix du billet :{" "}
            <span className={styles.val}>{formatXof(price)}</span>
          </label>
          <input
            type="range"
            id="simPrice"
            min="0"
            max="20000"
            step="500"
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
          />
          <label htmlFor="simQty">
            Billets vendus : <span className={styles.val}>{quantity}</span>
          </label>
          <input
            type="range"
            id="simQty"
            min="0"
            max="500"
            step="10"
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
          />
          <small>
            Déplacez les curseurs : le détail se met à jour tout de suite.
          </small>
        </div>
        <div>
          <h3>Ce que vous touchez</h3>
          <div className={styles.lines} aria-live="polite">
            <div>
              <span>Recettes brutes</span>
              <b>{formatXof(total)}</b>
            </div>
            <div>
              <span>Commission GetEvent ({PLATFORM_FEE_PERCENT} %)</span>
              <span className={styles.neg}>− {formatXof(fee)}</span>
            </div>
            <div className={styles.total}>
              <span>Net retirable en Mobile Money</span>
              <span>{formatXof(organizer)}</span>
            </div>
          </div>
          <small>
            Commission à votre charge. Hors frais de service FedaPay, affichés à
            l&apos;acheteur au moment du paiement.
          </small>
        </div>
      </div>
    </div>
  );
}
