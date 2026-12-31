"use client";

import Image from "next/image";
import { Check, Globe } from "lucide-react";
import {
  useAvailableOperators,
  useSiteSettings,
} from "@/context/SiteSettingsContext";
import { PLATFORM_FEE_PERCENT } from "@/lib/fees";
import Simulator from "./Simulator";
import styles from "./Pricing.module.scss";

// Compris dans la commission, et dans les événements gratuits.
const INCLUDED = [
  "Plusieurs types de billets : Standard, VIP…",
  "Billets avec QR code envoyés par e-mail",
  "Contrôle des entrées au téléphone",
  "Liens de scan pour votre équipe",
  "Rappel automatique la veille",
  "Discussion avec les participants",
];

export default function PricingSection() {
  const operators = useAvailableOperators();
  const { otherCountry, payoutDelay } = useSiteSettings();

  return (
    <div className={styles.pricingSection}>
      <div className={styles.head}>
        <span className={styles.tag}>Tarifs</span>
        <h2>Vous ne payez que si vous vendez</h2>
        <p>
          Une commission sur les billets vendus, et rien d&apos;autre. Pas
          d&apos;abonnement, pas de frais de création.
        </p>
      </div>

      <div className={styles.rates}>
        <article className={styles.paid}>
          <h3>Événement payant</h3>
          <p className={styles.rate}>{PLATFORM_FEE_PERCENT}&nbsp;%</p>
          <p>
            par billet vendu. Vous la prenez en charge ou vous l&apos;ajoutez au
            prix : vous choisissez en publiant.
          </p>
          <ul className={styles.chips}>
            <li>Sans abonnement</li>
            <li>Retrait en Mobile Money</li>
            <li>
              {payoutDelay ? "24 h après" : "Dès la fin de"} l&apos;événement
            </li>
          </ul>
        </article>
        <article className={styles.free}>
          <h3>Événement gratuit</h3>
          <p className={styles.rate}>0&nbsp;F</p>
          <p>
            Aucune commission, quel que soit le nombre d&apos;inscrits. Pour les
            ateliers, rencontres et événements associatifs.
          </p>
          <ul className={styles.chips}>
            <li>Mêmes outils</li>
            <li>Billets avec QR code</li>
          </ul>
        </article>
      </div>

      <div className={styles.details}>
        <div className={styles.operators}>
          <h3>Le même taux pour tous les opérateurs</h3>
          <ul>
            {operators.map(({ id, label, logo }) => (
              <li key={id}>
                <Image src={logo} alt="" width={40} height={40} />
                <span>{label}</span>
                <strong>{PLATFORM_FEE_PERCENT}&nbsp;%</strong>
              </li>
            ))}
            {otherCountry && (
              <li>
                <Globe size={40} strokeWidth={1.25} aria-hidden="true" />
                <span>
                  Autres pays
                  <small>Togo, Côte d&apos;Ivoire, Sénégal, Niger</small>
                </span>
                <strong>{PLATFORM_FEE_PERCENT}&nbsp;%</strong>
              </li>
            )}
          </ul>
        </div>
        <div className={styles.included}>
          <h3>Tout est compris, sans supplément</h3>
          <ul>
            {INCLUDED.map((item) => (
              <li key={item}>
                <Check size={20} aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <Simulator />
    </div>
  );
}
