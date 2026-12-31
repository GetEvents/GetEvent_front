"use client";

import { useState } from "react";
import Link from "next/link";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { getAdminEvents, setPayoutException } from "@/actions/event";
import { eventKeys, useEventVisibility } from "@/hooks/useEvents";
import { useSiteSettings } from "@/context/SiteSettingsContext";
import { useAuth } from "@/hooks/useAuth";
import { useNotification } from "@/components/Notification/NotificationProvider";
import styles from "./style.module.scss";

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(new Date(value))
    : "Date à confirmer";

const getState = (event) => {
  if (event.cancelledAt) return "Annulé";
  if (!event.hiddenAt) return "Affiché";
  return event.hiddenByAdmin
    ? "Masqué par GetEvent"
    : "Masqué par l'organisateur";
};

/** « Retrait dès la fin, accordé par Awa Test le 31 déc. 2026 ». */
const getPayoutNote = ({ createdAt, createdBy }) => {
  const author = [createdBy?.prenom, createdBy?.nom].filter(Boolean).join(" ");
  const date = new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeZone: "Africa/Porto-Novo",
  }).format(new Date(createdAt));
  return `Retrait dès la fin, accordé${author ? ` par ${author}` : ""} le ${date}`;
};

/** Tous les événements du site : un administrateur les masque ou réaffiche. */
export default function AdminEvents() {
  const { user } = useAuth();
  const { notify } = useNotification();
  const [text, setText] = useState("");
  const [query, setQuery] = useState({ search: "", page: 1 });
  const visibility = useEventVisibility();
  const queryClient = useQueryClient();
  // Sans délai pour tout le site, une exception n'a pas d'effet.
  const { payoutDelay } = useSiteSettings();
  const payoutMutation = useMutation({
    mutationFn: ({ eventId, allowed }) => setPayoutException(eventId, allowed),
    onSuccess: (result) =>
      notify(result.message, result.error ? "error" : "success"),
    onError: () =>
      notify("Le délai de retrait n'a pas pu être changé.", "error"),
    // Les boutons restent bloqués jusqu'à la relecture de la liste.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: [...eventKeys.all, "admin"] }),
  });
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: [...eventKeys.all, "admin", query],
    queryFn: () => getAdminEvents(query),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });

  const toggle = async (event) => {
    try {
      const result = await visibility.mutateAsync({
        eventId: event.id,
        hidden: !event.hiddenAt,
        byAdmin: event.organisateurId !== user?.id,
      });
      notify(result.message, result.error ? "error" : "success");
    } catch {
      notify("L'affichage n'a pas pu être changé.", "error");
    }
  };

  return (
    <section className={styles.card}>
      <header>
        <h3 className={styles.title}>Tous les événements</h3>
        <p className={styles.note}>
          Un événement masqué disparaît du site et ne se réserve plus. Les
          participants gardent leur billet. L&apos;organisateur est prévenu et
          ne peut pas le réafficher lui-même.
        </p>
        <p className={styles.note}>
          {payoutDelay
            ? "Les ventes sont retirables 24 h après la fin d'un événement. Vous pouvez supprimer ce délai pour un événement précis : elles sont alors retirables dès sa fin, jamais avant."
            : "Le délai de 24 h est désactivé pour tout le site (onglet Réglages) : les ventes sont retirables dès la fin de chaque événement."}
        </p>
      </header>

      <form
        className={styles.search}
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery({ search: text.trim(), page: 1 });
        }}
      >
        <input
          type="search"
          className={styles.input}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Titre, nom ou e-mail de l'organisateur"
          aria-label="Rechercher un événement ou un organisateur"
        />
        <button type="submit" className={styles.secondary}>
          Rechercher
        </button>
      </form>

      {isLoading && <p className={styles.note}>Chargement…</p>}

      {!isLoading && !data?.success && (
        <div role="alert">
          <p className={styles.note}>
            {data?.message || "Les événements n'ont pas pu être lus."}
          </p>
          <button
            type="button"
            className={styles.secondary}
            onClick={() => refetch()}
          >
            Réessayer
          </button>
        </div>
      )}

      {data?.success && (
        <>
          {data.events.length === 0 && (
            <p className={styles.note}>Aucun événement trouvé.</p>
          )}
          <ul className={styles.list}>
            {data.events.map((event) => (
              <li key={event.id} className={styles.row}>
                <div className={styles.text}>
                  <Link href={`/events/${event.id}`} className={styles.link}>
                    {event.title}
                  </Link>
                  <p className={styles.note}>
                    {formatDate(event.startDate)} ·{" "}
                    {[event.organisateur?.prenom, event.organisateur?.nom]
                      .filter(Boolean)
                      .join(" ")}{" "}
                    · {event.organisateur?.email}
                  </p>
                  <p className={styles.state}>{getState(event)}</p>
                  {payoutDelay && event.payoutException && (
                    <p className={styles.state}>
                      {getPayoutNote(event.payoutException)}
                    </p>
                  )}
                </div>
                <div className={styles.actions}>
                  {payoutDelay && !event.cancelledAt && (
                    <button
                      type="button"
                      className={styles.secondary}
                      disabled={payoutMutation.isPending}
                      aria-label={`${event.payoutException ? "Remettre" : "Supprimer"} les 24 h pour ${event.title}`}
                      onClick={() =>
                        payoutMutation.mutate({
                          eventId: event.id,
                          allowed: !event.payoutException,
                        })
                      }
                    >
                      {event.payoutException
                        ? "Remettre les 24 h"
                        : "Supprimer les 24 h"}
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.secondary}
                    disabled={visibility.pendingIds.includes(event.id)}
                    aria-label={`${event.hiddenAt ? "Réafficher" : "Masquer"} ${event.title}`}
                    onClick={() => toggle(event)}
                  >
                    {event.hiddenAt ? "Réafficher" : "Masquer"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {data.totalPages > 1 && (
            <nav className={styles.pages} aria-label="Pages des événements">
              <button
                type="button"
                className={styles.secondary}
                disabled={isFetching || data.page <= 1}
                onClick={() => setQuery({ ...query, page: data.page - 1 })}
              >
                Précédent
              </button>
              <span className={styles.note}>
                Page {data.page} sur {data.totalPages}
              </span>
              <button
                type="button"
                className={styles.secondary}
                disabled={isFetching || data.page >= data.totalPages}
                onClick={() => setQuery({ ...query, page: data.page + 1 })}
              >
                Suivant
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
