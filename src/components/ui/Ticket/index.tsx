"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  BadgeCheck,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Layers,
  MapPin,
  QrCode,
  ScanLine,
  User as UserIcon,
  Video,
  X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type { ParticipationTicket } from "@/actions/types/participation";
import styles from "./style.module.scss";
import { getEventLocationLabel } from "@/lib/event-location";
import { getCalendarUrl } from "@/lib/calendar";

interface TicketProps {
  ticket?: ParticipationTicket;
  tickets?: ParticipationTicket[];
  /** Événement terminé : carte atténuée, mention « Terminé ». */
  isPast?: boolean;
  /** Incrémenter pour ouvrir la modale QR depuis l'extérieur (ex. bandeau prochain événement). */
  openRequestKey?: number;
}

const emptySubscribe = () => () => {};

/** Numéro du billet (GE-XXXX-XXXX), sinon l'ancien identifiant #0042. */
const ticketReference = (t: ParticipationTicket) =>
  t.number || `#${String(t.id).padStart(4, "0")}`;

export function TicketSkeleton() {
  return (
    <div className={`${styles.ticket} ${styles.skeleton}`} aria-hidden="true">
      <div className={styles.skeleton_card}>
        <div className={styles.skeleton_image} />
        <div className={styles.skeleton_main}>
          <span className={styles.skeleton_category} />
          <span className={styles.skeleton_title} />
          <span className={styles.skeleton_line} />
          <span className={styles.skeleton_line_short} />
        </div>
        <div className={styles.skeleton_stub}>
          <span className={styles.skeleton_qr} />
          <span className={styles.skeleton_ref} />
        </div>
      </div>
    </div>
  );
}

const formatDate = (value?: string | null) => {
  if (!value) return "Date à confirmer";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date à confirmer";
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "short",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
};

const formatTime = (value?: string | null) => {
  if (!value) return "Heure à confirmer";
  if (/^\d{2}:\d{2}/.test(value)) return value.slice(0, 5);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Heure à confirmer";
  return new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const getDayMonth = (value?: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return {
    day: new Intl.DateTimeFormat("fr-FR", { day: "2-digit" }).format(date),
    month: new Intl.DateTimeFormat("fr-FR", { month: "short" })
      .format(date)
      .replace(".", "")
      .toUpperCase(),
  };
};

const getDaysUntil = (value?: string | null, nowMs?: number): number | null => {
  if (!value || !nowMs) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const now = new Date(nowMs);
  const startToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const startEvent = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
  return Math.round((startEvent - startToday) / 86_400_000);
};

export default function Ticket({
  ticket,
  tickets,
  isPast,
  openRequestKey,
}: TicketProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [prevOpenKey, setPrevOpenKey] = useState(openRequestKey);
  const [nowMs] = useState(() => Date.now());

  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const ticketList = useMemo(() => {
    if (tickets && tickets.length > 0) return tickets;
    if (ticket) return [ticket];
    return [];
  }, [ticket, tickets]);

  if (openRequestKey && openRequestKey !== prevOpenKey) {
    setPrevOpenKey(openRequestKey);
    const firstPendingIndex = ticketList.findIndex(
      (t) => t.status?.toUpperCase() !== "USED",
    );
    setCurrentIndex(firstPendingIndex >= 0 ? firstPendingIndex : 0);
    setIsModalOpen(true);
  }

  const totalTickets = ticketList.length;
  const currentTicket = ticketList[currentIndex] || ticketList[0];
  const primaryTicket =
    ticketList.find((t) => t.status?.toUpperCase() !== "USED") || ticketList[0];
  const event = currentTicket?.event;

  const validatedCount = useMemo(
    () =>
      ticketList.filter((t) => t.status && t.status.toUpperCase() === "USED")
        .length,
    [ticketList],
  );
  const allValidated = totalTickets > 0 && validatedCount === totalTickets;
  const isCurrentValidated = Boolean(
    currentTicket?.status && currentTicket.status.toUpperCase() === "USED",
  );

  const handlePrev = useCallback(() => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : totalTickets - 1));
  }, [totalTickets]);

  const handleNext = useCallback(() => {
    setCurrentIndex((prev) => (prev < totalTickets - 1 ? prev + 1 : 0));
  }, [totalTickets]);

  // Gestuelle swipe pour mobile
  const touchStartX = useRef<number | null>(null);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) handleNext();
      else handlePrev();
    }
    touchStartX.current = null;
  };

  useEffect(() => {
    if (!isModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsModalOpen(false);
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isModalOpen, handlePrev, handleNext]);

  if (!event || totalTickets === 0) {
    return null;
  }

  const handleOpenModal = () => {
    const firstPendingIndex = ticketList.findIndex(
      (t) => t.status?.toUpperCase() !== "USED",
    );
    setCurrentIndex(firstPendingIndex >= 0 ? firstPendingIndex : 0);
    setIsModalOpen(true);
  };

  const dayMonth = getDayMonth(event.startDate);
  const daysUntil = getDaysUntil(event.startDate, nowMs);
  const countdownText =
    !isPast &&
    !allValidated &&
    daysUntil !== null &&
    daysUntil >= 0 &&
    daysUntil <= 14
      ? daysUntil === 0
        ? "Aujourd'hui"
        : daysUntil === 1
          ? "Demain"
          : `Dans ${daysUntil} jours`
      : null;

  const ticketTypeLabel =
    primaryTicket?.typeName || event.category || "Standard";

  const modalContent = (
    <div
      className={styles.modal_backdrop}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setIsModalOpen(false);
      }}
    >
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`ticket-title-${event.id}`}
      >
        <button
          type="button"
          className={styles.modal_close}
          onClick={() => setIsModalOpen(false)}
          aria-label="Fermer"
          autoFocus
        >
          <X aria-hidden="true" />
        </button>

        <p className={styles.modal_eyebrow}>
          {totalTickets > 1 ? "Portefeuille de billets" : "Billet d’accès"}
        </p>
        <h2 id={`ticket-title-${event.id}`}>{event.title}</h2>

        <div className={styles.status_row}>
          {isCurrentValidated ? (
            <span className={styles.status_pill_used}>
              <CheckCircle2 aria-hidden="true" />
              <span>Validé</span>
              {totalTickets > 1 && (
                <>
                  <span className={styles.pill_divider}>·</span>
                  <span>
                    Place {currentIndex + 1}/{totalTickets}
                  </span>
                </>
              )}
              <span className={styles.pill_divider}>·</span>
              <span className={styles.pill_ref}>
                {ticketReference(currentTicket)}
              </span>
            </span>
          ) : (
            <span className={styles.status_pill_valid}>
              <span>Prêt à scanner</span>
              {totalTickets > 1 && (
                <>
                  <span className={styles.pill_divider}>·</span>
                  <span>
                    Place {currentIndex + 1}/{totalTickets}
                  </span>
                </>
              )}
              <span className={styles.pill_divider}>·</span>
              <span className={styles.pill_ref}>
                {ticketReference(currentTicket)}
              </span>
            </span>
          )}
        </div>

        <div
          className={styles.carousel_wrapper}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {totalTickets > 1 && (
            <button
              type="button"
              className={`${styles.nav_arrow} ${styles.prev_arrow}`}
              onClick={handlePrev}
              aria-label="Billet précédent"
            >
              <ChevronLeft aria-hidden="true" />
            </button>
          )}

          <div className={styles.card_slide} key={currentTicket.id}>
            {currentTicket.qrCode ? (
              <div
                className={`${styles.qr_code} ${isCurrentValidated ? styles.qr_code_used : ""}`}
              >
                <QRCodeSVG
                  value={currentTicket.qrCode}
                  size={220}
                  level="H"
                  marginSize={2}
                  title={`QR code place ${currentIndex + 1} sur ${totalTickets}`}
                />
              </div>
            ) : (
              <p className={styles.qr_unavailable}>
                Le QR code de ce billet n’est pas encore disponible.
              </p>
            )}
            {totalTickets === 1 && (
              <p className={styles.single_ref}>
                {ticketReference(currentTicket)}
              </p>
            )}
          </div>

          {totalTickets > 1 && (
            <button
              type="button"
              className={`${styles.nav_arrow} ${styles.next_arrow}`}
              onClick={handleNext}
              aria-label="Billet suivant"
            >
              <ChevronRight aria-hidden="true" />
            </button>
          )}
        </div>

        {totalTickets > 1 && (
          <div
            className={styles.pagination_dots}
            role="tablist"
            aria-label="Sélection du billet"
          >
            {ticketList.map((t, idx) => {
              const isUsed = t.status === "USED";
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === currentIndex}
                  aria-label={`Aller au billet ${idx + 1}${isUsed ? " (déjà validé)" : ""}`}
                  className={`${styles.dot} ${idx === currentIndex ? styles.dot_active : ""} ${
                    isUsed ? styles.dot_used : ""
                  }`}
                  onClick={() => setCurrentIndex(idx)}
                />
              );
            })}
          </div>
        )}

        {totalTickets > 1 && (
          <button
            type="button"
            className={styles.deck_action_btn}
            onClick={handleNext}
          >
            {currentIndex < totalTickets - 1 ? (
              <>
                <span>
                  Billet suivant ({currentIndex + 2}/{totalTickets})
                </span>
                <ChevronRight aria-hidden="true" />
              </>
            ) : (
              <>
                <span>Revenir au premier billet (1/{totalTickets})</span>
                <ChevronRight aria-hidden="true" />
              </>
            )}
          </button>
        )}

        <div className={styles.modal_details}>
          <span>{formatDate(event.startDate)}</span>
          <span>·</span>
          <span>{formatTime(event.startTime)}</span>
        </div>
        <p className={styles.modal_hint}>
          {isCurrentValidated
            ? currentTicket.validatedAt
              ? `Entrée validée le ${formatDate(currentTicket.validatedAt)} à ${formatTime(currentTicket.validatedAt)}`
              : "Entrée enregistrée pour ce billet"
            : "Présentez ce QR code à l’entrée de l’événement."}
        </p>

        {(currentTicket.typeName ||
          currentTicket.holderName ||
          currentTicket.orderNumber) && (
          <dl className={styles.ticket_meta}>
            {currentTicket.typeName && (
              <div>
                <dt>Billet</dt>
                <dd>{currentTicket.typeName}</dd>
              </div>
            )}
            {currentTicket.holderName && (
              <div>
                <dt>Titulaire</dt>
                <dd>{currentTicket.holderName}</dd>
              </div>
            )}
            {currentTicket.orderNumber && (
              <div>
                <dt>Commande</dt>
                <dd>{currentTicket.orderNumber}</dd>
              </div>
            )}
          </dl>
        )}

        <div className={styles.ticket_actions}>
          {currentTicket.pdfUrl && (
            <a
              href={currentTicket.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.ticket_action}
            >
              <FileDown aria-hidden="true" />
              Billet PDF
            </a>
          )}
          <a href={getCalendarUrl(event.id)} className={styles.ticket_action}>
            <CalendarPlus aria-hidden="true" />
            Ajouter au calendrier
          </a>
        </div>
      </section>
    </div>
  );

  return (
    <>
      <article
        className={`${styles.ticket} ${isPast ? styles.ticket_past : ""}`}
      >
        <button
          type="button"
          className={styles.ticket_open}
          onClick={handleOpenModal}
          aria-label={`Afficher le billet ${ticketReference(primaryTicket)}, ${event.title}`}
        >
          {/* 1. Affiche + pastille date + compte à rebours */}
          <span className={styles.ticket_image}>
            {event.image ? (
              <Image
                src={event.image}
                alt=""
                fill
                sizes="(max-width: 640px) 100vw, 240px"
              />
            ) : (
              <span className={styles.image_fallback} aria-hidden="true">
                {event.category || "GetEvent"}
              </span>
            )}
            <span className={styles.image_overlay} />

            {dayMonth && (
              <span className={styles.date_badge} aria-hidden="true">
                <span className={styles.date_day}>{dayMonth.day}</span>
                <span className={styles.date_month}>{dayMonth.month}</span>
              </span>
            )}

            {countdownText && (
              <span className={styles.countdown_badge}>{countdownText}</span>
            )}
          </span>

          {/* 2. Informations principales */}
          <span className={styles.ticket_main}>
            <span className={styles.ticket_badges}>
              {allValidated ? (
                <span className={`${styles.pill} ${styles.pill_used}`}>
                  <ScanLine aria-hidden="true" />
                  <span>Utilisé</span>
                </span>
              ) : isPast ? (
                <span className={`${styles.pill} ${styles.pill_past}`}>
                  <span>Terminé</span>
                </span>
              ) : validatedCount > 0 ? (
                <span className={`${styles.pill} ${styles.pill_partial}`}>
                  <CheckCircle2 aria-hidden="true" />
                  <span>
                    {validatedCount}/{totalTickets} validés
                  </span>
                </span>
              ) : (
                <span className={`${styles.pill} ${styles.pill_valid}`}>
                  <BadgeCheck aria-hidden="true" />
                  <span>Valide</span>
                </span>
              )}

              <span className={`${styles.pill} ${styles.pill_type}`}>
                {ticketTypeLabel}
              </span>

              {totalTickets > 1 && (
                <span className={`${styles.pill} ${styles.pill_qty}`}>
                  <Layers aria-hidden="true" />
                  <span>{totalTickets} places</span>
                </span>
              )}
            </span>

            <strong className={styles.event_title}>{event.title}</strong>

            <span className={styles.ticket_meta}>
              <span>
                <CalendarDays aria-hidden="true" />
                <span>
                  {formatDate(event.startDate)} · {formatTime(event.startTime)}
                </span>
              </span>
              <span>
                {event.isOnline ? (
                  <Video aria-hidden="true" />
                ) : (
                  <MapPin aria-hidden="true" />
                )}
                <span>{getEventLocationLabel(event)}</span>
              </span>
              {primaryTicket?.holderName && (
                <span>
                  <UserIcon aria-hidden="true" />
                  <span>{primaryTicket.holderName}</span>
                </span>
              )}
            </span>
          </span>

          {/* 3. Ligne perforée + encoches découpées */}
          <span className={styles.perforation} aria-hidden="true">
            <span className={styles.notch_start} />
            <span className={styles.notch_end} />
          </span>

          {/* 4. Talon QR code miniature + référence */}
          <span className={styles.ticket_stub}>
            <span
              className={`${styles.mini_qr_box} ${
                isPast || allValidated ? styles.mini_qr_dim : ""
              }`}
            >
              {primaryTicket?.qrCode ? (
                <QRCodeSVG
                  value={primaryTicket.qrCode}
                  size={74}
                  level="M"
                  marginSize={1}
                  aria-hidden="true"
                />
              ) : (
                <QrCode size={36} className={styles.mini_qr_fallback} />
              )}
              {allValidated && (
                <span className={styles.scanned_stamp}>Scanné</span>
              )}
            </span>

            <span className={styles.stub_info}>
              <span className={styles.stub_ref}>
                {ticketReference(primaryTicket)}
              </span>
              {totalTickets > 1 && (
                <span className={styles.stub_count}>
                  {totalTickets} billets inclus
                </span>
              )}
              <span className={styles.stub_cta}>
                <span>{isPast ? "Détails" : "Afficher"}</span>
              </span>
            </span>
          </span>
        </button>

        <div className={styles.ticket_links}>
          <Link href={`/events/${event.id}`} className={styles.event_link}>
            Voir l&apos;événement
          </Link>
          <a href={getCalendarUrl(event.id)} className={styles.event_link}>
            <CalendarPlus aria-hidden="true" />
            Calendrier
          </a>
          {event.isOnline && event.onlineUrl && !isPast && (
            <a
              href={event.onlineUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${styles.event_link} ${styles.event_link_online}`}
            >
              Rejoindre en ligne
              <Video aria-hidden="true" />
            </a>
          )}
        </div>
      </article>

      {isMounted && isModalOpen && createPortal(modalContent, document.body)}
    </>
  );
}
