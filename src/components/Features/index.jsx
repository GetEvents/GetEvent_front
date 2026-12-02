import {
  BarChart3,
  BellRing,
  CalendarCheck2,
  MessageCircle,
  Search,
} from "lucide-react";
import styles from "./Features.module.scss";

// Fonctionnalités présentées en liste : une icône, un titre, une phrase qui
// décrit ce que fait réellement la plateforme.
const FEATURES = [
  {
    id: "creation",
    icon: CalendarCheck2,
    title: "Création d'événements",
    text: "Date, lieu, capacité, tarif gratuit ou payant en XOF, types de billets (Standard, VIP…) et suivi des participants.",
  },
  {
    id: "notifications",
    icon: BellRing,
    title: "Notifications et rappels",
    text: "Notifications push, e-mail de confirmation avec les billets et rappel automatique la veille de l'événement.",
  },
  {
    id: "messagerie",
    icon: MessageCircle,
    title: "Messagerie par événement",
    text: "Un chat en temps réel entre l'organisateur et les participants inscrits.",
  },
  {
    id: "analytics",
    icon: BarChart3,
    title: "Tableau de bord organisateur",
    text: "Inscriptions, ventes, solde à retirer en Mobile Money et contrôle des entrées au QR code.",
  },
  {
    id: "recherche",
    icon: Search,
    title: "Recherche d'événements",
    text: "Par mot-clé, ville ou catégorie, avec un tri par date ou par prix.",
  },
];

export default function FeaturesSection() {
  return (
    <div className={styles.featuresSection}>
      <header className={styles.header}>
        <h2 className={styles.title}>
          Ce que GetEvent gère pour vos événements
        </h2>
        <p className={styles.subtitle}>
          De la mise en vente au contrôle à l&apos;entrée, sans outil en plus.
        </p>
      </header>

      <ul className={styles.list}>
        {FEATURES.map(({ id, icon: Icon, title, text }) => (
          <li key={id} className={styles.row}>
            <span className={styles.icon} aria-hidden="true">
              <Icon size={22} />
            </span>
            <div>
              <h3 className={styles.rowTitle}>{title}</h3>
              <p className={styles.rowText}>{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
