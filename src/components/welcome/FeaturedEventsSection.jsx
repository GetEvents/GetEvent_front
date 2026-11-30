"use client";

import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Flame,
  MapPin,
  Ticket,
} from "lucide-react";
import EventCard, { EventCardSkeleton } from "@/components/ui/EventCart";
import { useEvents } from "@/hooks/useEvents";
import { AuthContext } from "@/context/AuthContext";
import styles from "./FeaturedEventsSection.module.scss";

const CITIES = [
  { id: "all", label: "Toutes les villes", display: "au Bénin" },
  { id: "Cotonou", label: "Cotonou", display: "à Cotonou" },
  { id: "Porto-Novo", label: "Porto-Novo", display: "à Porto-Novo" },
  { id: "Abomey-Calavi", label: "Abomey-Calavi", display: "à Abomey-Calavi" },
  { id: "Ouidah", label: "Ouidah", display: "à Ouidah" },
  { id: "Parakou", label: "Parakou", display: "à Parakou" },
];

/** Vérifie si l'événement est déjà passé / terminé */
const isEventExpired = (event, now) => {
  if (!event?.endDate) return false;
  const endDate = new Date(event.endDate);
  if (Number.isNaN(endDate.getTime())) return false;
  const endDateTime = new Date(endDate);
  if (event?.endTime) {
    const [hours = "00", minutes = "00"] = String(event.endTime).split(":");
    endDateTime.setHours(Number(hours) || 0, Number(minutes) || 0, 0, 0);
  }
  return endDateTime.getTime() < now;
};

/** Récupère la date de début pour le tri chronologique */
const getEventStart = (event) => {
  if (!event?.startDate) return null;
  const date = new Date(event.startDate);
  if (Number.isNaN(date.getTime())) return null;
  if (event?.startTime && !String(event.startTime).includes("T")) {
    const [hours = "0", minutes = "0"] = String(event.startTime).split(":");
    date.setHours(Number(hours) || 0, Number(minutes) || 0, 0, 0);
  }
  return date;
};

export default function FeaturedEventsSection() {
  const auth = useContext(AuthContext);
  const user = auth?.user ?? null;
  const { data: events = [], isLoading } = useEvents();
  const [currentTime] = useState(() => Date.now());
  const [selectedCity, setSelectedCity] = useState("Cotonou");
  const [isCityMenuOpen, setIsCityMenuOpen] = useState(false);
  const cityMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (cityMenuRef.current && !cityMenuRef.current.contains(e.target)) {
        setIsCityMenuOpen(false);
      }
    };
    if (isCityMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isCityMenuOpen]);

  const selectedCityObj = useMemo(() => {
    return CITIES.find((c) => c.id === selectedCity) || CITIES[1];
  }, [selectedCity]);

  // On sélectionne EXCLUSIVEMENT les 3 prochains événements à venir (non terminés)
  // filtrés par ville si renseignée
  const featuredEvents = useMemo(() => {
    if (!Array.isArray(events)) return [];

    let upcoming = events.filter(
      (event) => !isEventExpired(event, currentTime),
    );

    if (selectedCity && selectedCity !== "all") {
      const cityLower = selectedCity.toLowerCase();
      const filteredByCity = upcoming.filter((event) =>
        event.location?.toLowerCase().includes(cityLower),
      );
      if (filteredByCity.length > 0) {
        upcoming = filteredByCity;
      }
    }

    return upcoming
      .sort((a, b) => {
        const startA = getEventStart(a)?.getTime() ?? Number.POSITIVE_INFINITY;
        const startB = getEventStart(b)?.getTime() ?? Number.POSITIVE_INFINITY;
        return startA - startB;
      })
      .slice(0, 3);
  }, [events, currentTime, selectedCity]);

  const totalUpcomingCount = useMemo(() => {
    if (!Array.isArray(events)) return 0;
    return events.filter((event) => !isEventExpired(event, currentTime)).length;
  }, [events, currentTime]);

  return (
    <section
      className={styles.featuredSection}
      id="featured-events"
      aria-label={`Événements populaires ${selectedCityObj.display}`}
    >
      {/* Halo d'ambiance néon */}
      <div className={styles.ambientGlow} aria-hidden="true" />

      <div className={styles.container}>
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.kicker}>
              <Flame size={15} aria-hidden="true" />
              <span>Les Incontournables</span>
            </div>
            <h2 className={styles.title}>
              <span>Événements populaires </span>
              <span className={styles.cityDropdownWrapper} ref={cityMenuRef}>
                <button
                  type="button"
                  className={styles.citySelectorBtn}
                  onClick={() => setIsCityMenuOpen((prev) => !prev)}
                  aria-expanded={isCityMenuOpen}
                  aria-haspopup="listbox"
                  aria-label="Changer de ville"
                >
                  <span className={styles.cityHighlight}>
                    {selectedCityObj.display}
                  </span>
                  <ChevronDown
                    size={18}
                    className={`${styles.cityChevron} ${
                      isCityMenuOpen ? styles.open : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isCityMenuOpen && (
                  <div className={styles.cityMenu} role="listbox">
                    {CITIES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        role="option"
                        aria-selected={selectedCity === c.id}
                        className={`${styles.cityMenuItem} ${
                          selectedCity === c.id ? styles.active : ""
                        }`}
                        onClick={() => {
                          setSelectedCity(c.id);
                          setIsCityMenuOpen(false);
                        }}
                      >
                        <MapPin size={15} aria-hidden="true" />
                        <span>{c.label}</span>
                        {selectedCity === c.id && (
                          <Check
                            size={16}
                            className={styles.cityCheckIcon}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </span>
            </h2>
            <p className={styles.subtitle}>
              Concerts, festivals, soirées et conférences : réservez vos places
              en quelques clics avec Mobile Money.
            </p>
          </div>

          <Link href="/events" className={styles.viewAllBtn}>
            <span>Voir toute la programmation</span>
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>

        {/* Grille ou squelette de chargement */}
        <div className={styles.cardsWrapper}>
          {isLoading ? (
            <EventCardSkeleton count={3} />
          ) : featuredEvents.length > 0 ? (
            <EventCard
              eventList={featuredEvents}
              loading={false}
              current_user={user}
            />
          ) : (
            <div className={styles.emptyState}>
              <div className={styles.emptyIconWrapper}>
                <Ticket size={32} aria-hidden="true" />
              </div>
              <h3 className={styles.emptyTitle}>
                De nouvelles dates arrivent très bientôt !
              </h3>
              <p className={styles.emptyText}>
                Soyez parmi les premiers informés ou lancez votre propre
                billetterie dès aujourd&apos;hui.
              </p>
              <div className={styles.emptyActions}>
                <Link href="/events/new" className={styles.emptyCreateBtn}>
                  Créer un événement
                </Link>
                <Link href="/events" className={styles.emptyExploreBtn}>
                  Explorer les événements
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* CTA tactile mobile en bas de section */}
        {featuredEvents.length > 0 && (
          <div className={styles.mobileFooter}>
            <Link href="/events" className={styles.mobileViewAllBtn}>
              <span>
                Découvrir tous les événements{" "}
                {totalUpcomingCount > 0 ? `(${totalUpcomingCount})` : ""}
              </span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
