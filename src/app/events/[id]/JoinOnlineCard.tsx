"use client";

import { useState } from "react";
import { ArrowUpRight, CalendarClock, Check, Copy, Video } from "lucide-react";
import styles from "./JoinOnlineCard.module.scss";

export type OnlineEventStatus = "upcoming" | "live" | "ended";

interface JoinOnlineCardProps {
  url: string;
  status: OnlineEventStatus;
  /** Ex. « ven. 12 déc. à 18:00 » (affiché avant le début). */
  startLabel?: string;
}

const STATUS_LABELS: Record<OnlineEventStatus, string> = {
  upcoming: "À venir",
  live: "En direct",
  ended: "Terminé",
};

/** « meet.google.com » à partir du lien complet. */
const getHost = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/**
 * Accès à un événement en ligne, affiché aux inscrits et à l'organisateur
 * (le backend ne renvoie le lien qu'à eux). Statut, service utilisé, bouton
 * pour rejoindre et copie du lien.
 */
export default function JoinOnlineCard({
  url,
  status,
  startLabel,
}: JoinOnlineCardProps) {
  const [copied, setCopied] = useState(false);
  const isEnded = status === "ended";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Presse-papiers indisponible : le bouton « Rejoindre » reste utilisable.
    }
  };

  return (
    <section
      className={`${styles.card} ${status === "live" ? styles.live : ""} ${
        isEnded ? styles.ended : ""
      }`}
      aria-label="Accès à l'événement en ligne"
    >
      <div className={styles.header}>
        <span className={styles.icon} aria-hidden="true">
          <Video />
        </span>
        <p className={styles.kicker}>Événement en ligne</p>
        {/* Pastille de statut alignée en haut à droite de l'en-tête. */}
        <span className={styles.statusChip}>
          {status === "live" && (
            <span className={styles.liveDot} aria-hidden="true" />
          )}
          {STATUS_LABELS[status]}
        </span>
        {/* L'adresse occupe toute la largeur sous la pastille. */}
        <p className={styles.host}>{getHost(url)}</p>
      </div>

      {status === "upcoming" && startLabel && (
        <p className={styles.statusDetail}>
          <CalendarClock aria-hidden="true" />
          Commence le {startLabel}
        </p>
      )}
      {isEnded && (
        <p className={styles.statusDetail}>
          Cet événement en ligne est terminé.
        </p>
      )}

      {!isEnded && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.join}
        >
          {status === "live" ? "Rejoindre maintenant" : "Rejoindre"}
          <ArrowUpRight aria-hidden="true" />
        </a>
      )}

      {!isEnded && (
        <div className={styles.footer}>
          <button
            type="button"
            className={styles.copy}
            onClick={handleCopy}
            aria-live="polite"
          >
            {copied ? (
              <Check aria-hidden="true" />
            ) : (
              <Copy aria-hidden="true" />
            )}
            {copied ? "Lien copié" : "Copier le lien"}
          </button>
          <span className={styles.note}>Réservé aux inscrits</span>
        </div>
      )}
    </section>
  );
}
