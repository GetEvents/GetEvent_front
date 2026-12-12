"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import styles from "./style.module.scss";

const emptySubscribe = () => () => {};

interface EventHeroLightboxProps {
  image?: string | null;
  gallery?: string[] | null;
  title: string;
}

export default function EventHeroLightbox({
  image,
  gallery,
  title,
}: EventHeroLightboxProps) {
  const photos = [
    image || "/events-hero-fallback.jpg",
    ...(Array.isArray(gallery) ? gallery.filter(Boolean) : []),
  ].filter((url, idx, arr) => arr.indexOf(url) === idx);

  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const isOpen = activeIndex !== null;
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
      if (photos.length > 1 && e.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev + 1) % photos.length,
        );
      }
      if (photos.length > 1 && e.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + photos.length) % photos.length,
        );
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, photos.length]);

  const extraPhotos = photos.slice(1, 5);
  const hasGallery = extraPhotos.length > 0;
  const currentSrc = activeIndex !== null ? photos[activeIndex] : photos[0];

  return (
    <>
      <div
        className={
          hasGallery ? styles.heroMosaicGrid : styles.heroSingleMediaWrap
        }
      >
        <button
          type="button"
          className={`${styles.heroMediaBtn} ${hasGallery ? styles.heroMediaBtnMosaic : ""}`}
          onClick={() => setActiveIndex(0)}
          aria-label={`Agrandir l'affiche de ${title}`}
        >
          <Image
            src={photos[0]}
            alt={title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 820px"
            className={styles.heroMediaImg}
          />
          <span className={styles.heroMediaGradient} aria-hidden="true" />
          <span className={styles.expandPill}>
            <Expand size={14} aria-hidden="true" />
            {hasGallery ? `Agrandir (${photos.length} photos)` : "Agrandir"}
          </span>
        </button>

        {hasGallery && (
          <>
            <div
              className={`${styles.heroThumbsDesktop} ${
                extraPhotos.length === 1 ? styles.heroThumbsOne : ""
              }`}
            >
              {extraPhotos.map((src, idx) => (
                <button
                  key={src}
                  type="button"
                  className={styles.heroThumbBtn}
                  onClick={() => setActiveIndex(idx + 1)}
                  aria-label={`Voir la photo ${idx + 2} sur ${photos.length}`}
                >
                  <Image
                    src={src}
                    alt={`${title} - photo ${idx + 2}`}
                    fill
                    sizes="(max-width: 1024px) 0px, 280px"
                    className={styles.heroMediaImg}
                  />
                  {idx === extraPhotos.length - 1 && photos.length > 2 && (
                    <span className={styles.heroMoreOverlay}>
                      Voir les {photos.length} photos
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className={styles.heroThumbsMobile}>
              {extraPhotos.map((src, idx) => (
                <button
                  key={src}
                  type="button"
                  className={styles.heroThumbMini}
                  onClick={() => setActiveIndex(idx + 1)}
                  aria-label={`Voir la photo ${idx + 2}`}
                >
                  <Image
                    src={src}
                    alt=""
                    fill
                    sizes="72px"
                    className={styles.heroMediaImg}
                  />
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {isOpen &&
        isMounted &&
        createPortal(
          <div
            className={styles.lightboxOverlay}
            role="dialog"
            aria-modal="true"
            aria-label={`Galerie de ${title}`}
            onClick={() => setActiveIndex(null)}
          >
            <button
              type="button"
              className={styles.lightboxClose}
              onClick={() => setActiveIndex(null)}
              aria-label="Fermer l'aperçu"
            >
              <X size={20} />
            </button>

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  className={`${styles.lightboxNav} ${styles.lightboxPrev}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIndex((prev) =>
                      prev === null
                        ? 0
                        : (prev - 1 + photos.length) % photos.length,
                    );
                  }}
                  aria-label="Photo précédente"
                >
                  <ChevronLeft size={24} />
                </button>
                <button
                  type="button"
                  className={`${styles.lightboxNav} ${styles.lightboxNext}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIndex((prev) =>
                      prev === null ? 0 : (prev + 1) % photos.length,
                    );
                  }}
                  aria-label="Photo suivante"
                >
                  <ChevronRight size={24} />
                </button>
              </>
            )}

            <div
              className={styles.lightboxFrame}
              onClick={(e) => e.stopPropagation()}
            >
              <Image
                src={currentSrc}
                alt={title}
                fill
                sizes="92vw"
                className={styles.lightboxImg}
              />
            </div>

            <p className={styles.lightboxCaption}>
              {photos.length > 1
                ? `${(activeIndex ?? 0) + 1} / ${photos.length} · ${title}`
                : title}
            </p>
          </div>,
          document.body,
        )}
    </>
  );
}
