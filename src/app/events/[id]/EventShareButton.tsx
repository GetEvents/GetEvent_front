"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Link2, MessageCircle, Share2, X } from "lucide-react";
import { useNotification } from "@/components/Notification/NotificationProvider";
import styles from "./style.module.scss";

const emptySubscribe = () => () => {};

interface EventShareButtonProps {
  eventId: number;
  eventTitle: string;
}

export default function EventShareButton({
  eventId,
  eventTitle,
}: EventShareButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const { notify } = useNotification() as {
    notify: (
      // eslint-disable-next-line no-unused-vars
      message: string,
      // eslint-disable-next-line no-unused-vars
      type?: "success" | "error" | "info",
    ) => void;
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  const shareUrl =
    isMounted && typeof window !== "undefined"
      ? `${window.location.origin}/events/${eventId}`
      : `/events/${eventId}`;

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(
    `Découvre « ${eventTitle} » sur GetEvent :`,
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      notify("Lien de l'événement copié.", "success");
      setIsOpen(false);
    } catch {
      notify("Impossible de copier le lien sur cet appareil.", "error");
    }
  };

  return (
    <>
      <button
        type="button"
        className={styles.metaActionBtn}
        onClick={() => setIsOpen(true)}
      >
        <Share2 size={15} aria-hidden="true" />
        <span>Partager</span>
      </button>

      {isOpen &&
        isMounted &&
        createPortal(
          <div
            className={styles.shareOverlay}
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-modal-title"
            onClick={() => setIsOpen(false)}
          >
            <div
              className={styles.shareSheet}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.shareHeader}>
                <h2 id="share-modal-title">Partager l&apos;événement</h2>
                <button
                  type="button"
                  className={styles.shareCloseBtn}
                  onClick={() => setIsOpen(false)}
                  aria-label="Fermer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className={styles.shareGrid}>
                <a
                  href={`https://wa.me/?text=${encodedText}%20${encodedUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.shareOption}
                  onClick={() => setIsOpen(false)}
                >
                  <span
                    className={`${styles.shareIconBox} ${styles.shareWhatsapp}`}
                  >
                    <MessageCircle size={22} aria-hidden="true" />
                  </span>
                  <span>WhatsApp</span>
                </a>

                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.shareOption}
                  onClick={() => setIsOpen(false)}
                >
                  <span
                    className={`${styles.shareIconBox} ${styles.shareFacebook}`}
                  >
                    <span className={styles.shareGlyph} aria-hidden="true">
                      f
                    </span>
                  </span>
                  <span>Facebook</span>
                </a>

                <a
                  href={`https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.shareOption}
                  onClick={() => setIsOpen(false)}
                >
                  <span className={`${styles.shareIconBox} ${styles.shareX}`}>
                    <span className={styles.shareGlyph} aria-hidden="true">
                      𝕏
                    </span>
                  </span>
                  <span>X</span>
                </a>

                <button
                  type="button"
                  className={styles.shareOption}
                  onClick={handleCopy}
                >
                  <span
                    className={`${styles.shareIconBox} ${styles.shareCopy}`}
                  >
                    <Link2 size={22} aria-hidden="true" />
                  </span>
                  <span>Copier</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
