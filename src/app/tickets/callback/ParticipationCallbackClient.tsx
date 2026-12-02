"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  BadgeCheck,
  BellRing,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileDown,
  HelpCircle,
  Mail,
  MessagesSquare,
  ScanLine,
  Share2,
  ShieldCheck,
  Ticket as TicketIcon,
  X,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useTicketsByUser } from "@/hooks/useParticipants";
import { useNotification } from "@/components/Notification/NotificationProvider";
import { getEventLocationLabel } from "@/lib/event-location";
import type { ParticipationTicket } from "@/actions/types/participation";
import styles from "./style.module.scss";

type CallbackStatus = "success" | "pending" | "failed" | "unknown";

const normalizeStatus = (status: string | null): CallbackStatus => {
  if (status === "success") return "success";
  if (status === "pending") return "pending";
  if (status === "failed") return "failed";
  return "unknown";
};

const CONFETTI_PIECES = [
  { left: "6%", top: "18%", variant: "barAmber", rot: "12deg", delay: "0s" },
  { left: "14%", top: "62%", variant: "dotBrand", rot: "0deg", delay: "0.6s" },
  {
    left: "22%",
    top: "30%",
    variant: "stripLight",
    rot: "-12deg",
    delay: "1.2s",
  },
  {
    left: "30%",
    top: "74%",
    variant: "barSuccess",
    rot: "45deg",
    delay: "0.3s",
  },
  {
    left: "40%",
    top: "12%",
    variant: "diamondSky",
    rot: "45deg",
    delay: "1.8s",
  },
  {
    left: "58%",
    top: "20%",
    variant: "barAmber",
    rot: "-45deg",
    delay: "0.9s",
  },
  { left: "66%", top: "68%", variant: "dotLight", rot: "0deg", delay: "2.2s" },
  {
    left: "74%",
    top: "34%",
    variant: "stripBrand",
    rot: "30deg",
    delay: "0.4s",
  },
  {
    left: "84%",
    top: "16%",
    variant: "barSuccess",
    rot: "12deg",
    delay: "1.5s",
  },
  {
    left: "90%",
    top: "58%",
    variant: "diamondAmber",
    rot: "45deg",
    delay: "0.7s",
  },
  {
    left: "50%",
    top: "80%",
    variant: "stripBrand",
    rot: "-12deg",
    delay: "2.6s",
  },
  { left: "95%", top: "36%", variant: "dotSky", rot: "0deg", delay: "1.1s" },
];

const formatLongDate = (value?: string | null) => {
  if (!value) return "Date à confirmer";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date à confirmer";
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
};

const formatReceiptDate = (value?: string | null) => {
  const date = value ? new Date(value) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(safeDate);
};

const formatShortTime = (value?: string | null) => {
  if (!value) return "";
  if (/^\d{2}:\d{2}/.test(value)) return value.slice(0, 5);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const formatCurrency = (amount?: number | null, currency?: string | null) => {
  if (typeof amount !== "number" || Number.isNaN(amount)) return null;
  if (amount <= 0) return "Gratuit";
  const code = (currency || "XOF").toUpperCase();
  const label = code === "XOF" ? "FCFA" : code;
  return `${Math.round(amount).toLocaleString("fr-FR")} ${label}`;
};

const formatProviderLabel = (provider?: string | null, isFree?: boolean) => {
  if (isFree) return "Inscription gratuite";
  if (!provider) return "FedaPay";
  const normalized = provider.toUpperCase();
  if (normalized === "FEDAPAY") return "FedaPay";
  if (normalized === "STRIPE") return "Carte bancaire (Stripe)";
  return provider;
};

const escapeIcsText = (value: string) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");

const pad2 = (n: number) => String(n).padStart(2, "0");

const buildIcsContent = (
  ticket: ParticipationTicket,
  orderRef: string,
): string | null => {
  const event = ticket.event;
  if (!event?.startDate) return null;
  const start = new Date(event.startDate);
  if (Number.isNaN(start.getTime())) return null;

  let startHour = 19;
  let startMinute = 0;
  const shortTime = formatShortTime(event.startTime);
  if (shortTime) {
    const [h, m] = shortTime.split(":").map(Number);
    if (Number.isFinite(h) && Number.isFinite(m)) {
      startHour = h;
      startMinute = m;
    }
  }

  const end = event.endDate ? new Date(event.endDate) : new Date(start);
  const safeEnd = Number.isNaN(end.getTime()) ? new Date(start) : end;
  let endHour = Math.min(23, startHour + 3);
  let endMinute = startMinute;
  const endShortTime = formatShortTime(event.endTime);
  if (endShortTime) {
    const [h, m] = endShortTime.split(":").map(Number);
    if (Number.isFinite(h) && Number.isFinite(m)) {
      endHour = h;
      endMinute = m;
    }
  }

  const fmtIcsDate = (d: Date, h: number, m: number) =>
    `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(h)}${pad2(m)}00`;

  const location = getEventLocationLabel(event);

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GetEvent//FR",
    "BEGIN:VEVENT",
    `UID:${orderRef}-${ticket.id}@getevent`,
    `DTSTART:${fmtIcsDate(start, startHour, startMinute)}`,
    `DTEND:${fmtIcsDate(safeEnd, endHour, endMinute)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText("Billet confirmé sur GetEvent. Présentez votre QR code à l'entrée.")}`,
    "BEGIN:VALARM",
    "TRIGGER:-P1D",
    "ACTION:DISPLAY",
    "DESCRIPTION:Rappel événement GetEvent",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
};

export default function ParticipationCallbackClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { notify } = useNotification() as {
    notify: (
      // eslint-disable-next-line no-unused-vars
      message: string,
      // eslint-disable-next-line no-unused-vars
      type?: "success" | "error" | "info",
      // eslint-disable-next-line no-unused-vars
      duration?: number,
    ) => void;
  };

  const status = normalizeStatus(searchParams.get("status"));
  const transactionId =
    searchParams.get("transactionId") || searchParams.get("transaction_id");
  const eventIdParam = searchParams.get("eventId");
  const isFreeParam =
    searchParams.get("free") === "1" || searchParams.get("free") === "true";

  const userId = user?.id ? Number(user.id) : undefined;
  const ticketsQuery = useTicketsByUser(
    userId,
    status === "success" && Boolean(userId),
  );

  const matchedTickets = useMemo<ParticipationTicket[]>(() => {
    const all = ticketsQuery.data ?? [];
    if (all.length === 0) return [];

    if (transactionId) {
      const byProviderTx = all.filter(
        (t) =>
          t.providerTransactionId !== null &&
          t.providerTransactionId !== undefined &&
          String(t.providerTransactionId) === String(transactionId),
      );
      if (byProviderTx.length > 0) return byProviderTx;

      const byOrder = all.filter((t) => t.orderNumber === transactionId);
      if (byOrder.length > 0) return byOrder;
    }

    if (eventIdParam) {
      const byEvent = all.filter(
        (t) => String(t.event?.id) === String(eventIdParam),
      );
      if (byEvent.length > 0) {
        const latestOrder = byEvent[0].orderNumber;
        return latestOrder
          ? byEvent.filter((t) => t.orderNumber === latestOrder)
          : byEvent;
      }
    }

    // Repli sur la commande la plus récente de l'utilisateur
    const latest = all[0];
    if (latest.orderNumber) {
      return all.filter((t) => t.orderNumber === latest.orderNumber);
    }
    return [latest];
  }, [ticketsQuery.data, transactionId, eventIdParam]);

  const [ticketIndex, setTicketIndex] = useState(0);
  const safeIndex =
    matchedTickets.length > 0
      ? Math.min(ticketIndex, matchedTickets.length - 1)
      : 0;
  const activeTicket = matchedTickets[safeIndex] ?? null;

  const firstName = user?.prenom?.trim() || "";
  const fullName =
    [user?.prenom, user?.nom].filter(Boolean).join(" ").trim() ||
    activeTicket?.holderName ||
    "Participant GetEvent";
  const userEmail = user?.email || "";

  const hasAmount =
    typeof activeTicket?.transactionAmount === "number" &&
    !Number.isNaN(activeTicket.transactionAmount);
  const isFreeOrder = hasAmount
    ? (activeTicket?.transactionAmount ?? 0) <= 0
    : isFreeParam || activeTicket?.event?.paymentRequired === false;

  const totalFormatted = formatCurrency(
    activeTicket?.transactionAmount,
    activeTicket?.transactionCurrency || activeTicket?.event?.currency,
  );
  const providerLabel = formatProviderLabel(
    activeTicket?.transactionProvider,
    isFreeOrder,
  );
  const orderRef =
    activeTicket?.orderNumber ||
    (transactionId ? `TX-${transactionId}` : "Confirmée");

  const handleAddToCalendar = () => {
    if (!activeTicket) {
      notify(
        "Les informations de l'événement sont en cours de chargement.",
        "info",
      );
      return;
    }
    const ics = buildIcsContent(activeTicket, orderRef);
    if (!ics) {
      notify("Date de l'événement non disponible pour le calendrier.", "info");
      return;
    }
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${orderRef.replace(/[^A-Za-z0-9_-]/g, "") || "getevent-billet"}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify("Ajouté à votre calendrier avec un rappel la veille.", "success");
  };

  const handleDownloadPdf = () => {
    if (activeTicket?.pdfUrl) {
      window.open(activeTicket.pdfUrl, "_blank", "noopener,noreferrer");
      return;
    }
    notify("Retrouvez le PDF de vos billets dans « Mes billets ».", "info");
    router.push("/tickets");
  };

  const handleShare = async () => {
    const event = activeTicket?.event;
    const shareUrl = event?.id
      ? `${window.location.origin}/events/${event.id}`
      : `${window.location.origin}/events`;
    const shareTitle = event?.title || "GetEvent";
    const shareText = event?.title
      ? `J'ai mes places pour « ${event.title} » ! Rejoins-moi sur GetEvent.`
      : "Découvre cet événement sur GetEvent !";

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // Annulé par l'utilisateur ou non supporté : repli presse-papier
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      notify("Lien de l'événement copié dans le presse-papier.", "success");
    } catch {
      notify("Partage indisponible sur cet appareil.", "error");
    }
  };

  // --- ÉTATS NON-SUCCESS (pending, failed, unknown) ---------------------------
  if (status !== "success") {
    const stateConfig =
      status === "pending"
        ? {
            icon: <Clock3 size={34} aria-hidden="true" />,
            iconClass: styles.pendingIcon,
            kicker: "Vérification en cours",
            title: "Paiement en attente",
            message:
              "Votre paiement est en cours de confirmation auprès de l'opérateur. Vos billets apparaîtront automatiquement dans « Mes billets » dès validation.",
            primaryLabel: "Vérifier mes billets",
            primaryHref: "/tickets",
            secondaryLabel: "Retour aux événements",
            secondaryHref: "/events",
          }
        : status === "failed"
          ? {
              icon: <X size={34} aria-hidden="true" />,
              iconClass: styles.errorIcon,
              kicker: "Transaction interrompue",
              title: "Paiement non validé",
              message:
                "Le paiement n'a pas pu aboutir et aucun montant définitif n'a été confirmé. Vous pouvez réessayer depuis la page de l'événement.",
              primaryLabel: "Retour aux événements",
              primaryHref: "/events",
              secondaryLabel: "Voir mes billets",
              secondaryHref: "/tickets",
            }
          : {
              icon: <HelpCircle size={34} aria-hidden="true" />,
              iconClass: styles.unknownIcon,
              kicker: "Statut de commande",
              title: "Statut indisponible",
              message:
                "Nous n'avons pas pu déterminer immédiatement l'état du paiement. Consultez « Mes billets » pour vérifier si votre réservation est active.",
              primaryLabel: "Voir mes billets",
              primaryHref: "/tickets",
              secondaryLabel: "Retour aux événements",
              secondaryHref: "/events",
            };

    return (
      <main className={styles.statusPage}>
        <section className={styles.statusCard} aria-live="polite">
          <div className={`${styles.statusIcon} ${stateConfig.iconClass}`}>
            {stateConfig.icon}
          </div>
          <p className={styles.statusKicker}>{stateConfig.kicker}</p>
          <h1 className={styles.statusTitle}>{stateConfig.title}</h1>
          <p className={styles.statusMessage}>{stateConfig.message}</p>

          {transactionId && (
            <p className={styles.statusReference}>
              Référence transaction : <span>{transactionId}</span>
            </p>
          )}

          <div className={styles.statusActions}>
            <Link href={stateConfig.primaryHref} className={styles.primaryCta}>
              {stateConfig.primaryLabel}
            </Link>
            <Link
              href={stateConfig.secondaryHref}
              className={styles.secondaryCta}
            >
              {stateConfig.secondaryLabel}
            </Link>
          </div>
        </section>
      </main>
    );
  }

  // --- ÉTAT SUCCESS : PAGE DE CONFIRMATION FESTIVE ---------------------------
  const ticketCount = matchedTickets.length || 1;
  const event = activeTicket?.event;
  const eventDateText = event
    ? `${formatLongDate(event.startDate)}${
        formatShortTime(event.startTime)
          ? ` · ${formatShortTime(event.startTime)}`
          : ""
      }`
    : "À confirmer";
  const eventVenueText = event ? getEventLocationLabel(event) : "Lieu confirmé";
  const ticketCode =
    activeTicket?.number || (activeTicket ? `GE-${activeTicket.id}` : orderRef);

  return (
    <main className={styles.page}>
      {/* Hero festif */}
      <section className={styles.hero} aria-live="polite">
        <div className={styles.heroBackdrop} aria-hidden="true">
          <div className={styles.heroGlowCyan} />
          <div className={styles.heroGlowAmber} />
          <div className={styles.starburst} />
          {CONFETTI_PIECES.map((piece, idx) => (
            <span
              key={idx}
              className={styles.confettiWrap}
              style={{
                left: piece.left,
                top: piece.top,
                animationDelay: piece.delay,
              }}
            >
              <span
                className={`${styles.confettiPiece} ${styles[piece.variant]}`}
                style={{ transform: `rotate(${piece.rot})` }}
              />
            </span>
          ))}
        </div>

        <div className={styles.heroInner}>
          <span className={styles.successBadge}>
            <span className={styles.successPing} aria-hidden="true" />
            <Check size={38} strokeWidth={2.8} aria-hidden="true" />
          </span>

          <p className={styles.heroKicker}>
            {isFreeOrder ? "Inscription confirmée" : "Paiement confirmé"}
          </p>

          <h1 className={styles.heroTitle}>
            {firstName ? `C'est réservé, ${firstName} !` : "C'est réservé !"}
          </h1>

          <p className={styles.heroSubtitle}>
            {event ? (
              <>
                {ticketCount} billet{ticketCount > 1 ? "s" : ""} pour{" "}
                <strong>{event.title}</strong>
                {totalFormatted && totalFormatted !== "Gratuit"
                  ? ` · ${totalFormatted} payés via ${providerLabel}`
                  : ""}
                . Vos QR codes sont déjà disponibles dans « Mes billets ».
              </>
            ) : (
              <>
                Votre réservation est confirmée. Vos QR codes sont prêts dans «
                Mes billets ».
              </>
            )}
          </p>
        </div>
      </section>

      {/* Grille principale chevauchant le hero */}
      <div className={styles.container}>
        <div className={styles.grid}>
          {/* Colonne gauche : Aperçu du billet perforé */}
          <div className={styles.ticketColumn}>
            <div className={styles.ticketGlow} aria-hidden="true" />

            {activeTicket && (
              <span className={styles.qtyBadge}>
                {ticketCount} billet{ticketCount > 1 ? "s" : ""} · QR prêt
                {ticketCount > 1 ? "s" : ""}
              </span>
            )}

            <article
              className={styles.ticketCard}
              aria-label="Aperçu de votre billet"
            >
              {ticketsQuery.isLoading ? (
                <div className={styles.ticketSkeleton}>
                  <div className={styles.skelPoster} />
                  <div className={styles.skelBody}>
                    <div className={styles.skelLine} />
                    <div className={styles.skelLineShort} />
                    <div className={styles.skelQrRow} />
                  </div>
                </div>
              ) : activeTicket && event ? (
                <>
                  <div className={styles.ticketPoster}>
                    <Image
                      src={event.image || "/events-hero-fallback.jpg"}
                      alt={event.title}
                      fill
                      sizes="(max-width: 960px) 100vw, 420px"
                      className={styles.posterImg}
                    />
                    <div className={styles.posterOverlay} />
                    <span className={styles.posterShine} aria-hidden="true" />
                    <span className={styles.validPill}>
                      <BadgeCheck size={14} aria-hidden="true" />
                      Valide
                    </span>
                    <div className={styles.posterText}>
                      {event.category && (
                        <p className={styles.posterCategory}>
                          {event.category}
                        </p>
                      )}
                      <h2 className={styles.posterTitle}>{event.title}</h2>
                    </div>
                  </div>

                  <div className={styles.ticketMetaGrid}>
                    <div>
                      <p className={styles.metaLabel}>Date &amp; heure</p>
                      <p className={styles.metaValue}>{eventDateText}</p>
                    </div>
                    <div>
                      <p className={styles.metaLabel}>Lieu</p>
                      <p className={styles.metaValue}>{eventVenueText}</p>
                    </div>
                    <div>
                      <p className={styles.metaLabel}>Titulaire</p>
                      <p className={styles.metaValue}>
                        {activeTicket.holderName || fullName}
                      </p>
                    </div>
                    <div>
                      <p className={styles.metaLabel}>Catégorie</p>
                      <p className={styles.metaValue}>
                        {activeTicket.typeName || "Entrée standard"}
                      </p>
                    </div>
                  </div>

                  <div className={styles.perforation} aria-hidden="true">
                    <span className={styles.notchLeft} />
                    <span className={styles.notchRight} />
                  </div>

                  <div className={styles.ticketQrZone}>
                    <div className={styles.qrFrame}>
                      {activeTicket.qrCode ? (
                        <QRCodeSVG
                          value={activeTicket.qrCode}
                          size={88}
                          level="M"
                          bgColor="#ffffff"
                          fgColor="#0b0d12"
                        />
                      ) : (
                        <TicketIcon size={36} color="#0b0d12" />
                      )}
                    </div>

                    <div className={styles.qrInfo}>
                      <p className={styles.ticketRef}>Billet #{ticketCode}</p>
                      <p className={styles.verifiedBadge}>
                        <ShieldCheck size={15} aria-hidden="true" />
                        {isFreeOrder ? "Billet validé" : "Vérifié FedaPay"}
                      </p>
                      <Link href="/tickets" className={styles.zoomLink}>
                        Afficher en grand
                      </Link>
                    </div>
                  </div>

                  {matchedTickets.length > 1 && (
                    <div className={styles.ticketPager}>
                      <button
                        type="button"
                        className={styles.pagerBtn}
                        onClick={() =>
                          setTicketIndex((prev) =>
                            prev > 0 ? prev - 1 : matchedTickets.length - 1,
                          )
                        }
                        aria-label="Billet précédent"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <span className={styles.pagerLabel}>
                        Billet {safeIndex + 1} / {matchedTickets.length}
                      </span>
                      <button
                        type="button"
                        className={styles.pagerBtn}
                        onClick={() =>
                          setTicketIndex((prev) =>
                            prev < matchedTickets.length - 1 ? prev + 1 : 0,
                          )
                        }
                        aria-label="Billet suivant"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className={styles.ticketFallback}>
                  <div className={styles.fallbackIcon}>
                    <TicketIcon size={28} />
                  </div>
                  <h2>Vos billets sont prêts</h2>
                  <p>
                    Retrouvez vos QR codes et votre e-billet PDF dans la section
                    « Mes billets ».
                  </p>
                  <Link href="/tickets" className={styles.zoomLink}>
                    Ouvrir Mes billets
                  </Link>
                </div>
              )}
            </article>
          </div>

          {/* Colonne droite : Actions, Reçu, Et maintenant */}
          <div className={styles.detailsColumn}>
            {/* Actions principales */}
            <section className={styles.actionsGrid} aria-label="Actions">
              <Link href="/tickets" className={styles.primaryAction}>
                <TicketIcon size={18} aria-hidden="true" />
                Voir mes billets
              </Link>

              <button
                type="button"
                className={styles.secondaryAction}
                onClick={handleAddToCalendar}
              >
                <CalendarPlus
                  size={17}
                  className={styles.iconAmber}
                  aria-hidden="true"
                />
                Ajouter au calendrier
              </button>

              <button
                type="button"
                className={styles.secondaryAction}
                onClick={handleDownloadPdf}
              >
                <FileDown
                  size={17}
                  className={styles.iconCyan}
                  aria-hidden="true"
                />
                Télécharger le PDF
              </button>

              <button
                type="button"
                className={`${styles.secondaryAction} ${styles.fullSpan}`}
                onClick={handleShare}
              >
                <Share2
                  size={17}
                  className={styles.iconSuccess}
                  aria-hidden="true"
                />
                Partager avec mes amis
              </button>
            </section>

            {/* Reçu de paiement */}
            <section
              className={styles.receiptCard}
              aria-labelledby="receipt-title"
            >
              <div className={styles.receiptHeader}>
                <h2 id="receipt-title">Reçu de paiement</h2>
                <span className={styles.paidPill}>
                  <BadgeCheck size={14} aria-hidden="true" />
                  {isFreeOrder ? "Confirmé" : "Payé"}
                </span>
              </div>

              <dl className={styles.receiptGrid}>
                <div className={styles.receiptItem}>
                  <dt>N° de commande</dt>
                  <dd className={styles.mono}>{orderRef}</dd>
                </div>
                <div className={styles.receiptItem}>
                  <dt>Moyen de paiement</dt>
                  <dd>{providerLabel}</dd>
                </div>
                <div className={styles.receiptItem}>
                  <dt>Montant</dt>
                  <dd>
                    {totalFormatted ||
                      (isFreeOrder ? "Gratuit" : "Validé par FedaPay")}
                  </dd>
                </div>
                <div className={styles.receiptItem}>
                  <dt>Date</dt>
                  <dd>{formatReceiptDate(activeTicket?.transactionDate)}</dd>
                </div>
              </dl>

              {userEmail && (
                <p className={styles.emailNote}>
                  <Mail size={15} aria-hidden="true" />
                  <span>
                    Un e-mail de confirmation avec vos billets a été envoyé à{" "}
                    <strong>{userEmail}</strong>.
                  </span>
                </p>
              )}
            </section>

            {/* Et maintenant ? */}
            <section
              className={styles.nextSection}
              aria-labelledby="next-title"
            >
              <p className={styles.nextKicker}>Et maintenant ?</p>
              <h2 id="next-title" className={styles.nextTitle}>
                Tout est prêt pour le jour J
              </h2>

              <ol className={styles.nextGrid}>
                <li className={styles.nextCard}>
                  <span
                    className={`${styles.nextIcon} ${styles.nextIconAmber}`}
                  >
                    <BellRing size={19} aria-hidden="true" />
                  </span>
                  <h3>Rappel la veille</h3>
                  <p>
                    Ajoutez l&apos;événement à votre agenda pour être averti la
                    veille.
                  </p>
                </li>

                <li className={styles.nextCard}>
                  <span className={`${styles.nextIcon} ${styles.nextIconCyan}`}>
                    <MessagesSquare size={19} aria-hidden="true" />
                  </span>
                  <h3>Chat de l&apos;événement</h3>
                  <p>
                    <Link href="/messages" className={styles.inlineLink}>
                      Rejoignez la discussion
                    </Link>{" "}
                    avec l&apos;organisateur et les participants.
                  </p>
                </li>

                <li className={styles.nextCard}>
                  <span
                    className={`${styles.nextIcon} ${styles.nextIconSuccess}`}
                  >
                    <ScanLine size={19} aria-hidden="true" />
                  </span>
                  <h3>Entrée en 3 s</h3>
                  <p>
                    Montrez votre QR code à l&apos;entrée, accessible même hors
                    connexion.
                  </p>
                </li>
              </ol>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
