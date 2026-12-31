"use client";

import { useState, type FormEvent } from "react";
import { Pencil, Plus, Ticket, Trash2, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteTicketType,
  getManagedTicketTypes,
  saveTicketType,
  type TicketTypeInput,
} from "@/actions/billetterie";
import type { ManagedTicketType } from "@/actions/types/event";
import { useNotification } from "@/components/Notification/NotificationProvider";
import styles from "./style.module.scss";

type Draft = {
  name: string;
  description: string;
  price: string;
  quantity: string;
  maxPerOrder: string;
};

const EMPTY: Draft = {
  name: "",
  description: "",
  price: "0",
  quantity: "",
  maxPerOrder: "10",
};

const toDraft = (type: ManagedTicketType): Draft => ({
  name: type.name,
  description: type.description || "",
  price: String(type.basePrice ?? type.price ?? 0),
  quantity: String(type.quantity),
  maxPerOrder: String(type.maxPerOrder ?? 10),
});

const formatPrice = (price: number) =>
  Number(price) > 0
    ? `${Number(price).toLocaleString("fr-FR")} FCFA`
    : "Gratuit";

/**
 * Types de billets d'un événement (Standard, VIP…) : ajout, modification,
 * mise en vente ou retrait. Le total des stocks ne peut pas dépasser la
 * capacité de l'événement (contrôlé par le serveur).
 */
export default function TicketTypesManager({
  eventId,
  capacity,
  canSellPaid,
  feePaidByBuyer = false,
}: {
  eventId: number;
  capacity: number;
  /** Organisateur autorisé à vendre des billets payants (pays pris en charge). */
  canSellPaid: boolean;
  /** Commission payée par les participants : ajoutée au prix saisi. */
  feePaidByBuyer?: boolean;
}) {
  const queryClient = useQueryClient();
  const { notify } = useNotification() as {
    // eslint-disable-next-line no-unused-vars
    notify: (message: string, type?: "success" | "error" | "info") => void;
  };
  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const key = ["ticket-types", "manage", eventId];

  const query = useQuery({
    queryKey: key,
    queryFn: () => getManagedTicketTypes(eventId),
  });
  const types = query.data?.ok ? query.data.data || [] : [];
  const activeStock = types
    .filter((t) => t.isActive)
    .reduce((sum, t) => sum + t.quantity, 0);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: key });
    queryClient.invalidateQueries({ queryKey: ["ticket-types", eventId] });
  };

  const save = useMutation({
    mutationFn: ({ input, id }: { input: TicketTypeInput; id?: number }) =>
      saveTicketType(eventId, input, id),
    onSuccess: (result) => {
      notify(result.message || "", result.ok ? "success" : "error");
      if (result.ok) {
        setEditingId(null);
        setDraft(EMPTY);
        refresh();
      }
    },
    onError: () => notify("Enregistrement impossible.", "error"),
  });

  const remove = useMutation({
    mutationFn: (id: number) => deleteTicketType(eventId, id),
    onSuccess: (result) => {
      notify(result.message || "", result.ok ? "success" : "error");
      if (result.ok) refresh();
    },
    onError: () => notify("Suppression impossible.", "error"),
  });

  const toggleActive = (type: ManagedTicketType) =>
    save.mutate({
      id: type.id,
      input: { ...toDraftInput(toDraft(type)), isActive: !type.isActive },
    });

  function toDraftInput(value: Draft): TicketTypeInput {
    return {
      name: value.name.trim(),
      description: value.description.trim() || null,
      price: canSellPaid
        ? Math.max(0, Math.round(Number(value.price) || 0))
        : 0,
      quantity: Math.max(1, parseInt(value.quantity, 10) || 0),
      maxPerOrder: Math.min(
        10,
        Math.max(1, parseInt(value.maxPerOrder, 10) || 10),
      ),
    };
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const input = toDraftInput(draft);
    if (input.name.length < 2)
      return notify("Donnez un nom au billet (ex. Standard, VIP).", "info");
    if (!parseInt(draft.quantity, 10))
      return notify("Indiquez le nombre de billets disponibles.", "info");
    save.mutate({
      input,
      id: editingId === "new" || editingId === null ? undefined : editingId,
    });
  };

  const startEdit = (type?: ManagedTicketType) => {
    setEditingId(type ? type.id : "new");
    setDraft(type ? toDraft(type) : EMPTY);
  };

  const field = (name: keyof Draft) => ({
    value: draft[name],
    onChange: (e: { target: { value: string } }) =>
      setDraft({ ...draft, [name]: e.target.value }),
  });

  return (
    <section className={styles.panel} aria-labelledby="ticket-types-title">
      <header className={styles.header}>
        <div>
          <h2 id="ticket-types-title" className={styles.title}>
            <Ticket size={18} aria-hidden="true" />
            Types de billets
          </h2>
          <p className={styles.hint}>
            Proposez plusieurs tarifs (Standard, VIP…). Sans type, le prix
            unique de l&apos;événement s&apos;applique. Stock total :{" "}
            {activeStock} / {capacity} places.
          </p>
        </div>
        {editingId === null && (
          <button
            type="button"
            className={styles.addBtn}
            onClick={() => startEdit()}
          >
            <Plus size={16} aria-hidden="true" />
            Ajouter un billet
          </button>
        )}
      </header>

      {query.isPending ? (
        <p className={styles.muted}>Chargement…</p>
      ) : query.data && !query.data.ok ? (
        <p className={styles.error}>{query.data.message}</p>
      ) : types.length === 0 && editingId === null ? (
        <p className={styles.muted}>
          Aucun type de billet : le prix unique de l&apos;événement est utilisé.
        </p>
      ) : (
        <ul className={styles.list}>
          {types.map((type) => (
            <li
              key={type.id}
              className={`${styles.item} ${type.isActive ? "" : styles.inactive}`}
            >
              <div className={styles.itemInfo}>
                <p className={styles.itemName}>
                  {type.name}
                  {!type.isActive && (
                    <span className={styles.badge}>Hors vente</span>
                  )}
                </p>
                <p className={styles.itemMeta}>
                  {formatPrice(type.price)}
                  {type.basePrice
                    ? ` (vous recevez ${formatPrice(type.basePrice)})`
                    : ""}{" "}
                  · {type.sold} vendu
                  {type.sold > 1 ? "s" : ""} / {type.quantity} · max{" "}
                  {type.maxPerOrder} par commande
                </p>
                {type.description && (
                  <p className={styles.itemDescription}>{type.description}</p>
                )}
              </div>
              <div className={styles.itemActions}>
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => startEdit(type)}
                  aria-label={`Modifier ${type.name}`}
                >
                  <Pencil size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={styles.textBtn}
                  onClick={() => toggleActive(type)}
                  disabled={save.isPending}
                >
                  {type.isActive ? "Retirer de la vente" : "Remettre en vente"}
                </button>
                <button
                  type="button"
                  className={`${styles.iconBtn} ${styles.danger}`}
                  onClick={() => remove.mutate(type.id)}
                  disabled={remove.isPending}
                  aria-label={`Supprimer ${type.name}`}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editingId !== null && (
        <form className={styles.form} onSubmit={onSubmit}>
          <div className={styles.formHeader}>
            <p className={styles.formTitle}>
              {editingId === "new" ? "Nouveau billet" : "Modifier le billet"}
            </p>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => {
                setEditingId(null);
                setDraft(EMPTY);
              }}
              aria-label="Annuler"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className={styles.grid}>
            <label className={styles.field}>
              <span>Nom</span>
              <input
                {...field("name")}
                placeholder="Standard, VIP, Étudiant…"
                maxLength={60}
                required
              />
            </label>
            <label className={styles.field}>
              <span>
                {feePaidByBuyer
                  ? "Votre prix, sans la commission (FCFA)"
                  : "Prix (FCFA)"}
              </span>
              <input
                {...field("price")}
                type="number"
                min="0"
                step="1"
                disabled={!canSellPaid}
                title={
                  canSellPaid
                    ? undefined
                    : "Vente payante réservée aux organisateurs basés au Bénin"
                }
              />
            </label>
            <label className={styles.field}>
              <span>Billets disponibles</span>
              <input
                {...field("quantity")}
                type="number"
                min="1"
                step="1"
                required
              />
            </label>
            <label className={styles.field}>
              <span>Maximum par commande</span>
              <input
                {...field("maxPerOrder")}
                type="number"
                min="1"
                max="10"
                step="1"
              />
            </label>
            <label className={`${styles.field} ${styles.fieldFull}`}>
              <span>Description (facultatif)</span>
              <input
                {...field("description")}
                placeholder="Ex. : accès coupe-file et boisson offerte"
                maxLength={300}
              />
            </label>
          </div>
          <button
            type="submit"
            className={styles.saveBtn}
            disabled={save.isPending}
          >
            {save.isPending ? "Enregistrement…" : "Enregistrer le billet"}
          </button>
        </form>
      )}
    </section>
  );
}
