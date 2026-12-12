"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  BellRing,
  Compass,
  LifeBuoy,
  QrCode,
  ReceiptText,
  WifiOff,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import Ticket, { TicketSkeleton } from "@/components/ui/Ticket";
import { getMyRefunds } from "@/actions/payment";
import { useAuth } from "@/hooks/useAuth";
import { useTicketsByUser } from "@/hooks/useParticipants";
import { getEventLocationLabel } from "@/lib/event-location";
import style from "./style.module.scss";

type TicketList = NonNullable<ReturnType<typeof useTicketsByUser>["data"]>;
type TicketGroup = { event: TicketList[number]["event"]; tickets: TicketList };

const OFFLINE_CACHE_EVENT = "ge-offline-tickets-updated";

const subscribeOfflineCache = (callback: () => void) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(OFFLINE_CACHE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(OFFLINE_CACHE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
};

const readOfflineTicketsRaw = (key: string | null): string => {
  if (!key || typeof window === "undefined") return "[]";
  try {
    return window.localStorage.getItem(key) || "[]";
  } catch {
    return "[]";
  }
};

/** Fin de l'événement (dernier jour, 23:59) : passé ce moment, il est terminé. */
const eventEndTime = (event: TicketGroup["event"]) => {
  const value = event?.endDate || event?.startDate;
  if (!value) return Number.POSITIVE_INFINITY;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return Number.POSITIVE_INFINITY;
  date.setHours(23, 59, 59, 999);
  return date.getTime();
};

const eventStartTime = (event: TicketGroup["event"]) => {
  const time = event?.startDate ? new Date(event.startDate).getTime() : NaN;
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
};

const formatLongDate = (value?: string | null) => {
  if (!value) return "Date à confirmer";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date à confirmer";
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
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

const getCountdownLabel = (
  startDate?: string | null,
  nowMs?: number,
): string | null => {
  if (!startDate || !nowMs) return null;
  const date = new Date(startDate);
  if (Number.isNaN(date.getTime())) return null;
  const now = new Date(nowMs);
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const target = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
  const days = Math.round((target - today) / 86_400_000);
  if (days < 0) return null;
  if (days === 0) return "aujourd'hui";
  if (days === 1) return "demain";
  return `dans ${days} jours`;
};

export default function ParticipationsPage() {
  const { user, loading: authLoading } = useAuth();
  const cacheKey = user?.id ? `ge_offline_tickets_${user.id}` : null;

  const ticketsQuery = useTicketsByUser(
    user?.id,
    !authLoading && Boolean(user),
  );

  // Sauvegarde locale automatique pour un accès garanti hors connexion à l'entrée.
  useEffect(() => {
    if (!cacheKey || !ticketsQuery.data) return;
    try {
      window.localStorage.setItem(cacheKey, JSON.stringify(ticketsQuery.data));
      window.dispatchEvent(new Event(OFFLINE_CACHE_EVENT));
    } catch {
      // Stockage local indisponible.
    }
  }, [cacheKey, ticketsQuery.data]);

  const cachedRaw = useSyncExternalStore(
    subscribeOfflineCache,
    () => readOfflineTicketsRaw(cacheKey),
    () => "[]",
  );

  const cachedTickets = useMemo<TicketList>(() => {
    try {
      const parsed = JSON.parse(cachedRaw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [cachedRaw]);

  const usingOfflineFallback = ticketsQuery.isError && cachedTickets.length > 0;
  const ticketsData =
    ticketsQuery.data ?? (usingOfflineFallback ? cachedTickets : undefined);

  const refundsQuery = useQuery({
    queryKey: ["payments", "refunds", "mine", user?.id],
    queryFn: getMyRefunds,
    enabled: !authLoading && Boolean(user),
  });
  const refundsData = refundsQuery.data?.refunds;
  const refunds = useMemo(() => refundsData || [], [refundsData]);

  // Un billet annulé ou ayant une demande de remboursement n'apparaît que dans « Mes remboursements ».
  const refundedTicketIds = useMemo(
    () => new Set(refunds.map((refund) => String(refund.ticketId))),
    [refunds],
  );
  const tickets = useMemo(
    () =>
      (ticketsData || []).filter(
        (t) =>
          t.status?.toUpperCase() !== "CANCELLED" &&
          !refundedTicketIds.has(String(t.id)),
      ),
    [ticketsData, refundedTicketIds],
  );

  const [now] = useState(() => Date.now());

  const { upcoming, past } = useMemo(() => {
    const map = new Map<number | string, TicketGroup>();
    for (const t of tickets) {
      const eventId = t.event?.id;
      if (!eventId) continue;
      if (!map.has(eventId)) {
        map.set(eventId, { event: t.event, tickets: [] });
      }
      map.get(eventId)!.tickets.push(t);
    }
    const groups = Array.from(map.values());
    return {
      upcoming: groups
        .filter((g) => eventEndTime(g.event) >= now)
        .sort((a, b) => eventStartTime(a.event) - eventStartTime(b.event)),
      past: groups
        .filter((g) => eventEndTime(g.event) < now)
        .sort((a, b) => eventStartTime(b.event) - eventStartTime(a.event)),
    };
  }, [tickets, now]);

  const [timeline, setTimeline] = useState<"upcoming" | "past">("upcoming");
  const [nextOpenKey, setNextOpenKey] = useState(0);

  const shownGroups = timeline === "past" ? past : upcoming;
  const nextGroup = upcoming[0] ?? null;
  const nextCountdown = nextGroup
    ? getCountdownLabel(nextGroup.event?.startDate, now)
    : null;
  const upcomingCount = upcoming.length;
  const upcomingSeats = useMemo(
    () => upcoming.reduce((sum, group) => sum + group.tickets.length, 0),
    [upcoming],
  );

  const loading =
    authLoading || (ticketsQuery.isPending && !usingOfflineFallback);

  const refundStatusLabels: Record<string, string> = {
    PENDING: "En attente",
    COMPLETED: "Remboursé",
    FAILED: "Échec",
    REJECTED: "Refusé",
  };

  return (
    <main className={style.parent_container}>
      <header className={style.header_section}>
        <div className={style.header_content}>
          <div className={style.header_text}>
            <h1 className={style.main_title}>Mes billets</h1>
            <p className={style.description}>
              Vos billets QR code, toujours dans votre poche - même sans
              connexion à l&apos;entrée.
            </p>
          </div>

          <div className={style.header_stats}>
            <div
              className={style.stat_pill}
              aria-label={`${upcomingCount} événement${upcomingCount > 1 ? "s" : ""} à venir`}
            >
              <span className={style.stat_value}>{upcomingCount}</span>
              <span className={style.stat_label}>À venir</span>
            </div>
            <div
              className={style.stat_pill}
              aria-label={`${upcomingSeats} place${upcomingSeats > 1 ? "s" : ""} active${upcomingSeats > 1 ? "s" : ""}`}
            >
              <span className={style.stat_value_muted}>{upcomingSeats}</span>
              <span className={style.stat_label}>
                {upcomingSeats > 1 ? "Places" : "Place"}
              </span>
            </div>
            <Link href="/events" className={style.explore_btn}>
              <Compass size={15} aria-hidden="true" />
              <span>Explorer</span>
            </Link>
          </div>
        </div>
      </header>

      <section className={style.content_section} aria-live="polite">
        {/* Barre d'onglets vitrée + mention hors connexion */}
        <div className={style.toolbar_card}>
          <div
            className={style.timeline_toggle}
            role="tablist"
            aria-label="Filtrer mes billets"
          >
            <button
              type="button"
              role="tab"
              aria-selected={timeline === "upcoming"}
              className={`${style.timeline_btn} ${
                timeline === "upcoming" ? style.active : ""
              }`}
              onClick={() => setTimeline("upcoming")}
            >
              À venir
              <span className={style.timeline_count}>{upcoming.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={timeline === "past"}
              className={`${style.timeline_btn} ${
                timeline === "past" ? style.active : ""
              }`}
              onClick={() => setTimeline("past")}
            >
              Passés
              <span className={style.timeline_count}>{past.length}</span>
            </button>
          </div>

          <p
            className={`${style.offline_note} ${
              usingOfflineFallback ? style.offline_note_active : ""
            }`}
          >
            <WifiOff size={14} aria-hidden="true" />
            <span>
              {usingOfflineFallback
                ? "Mode hors connexion · Billets enregistrés localement"
                : "Disponibles hors connexion après une première ouverture"}
            </span>
          </p>
        </div>

        {loading ? (
          <div
            className={style.ticket_list}
            aria-busy="true"
            aria-label="Chargement de vos billets"
          >
            {Array.from({ length: 3 }, (_, index) => (
              <TicketSkeleton key={index} />
            ))}
          </div>
        ) : ticketsQuery.isError && !usingOfflineFallback ? (
          <div className={`${style.state} ${style.error}`}>
            Impossible de charger vos billets. Vérifiez votre connexion.
          </div>
        ) : upcoming.length + past.length === 0 ? (
          <div className={style.state}>
            <div className={style.state_icon}>
              <QrCode size={28} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <h2>Aucun billet pour le moment</h2>
            <p>
              Concerts, conférences, formations… Trouvez votre prochaine sortie
              et retrouvez vos QR codes d&apos;accès ici.
            </p>
            <Link href="/events" className={style.state_action}>
              <Compass size={15} aria-hidden="true" />
              <span>Découvrir les événements</span>
            </Link>
          </div>
        ) : (
          <div className={style.panel_body}>
            {/* Bandeau « Prochain événement » avec accès QR en 1 clic */}
            {timeline === "upcoming" && nextGroup && (
              <section
                className={style.next_banner}
                aria-label="Prochain événement"
              >
                <span className={style.next_icon} aria-hidden="true">
                  <BellRing size={22} />
                </span>
                <div className={style.next_info}>
                  <p className={style.next_kicker}>
                    Prochain événement
                    {nextCountdown ? ` · ${nextCountdown}` : ""}
                  </p>
                  <h2 className={style.next_title}>{nextGroup.event?.title}</h2>
                  <p className={style.next_meta}>
                    {formatLongDate(nextGroup.event?.startDate)}
                    {nextGroup.event?.startTime
                      ? ` à ${formatShortTime(nextGroup.event.startTime)}`
                      : ""}
                    {" · "}
                    {getEventLocationLabel(nextGroup.event)}
                  </p>
                </div>
                <button
                  type="button"
                  className={style.next_cta}
                  onClick={() => setNextOpenKey((k) => k + 1)}
                >
                  <QrCode size={16} aria-hidden="true" />
                  <span>Afficher mon QR</span>
                </button>
              </section>
            )}

            {shownGroups.length > 0 ? (
              <ul className={style.ticket_list} role="list">
                {shownGroups.map((group, index) => (
                  <li key={group.event.id}>
                    <Ticket
                      tickets={group.tickets}
                      isPast={timeline === "past"}
                      openRequestKey={
                        timeline === "upcoming" && index === 0
                          ? nextOpenKey
                          : undefined
                      }
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <div className={`${style.state} ${style.state_compact}`}>
                <p>
                  {timeline === "past"
                    ? "Pas encore d'événement passé dans votre historique."
                    : "Aucun billet à venir pour le moment."}
                </p>
                {timeline === "upcoming" && (
                  <Link href="/events" className={style.state_action}>
                    <Compass size={15} aria-hidden="true" />
                    <span>Explorer les événements</span>
                  </Link>
                )}
              </div>
            )}
          </div>
        )}

        {/* Remboursements */}
        {!refundsQuery.isPending && refunds.length > 0 && (
          <section className={style.refunds_section}>
            <div className={style.refunds_header}>
              <ReceiptText size={18} aria-hidden="true" />
              <h2>Mes remboursements</h2>
              <span className={style.refunds_count}>{refunds.length}</span>
            </div>
            <div className={style.refunds_list}>
              {refunds.map((refund) => (
                <article className={style.refund_card} key={refund.id}>
                  <div>
                    <h3>{refund.ticket?.event?.title || "Événement"}</h3>
                    <p>{refund.reason || "Aucun motif renseigné"}</p>
                  </div>
                  <strong>
                    {new Intl.NumberFormat("fr-FR", {
                      style: "currency",
                      currency: refund.currency || "XOF",
                      maximumFractionDigits: 0,
                    }).format(refund.amount)}
                  </strong>
                  <span
                    className={style[`refund_${refund.status.toLowerCase()}`]}
                  >
                    {refundStatusLabels[refund.status] || refund.status}
                  </span>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Encart d'aide billet manquant */}
        <aside className={style.support_card} aria-label="Aide billetterie">
          <span className={style.support_icon} aria-hidden="true">
            <LifeBuoy size={22} />
          </span>
          <div className={style.support_text}>
            <p className={style.support_title}>Un billet manquant ?</p>
            <p className={style.support_desc}>
              Vérifiez l&apos;adresse e-mail utilisée lors de l&apos;achat dans
              vos réglages ou contactez notre support.
            </p>
          </div>
          <Link href="/settings" className={style.support_btn}>
            Vérifier mon compte
          </Link>
        </aside>
      </section>
    </main>
  );
}
