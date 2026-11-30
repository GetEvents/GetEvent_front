"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import styles from "./EventTypes.module.scss";

const eventTypes = [
  { img: "/icons/schedule.webp", name: "Réunions" },
  { img: "/icons/graduation-hat.webp", name: "Formations" },
  { img: "/icons/karaoke.webp", name: "Conférences" },
  { img: "/icons/people.webp", name: "Séminaires" },
  { img: "/icons/neural.webp", name: "Networking" },
  { img: "/icons/trophy.webp", name: "Cérémonies" },
  { img: "/icons/palette.webp", name: "Expositions" },
  { img: "/icons/musical-note.webp", name: "Concerts" },
  { img: "/icons/theatre.webp", name: "Spectacles" },
  { img: "/icons/settings.webp", name: "Ateliers" },
];

const SET_COUNT = 5; // 5 répétitions pour un défilement manuel infini sans fin
const TOTAL_ITEMS = eventTypes.length; // 10 items
const MIDDLE_GROUP = Math.floor(SET_COUNT / 2); // Groupe 2
const INITIAL_GLOBAL_INDEX =
  MIDDLE_GROUP * TOTAL_ITEMS + Math.floor(TOTAL_ITEMS / 2);

// Construction de la liste cyclique infinie (50 éléments)
const infiniteList = Array.from({ length: SET_COUNT }, () => eventTypes).flat();

export default function EventTypesSection() {
  const wheelRef = useRef(null);
  const itemRefs = useRef([]);
  const frameRef = useRef(0);
  const singleSetHeightRef = useRef(0);
  const isResettingRef = useRef(false);

  const [activeRealIndex, setActiveRealIndex] = useState(INITIAL_GLOBAL_INDEX);
  const activeCategoryIndex = activeRealIndex % TOTAL_ITEMS;

  // Détection de l'élément le plus proche du centre du viseur
  const updateActive = useCallback(() => {
    cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      const wheel = wheelRef.current;
      if (!wheel) return;
      const middle = wheel.scrollTop + wheel.clientHeight / 2;
      let closest = 0;
      let closestDistance = Infinity;

      itemRefs.current.forEach((item, index) => {
        if (!item) return;
        const itemCenter = item.offsetTop + item.offsetHeight / 2;
        const distance = Math.abs(itemCenter - middle);
        if (distance < closestDistance) {
          closestDistance = distance;
          closest = index;
        }
      });

      setActiveRealIndex(closest);
    });
  }, []);

  // Centrage doux d'un élément précis
  const centerItem = useCallback((index, behavior = "smooth") => {
    const wheel = wheelRef.current;
    const item = itemRefs.current[index];
    if (!wheel || !item) return;
    wheel.scrollTo({
      top: item.offsetTop - (wheel.clientHeight - item.offsetHeight) / 2,
      behavior,
    });
  }, []);

  // Initialisation et mesure de la hauteur d'un cycle (10 éléments)
  const initializeScroll = useCallback(() => {
    const wheel = wheelRef.current;
    if (!wheel) return;
    const item0 = itemRefs.current[0];
    const item10 = itemRefs.current[TOTAL_ITEMS];

    if (item0 && item10) {
      const setHeight = item10.offsetTop - item0.offsetTop;
      singleSetHeightRef.current = setHeight;

      const target = itemRefs.current[INITIAL_GLOBAL_INDEX];
      if (target) {
        wheel.scrollTop =
          target.offsetTop - (wheel.clientHeight - target.offsetHeight) / 2;
      } else {
        wheel.scrollTop = MIDDLE_GROUP * setHeight;
      }
      updateActive();
    }
  }, [updateActive]);

  useEffect(() => {
    const wheel = wheelRef.current;
    if (!wheel) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || wheel.clientHeight === 0) return;
      initializeScroll();
      observer.disconnect();
    });

    observer.observe(wheel);

    // Mesure au chargement initial
    initializeScroll();

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frameRef.current);
    };
  }, [initializeScroll]);

  // Boucle de défilement manuel continu et infini :
  // Dès que l'utilisateur défile trop haut ou trop bas, on recalibre scrollTop
  // d'exactement un cycle (10 éléments), de manière totalement invisible à l'œil nu.
  const handleScroll = () => {
    const wheel = wheelRef.current;
    if (!wheel || isResettingRef.current) return;

    const setHeight = singleSetHeightRef.current;
    if (setHeight > 0) {
      const top = wheel.scrollTop;

      // Si l'utilisateur remonte au-dessus du groupe 1, on avance d'un cycle vers le centre
      if (top < 1.2 * setHeight) {
        isResettingRef.current = true;
        wheel.scrollTop = top + setHeight;
        requestAnimationFrame(() => {
          isResettingRef.current = false;
        });
      }
      // Si l'utilisateur descend en-dessous du groupe 3, on recule d'un cycle vers le centre
      else if (top > 2.8 * setHeight) {
        isResettingRef.current = true;
        wheel.scrollTop = top - setHeight;
        requestAnimationFrame(() => {
          isResettingRef.current = false;
        });
      }
    }

    updateActive();
  };

  // Navigation fluide au clavier (Flèches Haut / Bas infinies)
  const handleKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      centerItem(activeRealIndex + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      centerItem(activeRealIndex - 1);
    }
  };

  return (
    <div className={styles.eventTypesSection}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>Types d&apos;événements</p>
          <h2 className={styles.title}>
            Tous les formats.
            <br />
            <span className={styles.titleOutline}>Une billetterie.</span>
          </h2>
        </div>
        <div className={styles.aside}>
          <span className={styles.count}>{TOTAL_ITEMS} catégories</span>
          <p className={styles.subtitle}>
            De la réunion d&apos;équipe au concert, GetEvent gère
            l&apos;inscription, le paiement et le contrôle à l&apos;entrée.
          </p>
        </div>
      </header>

      <div className={styles.stage}>
        {/* Repères centraux de visée */}
        <span className={styles.centerGuide} aria-hidden="true" />

        {/* Roue de défilement infini manuel actionnée par l'utilisateur */}
        <ul
          ref={wheelRef}
          className={styles.wheel}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          tabIndex={0}
          aria-label="Types d'événements (défilement infini à la molette, au tactile ou aux flèches)"
        >
          {infiniteList.map((event, index) => {
            const isActive = index === activeRealIndex;

            return (
              <li
                key={`${event.name}-${index}`}
                ref={(node) => {
                  itemRefs.current[index] = node;
                }}
                className={`${styles.item} ${isActive ? styles.active : ""}`}
                aria-current={isActive ? "true" : undefined}
                onClick={() => centerItem(index)}
              >
                <span className={styles.icon} aria-hidden="true">
                  <Image
                    src={event.img}
                    alt=""
                    width={44}
                    height={44}
                    unoptimized
                  />
                </span>
                <span className={styles.name}>{event.name}</span>
              </li>
            );
          })}
        </ul>

        {/* Compteur cyclique 01 / 10 à 10 / 10 */}
        <p className={styles.counter} aria-hidden="true">
          <span className={styles.counterCurrent}>
            {String(activeCategoryIndex + 1).padStart(2, "0")}
          </span>
          <span className={styles.counterTotal}>
            / {String(TOTAL_ITEMS).padStart(2, "0")}
          </span>
        </p>
      </div>
    </div>
  );
}
