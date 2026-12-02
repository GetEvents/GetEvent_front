"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Compass, Heart } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import EventCard from "@/components/ui/EventCart";
import { getFavoriteEvents } from "@/actions/billetterie";
import { useFavoriteIds } from "@/components/ui/FavoriteButton";
import { useAuth } from "@/hooks/useAuth";
import style from "./style.module.scss";

const isPastEvent = (
  event: { endDate?: string | null; startDate?: string | null },
  now: number,
) => {
  const value = event.endDate || event.startDate;
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  date.setHours(23, 59, 59, 999);
  return date.getTime() < now;
};

/** Mes favoris : événements enregistrés avec le cœur. */
export default function FavoritesPage() {
  const { user, loading: authLoading } = useAuth();
  const { data: ids } = useFavoriteIds();
  const eventsQuery = useQuery({
    // Rechargée quand la liste des favoris change (ajout / retrait).
    queryKey: ["favorites", "events", ids?.join(",") ?? ""],
    queryFn: getFavoriteEvents,
    enabled: !authLoading && Boolean(user),
  });

  // Un favori retiré disparaît tout de suite, sans attendre le rechargement.
  const events = useMemo(
    () =>
      (eventsQuery.data || []).filter(
        (event) => !ids || ids.includes(event.id),
      ),
    [eventsQuery.data, ids],
  );

  const [now] = useState(() => Date.now());
  const [filter, setFilter] = useState<"all" | "upcoming" | "past">("all");

  const { upcoming, past } = useMemo(() => {
    const up = [];
    const pa = [];
    for (const ev of events) {
      if (isPastEvent(ev, now)) pa.push(ev);
      else up.push(ev);
    }
    return { upcoming: up, past: pa };
  }, [events, now]);

  const shownEvents =
    filter === "upcoming" ? upcoming : filter === "past" ? past : events;

  const loading = authLoading || eventsQuery.isPending;

  return (
    <main className={style.parent_container}>
      <header className={style.header_section}>
        <div className={style.header_content}>
          <div className={style.header_text}>
            <h1 className={style.main_title}>Mes favoris</h1>
            <p className={style.description}>
              Les événements que vous avez gardés de côté pour réserver au bon
              moment.
            </p>
          </div>

          <div className={style.header_stats}>
            <div
              className={style.stat_pill}
              aria-label={`${events.length} favori${events.length > 1 ? "s" : ""}`}
            >
              <span className={style.stat_value}>{events.length}</span>
              <span className={style.stat_label}>
                {events.length > 1 ? "Favoris" : "Favori"}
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
        {!loading && events.length === 0 ? (
          <div className={style.state}>
            <div className={style.state_icon}>
              <Heart size={28} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <h2>Aucun favori pour le moment</h2>
            <p>Touchez le cœur d&apos;un événement pour le retrouver ici.</p>
            <Link href="/events" className={style.state_action}>
              <Compass size={15} aria-hidden="true" />
              <span>Découvrir les événements</span>
            </Link>
          </div>
        ) : (
          <>
            {!loading && events.length > 0 && (
              <div className={style.toolbar}>
                <div>
                  <h2 className={style.section_title}>
                    {filter === "upcoming"
                      ? "Favoris à venir"
                      : filter === "past"
                        ? "Favoris passés"
                        : "Tous vos favoris"}
                  </h2>
                  <p className={style.section_subtitle}>
                    {shownEvents.length} événement
                    {shownEvents.length > 1 ? "s" : ""} enregistré
                    {shownEvents.length > 1 ? "s" : ""}
                  </p>
                </div>

                <div
                  className={style.filter_toggle}
                  role="group"
                  aria-label="Filtrer les favoris"
                >
                  <button
                    type="button"
                    className={`${style.filter_btn} ${
                      filter === "all" ? style.active : ""
                    }`}
                    aria-pressed={filter === "all"}
                    onClick={() => setFilter("all")}
                  >
                    Tous
                    <span className={style.filter_count}>{events.length}</span>
                  </button>
                  <button
                    type="button"
                    className={`${style.filter_btn} ${
                      filter === "upcoming" ? style.active : ""
                    }`}
                    aria-pressed={filter === "upcoming"}
                    onClick={() => setFilter("upcoming")}
                  >
                    À venir
                    <span className={style.filter_count}>
                      {upcoming.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`${style.filter_btn} ${
                      filter === "past" ? style.active : ""
                    }`}
                    aria-pressed={filter === "past"}
                    onClick={() => setFilter("past")}
                  >
                    Passés
                    <span className={style.filter_count}>{past.length}</span>
                  </button>
                </div>
              </div>
            )}

            {!loading && shownEvents.length === 0 ? (
              <div className={`${style.state} ${style.state_compact}`}>
                <p>
                  {filter === "past"
                    ? "Aucun favori passé."
                    : "Aucun favori à venir."}
                </p>
              </div>
            ) : (
              <EventCard
                message={null}
                eventList={shownEvents}
                loading={loading}
                current_user={user}
                state={null}
                show={false}
                handleClose={() => {}}
                emptyMessage={null}
              />
            )}
          </>
        )}
      </section>
    </main>
  );
}
