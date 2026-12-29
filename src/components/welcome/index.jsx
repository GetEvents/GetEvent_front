"use client";
import { useCardPayments } from "@/context/SiteSettingsContext";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarPlus, Search, Ticket } from "lucide-react";
import FAQSection from "../FAQ";
import FeaturesSection from "../Features";
import HowItWorksSection from "../HowItWorks";
import PricingSection from "../Pricing";
import { EVENT_CATEGORIES } from "@/lib/categories";
import { BENIN_CITIES } from "@/lib/cities";
import FeaturedEventsSection from "@/components/welcome/FeaturedEventsSection";
import HeroVipPass from "@/components/welcome/HeroVipPass";
import SearchSelect from "@/components/ui/SearchSelect";
import styles from "./layout.module.scss";

// Mots courts : en police d'affiche élargie, ils tiennent sur mobile.
const EVENT_TYPES = [
  "concerts",
  "festivals",
  "conférences",
  "matchs",
  "soirées",
  "ateliers",
];

// Deux entrées : trouver un événement, ou préparer le sien sans compte.
const PATHS = [
  {
    icon: Ticket,
    title: "Je participe",
    text: "Trouvez un événement près de chez vous, payez en Mobile Money et recevez votre billet QR.",
    href: "/events",
    action: "Voir les événements",
  },
  {
    icon: CalendarPlus,
    title: "J'organise",
    text: "Préparez votre événement tout de suite, sans compte. Le compte n'est demandé qu'au moment de publier.",
    href: "/events/new",
    action: "Créer mon événement",
  },
];

// Options des listes de la recherche (« Toutes » = pas de filtre).
const CITY_OPTIONS = [
  { value: "", label: "Toutes" },
  ...BENIN_CITIES.map((city) => ({ value: city, label: city })),
];
const CATEGORY_OPTIONS = [
  { value: "", label: "Toutes" },
  ...EVENT_CATEGORIES.map(({ value, label }) => ({ value, label })),
];

export default function Home() {
  const cardPayments = useCardPayments();
  const [activeEventIndex, setActiveEventIndex] = useState(0);
  // Premier mot déjà écrit dans le HTML serveur : le titre est complet avant
  // le chargement du JavaScript, puis l'animation reprend normalement.
  const [typedEvent, setTypedEvent] = useState(EVENT_TYPES[0]);
  const [isDeleting, setIsDeleting] = useState(false);

  // Arrivée depuis une autre page sur /#how-it-works, /#faq… : Next.js tente
  // de défiler avant que la page (derrière loading.tsx) soit affichée, et
  // reste en haut. On défile donc vers l'ancre une fois la page montée.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return undefined;
    const frame = requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // Animation « machine à écrire » du mot en couleur.
  useEffect(() => {
    const currentEvent = EVENT_TYPES[activeEventIndex];
    let timeoutId;

    if (!isDeleting && typedEvent !== currentEvent) {
      timeoutId = setTimeout(() => {
        setTypedEvent(currentEvent.slice(0, typedEvent.length + 1));
      }, 60);
    } else if (!isDeleting && typedEvent === currentEvent) {
      timeoutId = setTimeout(() => {
        setIsDeleting(true);
      }, 1400);
    } else if (isDeleting && typedEvent.length > 0) {
      timeoutId = setTimeout(() => {
        setTypedEvent((prev) => prev.slice(0, -1));
      }, 45);
    } else {
      timeoutId = setTimeout(() => {
        setIsDeleting(false);
        setActiveEventIndex((prev) => (prev + 1) % EVENT_TYPES.length);
      }, 220);
    }

    return () => clearTimeout(timeoutId);
  }, [isDeleting, typedEvent, activeEventIndex]);

  return (
    <div className={styles.welcomeContainer}>
      <div className={styles.heroContent}>
        <div className={styles.heroGrid}>
          <div className={styles.heroTextCol}>
            <h1 className={styles.heroTitle}>
              <span className={styles.titleLine}>Créez, gérez</span>
              <span className={styles.titleLine}>et remplissez vos</span>
              <span className={styles.typedLine}>
                {/* Lecteurs d'écran : un libellé stable plutôt que l'animation. */}
                <span className={styles.srOnly}>événements</span>
                <span className={styles.typedWord} aria-hidden="true">
                  {typedEvent}
                </span>
                <span className={styles.typingCursor} aria-hidden="true" />
              </span>
            </h1>

            <p className={styles.description}>
              Vendez vos billets en ligne, encaissez par Mobile Money (MTN,
              Moov, Celtiis){cardPayments ? " ou carte bancaire" : ""}, et
              scannez les QR codes à l&apos;entrée depuis votre téléphone.
            </p>

            {/* Recherche : envoie vers /events avec les filtres (sans JS aussi). */}
            <form action="/events" className={styles.search} role="search">
              <label className={styles.searchField}>
                <span>Quoi ?</span>
                <input
                  type="search"
                  name="q"
                  placeholder="Concert, atelier, match…"
                  autoComplete="off"
                />
              </label>
              <SearchSelect
                name="city"
                label="Ville"
                options={CITY_OPTIONS}
                className={styles.searchSelect}
              />
              <SearchSelect
                name="category"
                label="Catégorie"
                options={CATEGORY_OPTIONS}
                className={styles.searchSelect}
              />
              <button type="submit" className={styles.searchButton}>
                <Search size={16} aria-hidden="true" />
                Rechercher
              </button>
            </form>

            <p className={styles.trustLine}>
              Parcourez tout <strong>sans compte</strong> : on ne vous demande
              de vous connecter qu&apos;au moment de réserver ou de publier.
            </p>

            <div className={styles.paths}>
              {PATHS.map(({ icon: Icon, title, text, href, action }) => (
                <div key={title} className={styles.pathCard}>
                  <p className={styles.pathTitle}>
                    <Icon size={16} aria-hidden="true" />
                    {title}
                  </p>
                  <p className={styles.pathText}>{text}</p>
                  <Link href={href} className={styles.pathLink}>
                    {action}
                  </Link>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.heroVisualCol}>
            <HeroVipPass />
          </div>
        </div>
      </div>

      {/* Section Événements à la une / Incontournables */}
      <FeaturedEventsSection />

      {/* Sections de contenu */}
      <div className={styles.contentSections}>
        <section id="how-it-works">
          <HowItWorksSection />
        </section>

        <section id="pricing">
          <PricingSection />
        </section>

        <section id="features">
          <FeaturesSection />
        </section>

        <section id="faq">
          <FAQSection />
        </section>
      </div>
    </div>
  );
}
