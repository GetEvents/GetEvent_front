"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createScanLink,
  listScanLinks,
  revokeScanLink,
  type ScanLink,
} from "@/actions/scanLinks";
import styles from "./ScanLinksManager.module.scss";

const scanLinkKeys = {
  byEvent: (eventId: number) => ["scan-links", eventId] as const,
};

const scanUrl = (token: string) =>
  `${typeof window !== "undefined" ? window.location.origin : ""}/scan/${token}`;

const formatDateTime = (value: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

interface ScanLinksManagerProps {
  eventId: number;
  eventTitle?: string;
}

/**
 * Liens de scan d'un événement : un par agent d'accueil, qui valide les
 * billets depuis son téléphone sans compte GetEvent.
 */
export default function ScanLinksManager({
  eventId,
  eventTitle,
}: ScanLinksManagerProps) {
  const queryClient = useQueryClient();
  const [label, setLabel] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const linksQuery = useQuery({
    queryKey: scanLinkKeys.byEvent(eventId),
    queryFn: async () => {
      const result = await listScanLinks(eventId);
      if (result.error) throw new Error(result.message);
      return result.links;
    },
  });

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: scanLinkKeys.byEvent(eventId) });

  const createMutation = useMutation({
    mutationFn: (name: string) => createScanLink(eventId, name),
    onSuccess: (result) => {
      if (result.error) {
        setFeedback({ type: "error", message: result.message });
        return;
      }
      setLabel("");
      setFeedback({
        type: "success",
        message: `Lien créé pour ${result.link.label}. Envoyez-le à l'agent.`,
      });
      void refresh();
    },
    onError: () =>
      setFeedback({ type: "error", message: "Impossible de créer le lien." }),
  });

  const revokeMutation = useMutation({
    mutationFn: (linkId: string) => revokeScanLink(eventId, linkId),
    onSuccess: (result) => {
      setFeedback({
        type: result.error ? "error" : "success",
        message: result.message,
      });
      void refresh();
    },
  });

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = label.trim();
    if (!name) return;
    setFeedback(null);
    createMutation.mutate(name);
  };

  const handleCopy = async (link: ScanLink) => {
    try {
      await navigator.clipboard.writeText(scanUrl(link.token));
      setCopiedId(link.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setFeedback({
        type: "error",
        message: "Copie impossible : sélectionnez le lien à la main.",
      });
    }
  };

  const whatsappHref = (link: ScanLink) =>
    `https://wa.me/?text=${encodeURIComponent(
      `Bonjour ${link.label}, voici ton lien pour scanner les billets${
        eventTitle ? ` de « ${eventTitle} »` : ""
      } : ${scanUrl(link.token)}\nNe le partage avec personne.`,
    )}`;

  const handleRevoke = (link: ScanLink) => {
    if (
      !window.confirm(
        `Révoquer le lien de ${link.label} ? Il ne pourra plus valider de billet.`,
      )
    ) {
      return;
    }
    revokeMutation.mutate(link.id);
  };

  const links = linksQuery.data ?? [];
  const active = links.filter((link) => !link.revokedAt);
  const revoked = links.filter((link) => link.revokedAt);

  return (
    <section className={styles.manager} aria-labelledby="scan-links-title">
      <header>
        <h3 id="scan-links-title">Liens de scan pour vos agents</h3>
        <p className={styles.muted}>
          Un lien par agent d’accueil : il scanne les billets de cet événement
          depuis son téléphone, sans compte. Révoquez-le à tout moment ; il
          expire seul 24 h après la fin de l’événement.
        </p>
      </header>

      <form className={styles.form} onSubmit={handleCreate}>
        <input
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          placeholder="Nom de l'agent ou de la porte (ex. Porte A)"
          maxLength={60}
          aria-label="Nom de l'agent"
        />
        <button
          type="submit"
          disabled={!label.trim() || createMutation.isPending}
        >
          {createMutation.isPending ? "Création…" : "Créer un lien"}
        </button>
      </form>

      {feedback && (
        <p
          className={feedback.type === "error" ? styles.error : styles.success}
          role={feedback.type === "error" ? "alert" : "status"}
        >
          {feedback.message}
        </p>
      )}

      {linksQuery.isLoading && <p className={styles.muted}>Chargement…</p>}
      {linksQuery.isError && (
        <p className={styles.error} role="alert">
          {(linksQuery.error as Error).message}
        </p>
      )}

      {!linksQuery.isLoading && active.length === 0 && (
        <p className={styles.muted}>Aucun lien actif pour cet événement.</p>
      )}

      {active.length > 0 && (
        <ul className={styles.list}>
          {active.map((link) => (
            <li key={link.id} className={styles.item}>
              <div className={styles.itemInfo}>
                <strong>{link.label}</strong>
                <span className={styles.muted}>
                  {link.scanCount} billet{link.scanCount > 1 ? "s" : ""} validé
                  {link.scanCount > 1 ? "s" : ""}
                  {link.lastUsedAt
                    ? ` · dernier scan ${formatDateTime(link.lastUsedAt)}`
                    : ""}
                </span>
              </div>
              <div className={styles.actions}>
                <button type="button" onClick={() => handleCopy(link)}>
                  {copiedId === link.id ? "Copié ✓" : "Copier le lien"}
                </button>
                <a
                  href={whatsappHref(link)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp
                </a>
                <button
                  type="button"
                  className={styles.danger}
                  onClick={() => handleRevoke(link)}
                  disabled={revokeMutation.isPending}
                >
                  Révoquer
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {revoked.length > 0 && (
        <details className={styles.revoked}>
          <summary>Liens révoqués ({revoked.length})</summary>
          <ul className={styles.list}>
            {revoked.map((link) => (
              <li key={link.id} className={styles.item}>
                <div className={styles.itemInfo}>
                  <strong>{link.label}</strong>
                  <span className={styles.muted}>
                    {link.scanCount} validé{link.scanCount > 1 ? "s" : ""} ·
                    révoqué {formatDateTime(link.revokedAt)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
