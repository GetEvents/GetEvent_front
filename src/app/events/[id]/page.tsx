import type { Metadata } from "next";
import { SITE_URL, shareMetadata } from "@/lib/seo";
import { cloudinaryThumb } from "@/lib/cloudinary";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  Clock,
  EyeOff,
  Flame,
  MapPin,
  MessageCircle,
  Star,
  Users,
  Video,
} from "lucide-react";
import { getCurrentUser, getEventDetails } from "@/lib/server-data";
import { getTokenFromCookie } from "@/actions/auth/authActions";
import { getAllEvent } from "@/actions/event";
import MessageClient from "@/app/messages/MessageClient";
import EventMap from "@/utils/map";
import { getEventLocationLabel, isOnlineEvent } from "@/lib/event-location";
import EventActions from "./EventActions";
import EventHeroLightbox from "./EventHeroLightbox";
import EventShareButton from "./EventShareButton";
import EventDetailTabs from "./EventDetailTabs";
import TicketQRCode from "./TicketQRCode";
import JoinOnlineCard, { type OnlineEventStatus } from "./JoinOnlineCard";
import EventReviews from "./EventReviews";
import FavoriteButton from "@/components/ui/FavoriteButton";
import { getEventReviews } from "@/actions/billetterie";
import { getCalendarUrl } from "@/lib/calendar";
import { getCategoryLabel } from "@/lib/categories";
import { isEventExpired } from "@/lib/event-display";
import { getVisibilityControl } from "@/lib/event-visibility";
import DarkBrowserChrome from "@/components/ui/DarkBrowserChrome";
import styles from "./style.module.scss";

const formatLongDate = (value?: string | null) => {
  if (!value) return "Date à confirmer";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date à confirmer";
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
};

const formatShortDate = (value?: string | null) => {
  if (!value) return "À confirmer";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "À confirmer";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatTime = (value?: string | null) => {
  if (!value) return "";
  if (/^\d{2}:\d{2}/.test(value)) return value.slice(0, 5);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const getEventEnd = (date?: string | null, time?: string | null) => {
  if (!date) return null;
  const end = new Date(date);
  if (Number.isNaN(end.getTime())) return null;
  if (time) {
    const [hours = "0", minutes = "0"] = time.split(":");
    end.setHours(Number(hours), Number(minutes), 0, 0);
  }
  return end;
};

// Code pays ISO à deux lettres attendu par Google ; sinon le nom tel quel.
const COUNTRY_CODES: Record<string, string> = {
  benin: "BJ",
  france: "FR",
  togo: "TG",
  "cote d'ivoire": "CI",
  senegal: "SN",
};

const countryCode = (name?: string) => {
  if (!name) return undefined;
  const key = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace("’", "'")
    .toLowerCase();
  return COUNTRY_CODES[key] || name;
};

interface EventDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: EventDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const event = await getEventDetails(id);

  if (!event) {
    return {
      title: "Événement introuvable",
      robots: { index: false, follow: false },
    };
  }

  const title = event.title;
  const shareTitle = `${event.title} | GetEvent`;
  const description =
    event.description?.slice(0, 160) ||
    "Découvrez et participez à cet événement sur GetEvent.";

  return {
    title,
    description,
    alternates: { canonical: `/events/${id}` },
    ...shareMetadata({
      title: shareTitle,
      description,
      path: `/events/${id}`,
      image: event.image
        ? { url: event.image, alt: `Affiche de l'événement ${event.title}` }
        : undefined,
    }),
  };
}

export default async function EventDetailPage({
  params,
}: EventDetailPageProps) {
  const { id } = await params;
  const [event, userResponse, tokenAuth, reviewsData, allEventsRes] =
    await Promise.all([
      getEventDetails(id),
      getCurrentUser(),
      getTokenFromCookie(),
      getEventReviews(Number(id)),
      getAllEvent(),
    ]);

  if (!event) notFound();

  const currentUser = userResponse?.user;
  const tickets = event.tickets || [];
  const isOwner = currentUser?.id === event.organisateurId;
  const activeTickets = tickets.filter(
    (ticket) => ticket.status !== "CANCELLED",
  );
  const userTickets = currentUser
    ? activeTickets.filter((ticket) => ticket.userId === currentUser.id)
    : [];
  const userTicketsCount = userTickets.length;
  const isRegistered = userTicketsCount > 0;
  const currentTicket = userTickets[0];
  const canAccessMessages = Boolean(
    currentUser && tokenAuth && (isRegistered || isOwner),
  );
  const capacity = Math.max(1, Number(event.capacity) || 1);
  const remainingPlaces = Math.max(0, capacity - activeTickets.length);
  const filledPercent = Math.min(
    100,
    Math.round((activeTickets.length / capacity) * 100),
  );
  const remainingPercent = Math.max(0, 100 - filledPercent);

  const eventEnd = getEventEnd(event.endDate, event.endTime);
  // Sans date de fin : terminé à la fin du jour de début.
  // eslint-disable-next-line react-hooks/purity
  const isExpired = isEventExpired(event, Date.now());
  const isCancelled = Boolean(event.cancelledAt);
  const isAdmin = currentUser?.role === "ADMIN";
  const visibility = getVisibilityControl(event, isAdmin);
  const eventStart = getEventEnd(event.startDate, event.startTime);
  // eslint-disable-next-line react-hooks/purity
  const hasStarted = eventStart ? eventStart.getTime() <= Date.now() : false;
  const onlineStatus: OnlineEventStatus = isExpired
    ? "ended"
    : hasStarted
      ? "live"
      : "upcoming";
  const onlineStartLabel = eventStart
    ? new Intl.DateTimeFormat("fr-FR", {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Porto-Novo",
      }).format(eventStart)
    : undefined;

  const organizer = event.organisateur;
  const organizerName = organizer
    ? `${organizer.prenom} ${organizer.nom}`
    : "Organisateur";
  const safeImage = (value: string) => value.replaceAll('"', "%22");
  const online = isOnlineEvent(event);
  const locationLabel = getEventLocationLabel(event);
  const startTimeLabel = formatTime(event.startTime);
  const endTimeLabel = formatTime(event.endTime);
  const timeDisplay = startTimeLabel
    ? endTimeLabel
      ? `${startTimeLabel} – ${endTimeLabel}`
      : startTimeLabel
    : "Horaire à confirmer";

  const isFree = !event.paymentRequired;
  const reviewCount = reviewsData?.summary?.count ?? 0;
  const reviewAvg = reviewsData?.summary?.average ?? null;

  // Événements similaires (même catégorie en priorité, jusqu'à 4 cartes)
  const otherEvents = (allEventsRes?.events || []).filter(
    (e) => Number(e.id) !== Number(event.id),
  );
  const similarEvents = [
    ...otherEvents.filter(
      (e) => event.category && e.category === event.category,
    ),
    ...otherEvents.filter(
      (e) => !event.category || e.category !== event.category,
    ),
  ].slice(0, 4);

  // Données structurées JSON-LD (schema.org/Event) pour le SEO
  const eventUrl = `${SITE_URL}/events/${event.id}`;
  const ticketTypes = event.ticketTypes || [];
  const offers =
    ticketTypes.length > 0
      ? ticketTypes.map((t) => ({
          "@type": "Offer",
          name: t.name,
          url: eventUrl,
          price: Number(t.price) || 0,
          priceCurrency: event.currency || "XOF",
          // Date de mise en vente : création du type de billet.
          validFrom: t.createdAt || event.createdAt || undefined,
          availability:
            t.remaining > 0
              ? "https://schema.org/InStock"
              : "https://schema.org/SoldOut",
        }))
      : [
          {
            "@type": "Offer",
            url: eventUrl,
            price: isFree ? 0 : Number(event.paymentPrice) || 0,
            priceCurrency: event.currency || "XOF",
            // Date de mise en vente : publication de l'événement.
            validFrom: event.createdAt || undefined,
            availability:
              remainingPlaces > 0
                ? "https://schema.org/InStock"
                : "https://schema.org/SoldOut",
          },
        ];
  // « Lieu, Ville, Pays » : les deux dernières parties donnent la ville et le pays.
  const addressParts = locationLabel.split(",").map((part) => part.trim());
  const postalAddress = {
    "@type": "PostalAddress",
    streetAddress: locationLabel,
    addressLocality: addressParts.length >= 2 ? addressParts.at(-2) : undefined,
    addressCountry: countryCode(
      addressParts.length >= 2 ? addressParts.at(-1) : undefined,
    ),
  };
  const organizerSchema = {
    "@type": "Person",
    name: organizerName,
    url: eventUrl,
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    description: event.description || undefined,
    startDate: eventStart ? eventStart.toISOString() : event.startDate,
    endDate: eventEnd ? eventEnd.toISOString() : event.endDate || undefined,
    eventStatus: isCancelled
      ? "https://schema.org/EventCancelled"
      : "https://schema.org/EventScheduled",
    eventAttendanceMode: online
      ? "https://schema.org/OnlineEventAttendanceMode"
      : "https://schema.org/OfflineEventAttendanceMode",
    location: online
      ? {
          "@type": "VirtualLocation",
          name: "Événement en ligne",
          url: eventUrl,
        }
      : { "@type": "Place", name: locationLabel, address: postalAddress },
    image: event.image ? [event.image] : undefined,
    organizer: organizerSchema,
    // Aucun champ « artiste » : l'organisateur sert d'intervenant.
    performer: organizerSchema,
    offers,
  };

  return (
    <main className={styles.page}>
      <DarkBrowserChrome />
      <script
        type="application/ld+json"
        // « < » échappé : un titre contenant </script> ne doit pas pouvoir
        // fermer la balise et exécuter du code chez les visiteurs.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      {/* En-tête visuel immersif */}
      <section className={styles.hero}>
        <div className={styles.heroAmbient} aria-hidden="true">
          <Image
            src={event.image || "/events-hero-fallback.jpg"}
            alt=""
            fill
            // Fond flouté et presque transparent : une petite image suffit.
            sizes="128px"
            className={styles.heroAmbientImg}
          />
          <div className={styles.heroAmbientOverlay} />
        </div>

        <div className={styles.heroInner}>
          <nav aria-label="Fil d'Ariane" className={styles.breadcrumb}>
            <Link href="/">Accueil</Link>
            <ChevronRight size={13} aria-hidden="true" />
            <Link href="/events">Événements</Link>
            <ChevronRight size={13} aria-hidden="true" />
            <span className={styles.breadcrumbCurrent}>{event.title}</span>
          </nav>

          <div className={styles.heroGalleryWrap}>
            <EventHeroLightbox
              image={event.image}
              gallery={event.gallery}
              title={event.title}
            />
          </div>
        </div>
      </section>

      {/* Corps principal */}
      <div className={styles.container}>
        <div className={styles.grid}>
          {/* Colonne gauche : Infos, Onglets, Organisateur, Avis, Messagerie */}
          <div className={styles.mainCol}>
            {/* Badges */}
            <div className={styles.pillsRow}>
              <Link
                href={
                  event.category
                    ? `/events?category=${encodeURIComponent(event.category)}`
                    : "/events"
                }
                className={styles.categoryPill}
              >
                {getCategoryLabel(event.category)}
              </Link>

              {filledPercent >= 80 && !isExpired && remainingPlaces > 0 && (
                <span className={styles.hotPill}>
                  <Flame size={13} aria-hidden="true" />
                  {filledPercent}% des places réservées
                </span>
              )}

              {isFree && <span className={styles.freePill}>Entrée libre</span>}

              {online && (
                <span className={styles.onlinePill}>
                  <Video size={13} aria-hidden="true" />
                  En ligne
                </span>
              )}
            </div>

            <h1 className={styles.title}>{event.title}</h1>

            {/* Note réelle + Favori + Partage */}
            <div className={styles.metaBar}>
              {reviewCount > 0 && reviewAvg !== null ? (
                <a href="#avis" className={styles.ratingLink}>
                  <span className={styles.starsRow} aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        size={15}
                        className={
                          n <= Math.round(reviewAvg)
                            ? styles.starFilled
                            : styles.starEmpty
                        }
                      />
                    ))}
                  </span>
                  <strong>{reviewAvg.toFixed(1).replace(".", ",")}</strong>
                  <span className={styles.metaMuted}>· {reviewCount} avis</span>
                </a>
              ) : (
                <span className={styles.participantsStat}>
                  <Users size={15} aria-hidden="true" />
                  <span>
                    {activeTickets.length} participant
                    {activeTickets.length > 1 ? "s" : ""}
                  </span>
                </span>
              )}

              <span className={styles.metaDivider} aria-hidden="true" />

              <div className={styles.metaActions}>
                <FavoriteButton
                  eventId={event.id}
                  eventTitle={event.title}
                  variant="dark"
                />
                <EventShareButton eventId={event.id} eventTitle={event.title} />
              </div>
            </div>

            {/* Bandeau déjà inscrit */}
            {isRegistered && (
              <div className={styles.registeredBanner}>
                <div className={styles.registeredBannerIcon}>
                  <CheckCircle2 size={22} aria-hidden="true" />
                </div>
                <div className={styles.registeredBannerText}>
                  <p className={styles.registeredBannerTitle}>
                    Vous participez à cet événement !
                  </p>
                  <p className={styles.registeredBannerSubtitle}>
                    {userTicketsCount > 1
                      ? `Vous avez ${userTicketsCount} places réservées. Retrouvez vos QR codes dans « Mes billets ».`
                      : "Votre place est réservée. Présentez votre QR code d'accès à l'entrée."}
                  </p>
                </div>
                <Link href="/tickets" className={styles.registeredBannerBtn}>
                  <span>Mes billets ({userTicketsCount})</span>
                </Link>
              </div>
            )}

            {/* 3 cartes infos rapides : Date, Heure, Lieu */}
            <div className={styles.quickCards}>
              <div className={styles.quickCard}>
                <span className={styles.quickIcon}>
                  <CalendarDays size={19} aria-hidden="true" />
                </span>
                <div className={styles.quickText}>
                  <p className={styles.quickLabel}>Date</p>
                  <p className={styles.quickValue}>
                    {formatLongDate(event.startDate)}
                  </p>
                  {!isExpired && !isCancelled && (
                    <a
                      href={getCalendarUrl(event.id)}
                      className={styles.quickLink}
                    >
                      Ajouter au calendrier
                    </a>
                  )}
                </div>
              </div>

              <div className={styles.quickCard}>
                <span className={styles.quickIcon}>
                  <Clock size={19} aria-hidden="true" />
                </span>
                <div className={styles.quickText}>
                  <p className={styles.quickLabel}>Heure</p>
                  <p className={styles.quickValue}>{timeDisplay}</p>
                  {event.endDate && event.endDate !== event.startDate && (
                    <span className={styles.quickSub}>
                      Fin le {formatShortDate(event.endDate)}
                    </span>
                  )}
                </div>
              </div>

              <div className={styles.quickCard}>
                <span className={styles.quickIcon}>
                  {online ? (
                    <Video size={19} aria-hidden="true" />
                  ) : (
                    <MapPin size={19} aria-hidden="true" />
                  )}
                </span>
                <div className={styles.quickText}>
                  <p className={styles.quickLabel}>
                    {online ? "Format" : "Lieu"}
                  </p>
                  <p className={styles.quickValue}>{locationLabel}</p>
                  {!online && event.location && (
                    <a
                      href={`https://maps.google.com/?q=${encodeURIComponent(event.location)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.quickLink}
                    >
                      Voir sur la carte
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Onglets : Description, Programme, Infos pratiques, Localisation, Conditions */}
            <EventDetailTabs
              description={event.description}
              program={event.program}
              practicalInfo={event.practicalInfo}
              refundPolicy={event.refundPolicy}
              isPaid={Boolean(event.paymentRequired)}
              isOnline={online}
              nominative={Boolean(event.nominative)}
              mapSlot={
                !online ? (
                  <EventMap title={event.title} location={event.location} />
                ) : null
              }
            />

            {/* Carte Organisateur */}
            <section
              className={styles.organizerCard}
              aria-label="Organisateur de l'événement"
            >
              <div
                className={styles.organizerAvatar}
                style={
                  organizer?.photo
                    ? {
                        backgroundImage: `url("${safeImage(cloudinaryThumb(organizer.photo, 160))}")`,
                        backgroundPosition: "center",
                        backgroundSize: "cover",
                      }
                    : undefined
                }
              >
                {!organizer?.photo && (
                  <span className={styles.avatarLetter}>
                    {organizerName.charAt(0)}
                  </span>
                )}
              </div>

              <div className={styles.organizerMeta}>
                <p className={styles.organizerLabel}>Organisé par</p>
                <p className={styles.organizerName}>
                  <span>{organizerName}</span>
                  <BadgeCheck
                    size={16}
                    className={styles.verifiedIcon}
                    aria-hidden="true"
                  />
                </p>
                {organizer?.email && (
                  <p className={styles.organizerEmail}>{organizer.email}</p>
                )}
              </div>

              <div className={styles.organizerCtas}>
                {canAccessMessages ? (
                  <a href="#event-messages" className={styles.contactBtn}>
                    <MessageCircle size={16} aria-hidden="true" />
                    <span>Contacter</span>
                  </a>
                ) : (
                  <Link href="/messages" className={styles.contactBtn}>
                    <MessageCircle size={16} aria-hidden="true" />
                    <span>Messages</span>
                  </Link>
                )}
              </div>
            </section>

            {/* Avis des participants */}
            <section
              id="avis"
              className={styles.sectionBlock}
              aria-labelledby="rev-title"
            >
              <div className={styles.sectionHeader}>
                <h2 id="rev-title">
                  <Star size={19} aria-hidden="true" />
                  Avis des participants
                </h2>
                {reviewCount > 0 && (
                  <span className={styles.sectionBadge}>
                    {reviewCount} avis vérifié{reviewCount > 1 ? "s" : ""}
                  </span>
                )}
              </div>
              <div className={styles.sectionCard}>
                <EventReviews
                  eventId={event.id}
                  reviews={reviewsData.reviews}
                  summary={reviewsData.summary}
                  isExpired={isExpired}
                />
              </div>
            </section>

            {/* Liste participants (Organisateur uniquement) */}
            {isOwner && (
              <section className={styles.sectionBlock}>
                <div className={styles.sectionHeader}>
                  <h2>
                    <Users size={19} aria-hidden="true" />
                    Participants ({tickets.length})
                  </h2>
                  <span className={styles.sectionBadge}>
                    {remainingPlaces} / {capacity} places libres
                  </span>
                </div>
                <div className={styles.sectionCard}>
                  {tickets.length ? (
                    <div className={styles.participantsList}>
                      {tickets.map((ticket) => {
                        const name = ticket.user
                          ? `${ticket.user.prenom} ${ticket.user.nom}`
                          : `Participant #${ticket.userId}`;
                        return (
                          <div
                            key={ticket.id}
                            className={styles.participantItem}
                          >
                            <div className={styles.participantInfo}>
                              <div
                                className={styles.participantAvatar}
                                style={
                                  ticket.user?.photo
                                    ? {
                                        backgroundImage: `url("${safeImage(cloudinaryThumb(ticket.user.photo, 112))}")`,
                                        backgroundPosition: "center",
                                        backgroundSize: "cover",
                                      }
                                    : undefined
                                }
                              >
                                {!ticket.user?.photo && (
                                  <span className={styles.avatarLetter}>
                                    {name.charAt(0)}
                                  </span>
                                )}
                              </div>
                              <div className={styles.participantDetails}>
                                <p className={styles.participantName}>{name}</p>
                                <p className={styles.participantEmail}>
                                  {ticket.user?.email || ticket.status}
                                </p>
                              </div>
                            </div>
                            <span className={styles.ticketStatus}>
                              {ticket.status}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className={styles.emptyState}>
                      <Users size={24} aria-hidden="true" />
                      <p>Aucun participant inscrit pour cet événement.</p>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Messagerie temps réel (inscrits & organisateur) */}
            {canAccessMessages && currentUser && tokenAuth && (
              <section id="event-messages" className={styles.sectionBlock}>
                <div className={styles.sectionHeader}>
                  <h2>
                    <MessageCircle size={19} aria-hidden="true" />
                    Messagerie de l&apos;événement
                  </h2>
                </div>
                <div className={styles.sectionCard}>
                  <MessageClient
                    key={event.id}
                    eventId={event.id}
                    token={tokenAuth}
                    currentUserId={currentUser.id}
                    currentUser={{
                      id: currentUser.id,
                      prenom: currentUser.prenom,
                      nom: currentUser.nom,
                      photo: currentUser.photo,
                    }}
                    organizerId={event.organisateurId}
                    canChat
                    initialMessages={event.messages || []}
                  />
                </div>
              </section>
            )}
          </div>

          {/* Colonne droite : Billetterie interactive sticky */}
          <aside className={styles.sidebar} aria-labelledby="book-title">
            <div className={styles.bookingCard}>
              <div className={styles.bookingHeader}>
                <h2 id="book-title">
                  {isCancelled
                    ? "Événement annulé"
                    : isOwner
                      ? "Gérer l'événement"
                      : isRegistered
                        ? "Votre réservation"
                        : isFree
                          ? "Réserver ma place"
                          : "Choisir mes billets"}
                </h2>
                {!isCancelled && (
                  <span className={styles.remainingTag}>
                    {remainingPlaces > 0
                      ? `${remainingPercent}% restant`
                      : "Complet"}
                  </span>
                )}
              </div>

              {/* Jauge de remplissage */}
              {!isCancelled && (
                <>
                  <div
                    className={styles.progressTrack}
                    role="progressbar"
                    aria-valuenow={filledPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${filledPercent}% des places réservées`}
                  >
                    <div
                      className={styles.progressFill}
                      style={{ width: `${Math.max(4, filledPercent)}%` }}
                    />
                  </div>

                  <p className={styles.capacityCaption}>
                    {remainingPlaces} place{remainingPlaces > 1 ? "s" : ""}{" "}
                    disponible{remainingPlaces > 1 ? "s" : ""} sur {capacity}
                  </p>
                </>
              )}

              {visibility.hidden && !isCancelled && (
                <p className={styles.cancelledNotice} role="status">
                  <EyeOff size={18} aria-hidden="true" />
                  {isOwner || isAdmin
                    ? visibility.note
                    : "Cet événement n'est plus proposé à la réservation. Votre billet reste valable."}
                </p>
              )}

              {/* QR code direct si déjà inscrit */}
              {isRegistered && currentTicket?.qrCode && (
                <div className={styles.ticketBoxWrapper}>
                  <TicketQRCode
                    value={currentTicket.qrCode}
                    status={currentTicket.status}
                  />
                  {!isExpired && (
                    <a
                      href={getCalendarUrl(event.id)}
                      className={styles.calendarLink}
                    >
                      <CalendarPlus size={16} aria-hidden="true" />
                      Ajouter au calendrier
                    </a>
                  )}
                  {userTicketsCount > 1 && (
                    <div className={styles.multiTicketsNotice}>
                      <p>
                        Vous disposez de{" "}
                        <strong>{userTicketsCount} billets</strong> au total.
                      </p>
                      <Link href="/tickets" className={styles.multiTicketsLink}>
                        Voir tous mes billets et QR codes
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {/* Accès lien en ligne pour inscrits & organisateur */}
              {online && event.onlineUrl && (
                <JoinOnlineCard
                  url={event.onlineUrl}
                  status={onlineStatus}
                  startLabel={onlineStartLabel}
                />
              )}

              {/* Sélecteur en direct / Actions organisateur ou inscrit */}
              {(!visibility.hidden || isOwner || isRegistered) && (
                <EventActions
                  eventId={event.id}
                  eventTitle={event.title}
                  isOwner={isOwner}
                  isRegistered={isRegistered}
                  ticketId={currentTicket?.id}
                  paymentRequired={event.paymentRequired}
                  isExpired={isExpired}
                  isFull={remainingPlaces === 0}
                  remainingPlaces={remainingPlaces}
                  event={event}
                  userTicketsCount={userTicketsCount}
                  isAuthenticated={Boolean(currentUser)}
                  isAdmin={isAdmin}
                />
              )}
            </div>
          </aside>
        </div>

        {/* Vous aimerez aussi */}
        {similarEvents.length > 0 && (
          <section
            className={styles.similarSection}
            aria-labelledby="sim-title"
          >
            <div className={styles.similarHeader}>
              <h2 id="sim-title">Vous aimerez aussi</h2>
              <Link
                href={
                  event.category
                    ? `/events?category=${encodeURIComponent(event.category)}`
                    : "/events"
                }
                className={styles.seeMoreLink}
              >
                <span>Voir plus</span>
              </Link>
            </div>

            <div className={styles.similarGrid}>
              {similarEvents.map((sim) => {
                const simFree = !sim.paymentRequired;
                return (
                  <Link
                    key={sim.id}
                    href={`/events/${sim.id}`}
                    className={styles.similarCard}
                  >
                    <div className={styles.similarMedia}>
                      <Image
                        src={sim.image || "/events-hero-fallback.jpg"}
                        alt={sim.title}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        className={styles.similarImg}
                      />
                      <span className={styles.similarPriceBadge}>
                        {simFree
                          ? "Gratuit"
                          : `${Math.round(Number(sim.paymentPrice) || 0).toLocaleString("fr-FR")} FCFA`}
                      </span>
                    </div>
                    <div className={styles.similarBody}>
                      <p className={styles.similarCat}>
                        {getCategoryLabel(sim.category)}
                      </p>
                      <h3 className={styles.similarTitle}>{sim.title}</h3>
                      <p className={styles.similarMeta}>
                        <CalendarDays size={13} aria-hidden="true" />
                        <span>{formatShortDate(sim.startDate)}</span>
                      </p>
                      <p className={styles.similarMeta}>
                        <MapPin size={13} aria-hidden="true" />
                        <span>{getEventLocationLabel(sim)}</span>
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
