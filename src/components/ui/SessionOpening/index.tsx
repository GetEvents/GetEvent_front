"use client";

import Loading from "@/components/ui/Loading";
import styles from "./style.module.scss";

/**
 * Écran affiché dès que la connexion est acceptée, jusqu'à l'ouverture de la
 * page suivante : le formulaire ne reste pas visible pendant ce temps.
 */
export default function SessionOpening() {
  return (
    <div className={styles.screen} role="status">
      <Loading message="Connexion en cours…" />
    </div>
  );
}
