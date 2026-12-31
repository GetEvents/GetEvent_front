"use client";

import { useSiteSettings } from "@/context/SiteSettingsContext";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarX2,
  Check,
  CirclePlus,
  Eye,
  EyeOff,
  LogOut,
  Minus,
  Pencil,
  Plus,
  ShieldCheck,
  Ticket,
  Trash2,
} from "lucide-react";
import {
  useCancelEvent,
  useDeleteEvent,
  useEventVisibility,
  useJoinEvent,
  useLeaveEvent,
} from "@/hooks/useEvents";
import { getVisibilityControl } from "@/lib/event-visibility";
import { WITHDRAWAL_WORKING_DAYS } from "@/lib/fees";
import DelectModal from "@/components/DelectModal";
import TicketPurchaseModal from "@/components/ui/TicketPurchaseModal";
import { useNotification } from "@/components/Notification/NotificationProvider";
import { usePaymentCheckout } from "@/hooks/usePaymentCheckout";
import InlineCheckout from "@/components/ui/PaymentCheckoutModal/InlineCheckout";
import { createGuestOrder } from "@/actions/guest";
import { getBuyerError, guestOrderPath } from "@/lib/guest-order";
import GuestBookingModal from "./GuestBookingModal";
import type { TicketOrder, TicketTypeOption } from "@/actions/types/event";
import styles from "./style.module.scss";

const MAX_TICKETS_PER_USER = 10;

interface EventActionsProps {
  eventId: number;
  eventTitle: string;
  isOwner: boolean;
  isRegistered: boolean;
  ticketId?: number;
  paymentRequired: boolean;
  isExpired: boolean;
  isFull: boolean;
  remainingPlaces?: number;
  event?: any;
  userTicketsCount?: number;
  isAuthenticated?: boolean;
  isAdmin?: boolean;
}

const formatPrice = (amount: number, currency = "FCFA") => {
  if (!amount || amount <= 0) return "Gratuit";
  const label = currency === "XOF" ? "FCFA" : currency;
  return `${Math.round(amount).toLocaleString("fr-FR")} ${label}`;
};

export default function EventActions({
  eventId,
  eventTitle,
  isOwner,
  isRegistered,
  ticketId,
  paymentRequired,
  isExpired,
  isFull,
  remainingPlaces = MAX_TICKETS_PER_USER,
  event,
  userTicketsCount = 0,
  isAuthenticated = true,
  isAdmin = false,
}: EventActionsProps) {
  const { cardPayments, operators, purchases } = useSiteSettings();
  const router = useRouter();
  const { notify } = useNotification() as {
    // eslint-disable-next-line no-unused-vars
    notify: (message: string, type?: "success" | "error" | "info") => void;
  };
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);

  // Sélecteur en direct dans la sidebar pour les visiteurs non inscrits
  const ticketTypes: TicketTypeOption[] = Array.isArray(event?.ticketTypes)
    ? event.ticketTypes
    : [];
  const hasTypes = ticketTypes.length > 0;
  const maxPlaces = Math.max(
    0,
    Math.min(MAX_TICKETS_PER_USER - userTicketsCount, remainingPlaces),
  );

  const [singleQty, setSingleQty] = useState(() => (maxPlaces > 0 ? 1 : 0));
  const [typeQuantities, setTypeQuantities] = useState<Record<number, number>>(
    () => {
      if (!hasTypes) return {};
      const firstAvailable = ticketTypes.find((t) => (t.remaining ?? 1) > 0);
      return firstAvailable ? { [firstAvailable.id]: 1 } : {};
    },
  );
  const [attendeeNames, setAttendeeNames] = useState<string[]>([]);
  // Conditions générales acceptées (réservation directe ; vérifié aussi
  // par le serveur).
  const [acceptTerms, setAcceptTerms] = useState(false);

  // Réservation sans compte : coordonnées de l'acheteur.
  const [buyer, setBuyer] = useState({ prenom: "", nom: "", email: "" });
  const [accountExists, setAccountExists] = useState(false);
  const [isGuestBooking, startGuestBooking] = useTransition();
  // Fenêtre ouverte au clic sur « Réserver » ; montée dès la première ouverture.
  const [guestModal, setGuestModal] = useState<"none" | "open" | "closed">(
    "none",
  );
  const [guestStep, setGuestStep] = useState<"info" | "payment">("info");
  const [guestError, setGuestError] = useState("");
  // Sélection dont la commande est déjà créée : coordonnées figées.
  const [orderedSelection, setOrderedSelection] = useState("");

  const joinMutation = useJoinEvent();
  const leaveMutation = useLeaveEvent();
  const deleteMutation = useDeleteEvent();
  const cancelMutation = useCancelEvent();
  const isCancelled = Boolean(event?.cancelledAt);
  const visibilityMutation = useEventVisibility();
  const visibility = getVisibilityControl(event ?? {}, isAdmin);

  // La confirmation attend que la fiche soit à jour, pour dire la même chose.
  const [isRefreshing, startRefresh] = useTransition();
  const visibilityMessage = useRef("");
  const isTogglingVisibility = visibilityMutation.isPending || isRefreshing;
  useEffect(() => {
    if (isTogglingVisibility || !visibilityMessage.current) return;
    notify(visibilityMessage.current, "success");
    visibilityMessage.current = "";
  }, [isTogglingVisibility, notify]);

  const handleToggleVisibility = () =>
    visibilityMutation.mutate(
      { eventId, hidden: !visibility.hidden },
      {
        onSuccess: (result) => {
          if (result.error) {
            notify(result.message, "error");
            return;
          }
          visibilityMessage.current = result.message;
          startRefresh(() => router.refresh());
        },
        onError: () => notify("L'affichage n'a pas pu être changé.", "error"),
      },
    );
  // Des inscrits : on annule (ils sont prévenus et remboursés), on ne
  // supprime pas.
  const canCancel =
    !isExpired &&
    (event?.tickets || []).some(
      (ticket: { status?: string }) => ticket.status !== "CANCELLED",
    );
  const isPending =
    isGuestBooking ||
    cancelMutation.isPending ||
    joinMutation.isPending ||
    leaveMutation.isPending ||
    deleteMutation.isPending;

  const { startPayment, paymentModal } = usePaymentCheckout();

  const openPurchaseModal = () => {
    if (!isAuthenticated) {
      router.push(
        `/auth/login?from=${encodeURIComponent(`/events/${eventId}`)}`,
      );
      return;
    }
    setIsPurchaseModalOpen(true);
  };

  const handleJoin = (quantity: number = 1, order: TicketOrder = {}) =>
    joinMutation.mutate(
      {
        eventId,
        quantity,
        order: {
          items: order.items,
          attendees: order.attendees,
          acceptTerms: order.acceptTerms,
        },
      },
      {
        onSuccess: (result) => {
          setIsPurchaseModalOpen(false);
          if (result.error) {
            const isAlready = result.message
              ?.toLowerCase()
              .includes("déjà inscrit");
            return notify(
              result.message || "Vous êtes déjà inscrit à cet événement !",
              isAlready ? "info" : "error",
            );
          }
          if (result.paymentUrl)
            return startPayment(result, {
              title: event?.title || eventTitle,
              quantity,
              unitPrice:
                typeof order.total === "number" && quantity > 0
                  ? order.total / quantity
                  : event?.paymentPrice,
              currency: event?.currency,
            });
          notify(result.message, "success");
          router.refresh();
        },
        onError: (err: any) => {
          const msg = err?.message || "";
          const isAlready = msg.toLowerCase().includes("déjà inscrit");
          notify(
            isAlready
              ? "Vous êtes déjà inscrit à cet événement !"
              : msg || "Impossible de vous inscrire.",
            isAlready ? "info" : "error",
          );
        },
      },
    );

  // Sans compte : commande au nom saisi, ou null (avec un message).
  const reserveAsGuest = async (quantity: number, order: TicketOrder) => {
    setGuestError("");
    const result = await createGuestOrder(eventId, quantity, order, buyer);
    if (result.success) return result;
    setAccountExists(result.accountExists);
    if (result.accountExists) setGuestStep("info");
    else setGuestError(result.message);
    return null;
  };

  // Crée la réservation payante et renvoie la session FedaPay pour le
  // paiement intégré (sidebar ou modale d'ajout de places), ou null.
  const reserveForPayment = async (quantity: number, order: TicketOrder) => {
    try {
      const result: any = await joinMutation.mutateAsync({
        eventId,
        quantity,

        order: {
          items: order.items,
          attendees: order.attendees,
          acceptTerms: order.acceptTerms,
        },
      });
      if (result?.error) {
        const isAlready = result.message
          ?.toLowerCase()
          .includes("déjà inscrit");
        notify(
          result.message || "Impossible de réserver vos billets.",
          isAlready ? "info" : "error",
        );
        return null;
      }
      if (!result?.paymentUrl) {
        notify(result?.message || "Réservation confirmée.", "success");
        router.refresh();
        return null;
      }
      return result;
    } catch (err: any) {
      notify(err?.message || "Impossible de réserver vos billets.", "error");
      return null;
    }
  };

  const handleLeave = () => {
    if (!ticketId) return;
    leaveMutation.mutate(ticketId, {
      onSuccess: (result) => {
        notify(
          result.message,
          result.error ? "error" : result.refundRequired ? "info" : "success",
        );
        if (!result.error) {
          setIsLeaveModalOpen(false);
          router.refresh();
        }
      },
      onError: () => notify("Impossible de vous désinscrire.", "error"),
    });
  };

  const handleDelete = () =>
    deleteMutation.mutate(eventId, {
      onSuccess: (result) => {
        if (result.error) return notify(result.message, "error");
        notify(result.message, "success");
        setIsDeleteModalOpen(false);
        router.push(result.redirect || "/dashboard");
      },
      onError: () => notify("Impossible de supprimer l'événement.", "error"),
    });

  const handleCancelEvent = () =>
    cancelMutation.mutate(eventId, {
      onSuccess: (result) => {
        notify(result.message, result.error ? "error" : "success");
        if (result.error) return;
        setIsCancelModalOpen(false);
        router.refresh();
      },
      onError: () => notify("Impossible d'annuler l'événement.", "error"),
    });

  // ---- ÉVÉNEMENT ANNULÉ -----------------------------------------------------
  if (isCancelled)
    return (
      <>
        <p className={styles.cancelledNotice} role="status">
          <CalendarX2 size={18} aria-hidden="true" />
          {isOwner
            ? "Vous avez annulé cet événement. Les participants sont prévenus."
            : "L'organisateur a annulé cet événement. Les billets payés sont remboursés."}
        </p>
        {!isOwner && isAuthenticated && (
          <div className={styles.actionButtons}>
            <Link
              href="/tickets"
              className={`${styles.button} ${styles.primary}`}
            >
              <Ticket size={17} aria-hidden="true" /> Suivre mes remboursements
            </Link>
          </div>
        )}
      </>
    );

  // ---- VUE ORGANISATEUR -----------------------------------------------------
  if (isOwner)
    return (
      <>
        <div className={styles.actionButtons}>
          <Link
            href={isExpired ? "#" : `/events/${eventId}/edit`}
            className={`${styles.button} ${styles.primary} ${isExpired ? styles.disabled : ""}`}
            aria-disabled={isExpired}
            onClick={(e) => {
              if (isExpired) e.preventDefault();
            }}
          >
            <Pencil size={17} /> Modifier l&apos;événement
          </Link>
          <button
            type="button"
            className={`${styles.button} ${styles.secondary}`}
            onClick={handleToggleVisibility}
            disabled={isTogglingVisibility || visibility.locked}
          >
            {visibility.hidden ? (
              <Eye size={17} aria-hidden="true" />
            ) : (
              <EyeOff size={17} aria-hidden="true" />
            )}{" "}
            {isTogglingVisibility
              ? "Mise à jour…"
              : `${visibility.label} l'événement`}
          </button>
          <button
            type="button"
            className={`${styles.button} ${styles.danger}`}
            onClick={() =>
              canCancel
                ? setIsCancelModalOpen(true)
                : setIsDeleteModalOpen(true)
            }
            disabled={isPending}
          >
            {canCancel ? (
              <>
                <CalendarX2 size={17} /> Annuler l&apos;événement
              </>
            ) : (
              <>
                <Trash2 size={17} /> Supprimer l&apos;événement
              </>
            )}
          </button>
        </div>

        <DelectModal
          isOpen={isCancelModalOpen}
          onClose={() => setIsCancelModalOpen(false)}
          onConfirm={handleCancelEvent}
          eventTitle={eventTitle}
          isLoading={cancelMutation.isPending}
          title="Annuler l'événement"
          message={
            paymentRequired
              ? `Tous les billets seront annulés et les participants remboursés à 100 %. Votre part des ventes est reprise sur votre solde, GetEvent rend sa commission. Cette action est définitive.`
              : "Tous les billets seront annulés et les participants prévenus. Cette action est définitive."
          }
          confirmLabel="Confirmer l'annulation"
          loadingLabel="Annulation..."
        />

        <div className={styles.mobileStickyBar}>
          <div className={styles.mobileStickyBarPrice}>
            <span className={styles.stickyPriceLabel}>Votre événement</span>
            <span className={styles.stickyPriceValue}>Organisateur</span>
          </div>
          <div className={styles.mobileStickyBarBtnWrap}>
            <Link
              href={isExpired ? "#" : `/events/${eventId}/edit`}
              className={`${styles.button} ${styles.primary} ${styles.stickyBtn} ${isExpired ? styles.disabled : ""}`}
            >
              <Pencil size={16} /> Modifier
            </Link>
          </div>
        </div>

        <DelectModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          onConfirm={handleDelete}
          eventTitle={eventTitle}
          isLoading={isPending}
          message=""
        />
      </>
    );

  // ---- INSCRIT, ÉVÉNEMENT TERMINÉ -------------------------------------------
  // Plus d'achat ni de désinscription (qui demanderait un remboursement).
  if (isRegistered && isExpired)
    return (
      <>
        <div className={styles.actionButtons}>
          <Link
            href="/tickets"
            className={`${styles.button} ${styles.primary}`}
          >
            <Ticket size={17} aria-hidden="true" /> Voir mon billet
          </Link>
        </div>

        <div className={styles.mobileStickyBar}>
          <div className={styles.mobileStickyBarPrice}>
            <span className={styles.stickyPriceLabel}>Événement terminé</span>
            <span className={styles.stickyPriceValue}>
              Inscrit <Check size={14} strokeWidth={3} aria-hidden="true" />
            </span>
          </div>
          <div className={styles.mobileStickyBarBtnWrap}>
            <Link
              href="/tickets"
              className={`${styles.button} ${styles.primary} ${styles.stickyBtn}`}
            >
              <Ticket size={16} aria-hidden="true" /> Mon billet
            </Link>
          </div>
        </div>
      </>
    );

  // ---- VUE INSCRIT ----------------------------------------------------------
  if (isRegistered)
    return (
      <>
        <div className={styles.actionButtons}>
          <button
            type="button"
            className={`${styles.button} ${styles.primary}`}
            onClick={openPurchaseModal}
            disabled={isPending || isExpired || isFull || visibility.hidden}
          >
            <CirclePlus size={17} /> Réserver d&apos;autres places
          </button>
          <button
            type="button"
            className={`${styles.button} ${styles.secondary}`}
            onClick={() => setIsLeaveModalOpen(true)}
            disabled={isPending}
          >
            <LogOut size={17} /> Se désinscrire de l&apos;événement
          </button>
        </div>

        <div className={styles.mobileStickyBar}>
          <div className={styles.mobileStickyBarPrice}>
            <span className={styles.stickyPriceLabel}>
              {userTicketsCount > 1
                ? `${userTicketsCount} places réservées`
                : "Place réservée"}
            </span>
            <span className={styles.stickyPriceValue}>
              Inscrit <Check size={14} strokeWidth={3} aria-hidden="true" />
            </span>
          </div>
          <div className={styles.mobileStickyBarBtnWrap}>
            <button
              type="button"
              className={`${styles.button} ${styles.primary} ${styles.stickyBtn}`}
              onClick={openPurchaseModal}
              disabled={isPending || isExpired || isFull || visibility.hidden}
            >
              <CirclePlus size={16} /> + Places
            </button>
          </div>
        </div>

        <DelectModal
          isOpen={isLeaveModalOpen}
          onClose={() => setIsLeaveModalOpen(false)}
          onConfirm={handleLeave}
          isLoading={leaveMutation.isPending}
          eventTitle={eventTitle}
          title="Confirmer la désinscription"
          message={
            paymentRequired
              ? `Cet événement est payant. Votre désinscription créera une demande de remboursement. Dans les ${WITHDRAWAL_WORKING_DAYS} jours ouvrables suivant l'achat, vous êtes remboursé à 100 %. Ensuite, la commission GetEvent n'est pas remboursée.`
              : "Voulez-vous vraiment vous désinscrire de cet événement ?"
          }
          confirmLabel="Se désinscrire"
          loadingLabel="Désinscription..."
        />

        <TicketPurchaseModal
          isOpen={isPurchaseModalOpen}
          onClose={() => setIsPurchaseModalOpen(false)}
          onConfirm={(qty: number, order: TicketOrder) =>
            handleJoin(qty, order)
          }
          onPrepare={reserveForPayment}
          event={
            event || {
              id: eventId,
              title: eventTitle,
              paymentRequired,
            }
          }
          isLoading={joinMutation.isPending}
          alreadyRegisteredCount={userTicketsCount || 1}
        />
        {paymentModal}
      </>
    );

  // ---- VUE VISITEUR NON INSCRIT : SÉLECTEUR DE BILLETS EN DIRECT ------------
  const currency = event?.currency || "XOF";
  const baseUnitPrice = paymentRequired ? Number(event?.paymentPrice || 0) : 0;

  const typeLines = hasTypes
    ? ticketTypes
        .map((type) => ({ type, quantity: typeQuantities[type.id] || 0 }))
        .filter((line) => line.quantity > 0)
    : [];

  const selectedQuantity = hasTypes
    ? typeLines.reduce((sum, line) => sum + line.quantity, 0)
    : Math.min(singleQty, maxPlaces);

  const totalPrice = hasTypes
    ? typeLines.reduce(
        (sum, line) => sum + Number(line.type.price || 0) * line.quantity,
        0,
      )
    : baseUnitPrice * selectedQuantity;

  // Aucun billet choisi : la commande n'est gratuite que si tous les types
  // le sont (sinon on afficherait « Gratuit » pour un événement payant).
  const orderIsFree = hasTypes
    ? selectedQuantity > 0
      ? totalPrice <= 0
      : ticketTypes.every((t) => Number(t.price || 0) <= 0)
    : !paymentRequired;
  const totalLabel = orderIsFree
    ? "Gratuit"
    : `${Math.round(totalPrice).toLocaleString("fr-FR")} ${
        currency === "XOF" ? "FCFA" : currency
      }`;
  const needsNames = Boolean(event?.nominative) && selectedQuantity > 0;
  const names = Array.from(
    { length: needsNames ? selectedQuantity : 0 },
    (_, i) => attendeeNames[i] || "",
  );
  const namesComplete = names.every((n) => n.trim().length >= 2);

  const changeTypeQty = (type: TicketTypeOption, delta: number) => {
    const current = typeQuantities[type.id] || 0;
    const next = current + delta;
    if (next < 0) return;
    if (delta > 0) {
      const cap = Math.min(type.maxPerOrder || 10, type.remaining ?? Infinity);
      if (selectedQuantity >= maxPlaces) {
        notify(
          `Maximum ${maxPlaces} billet${maxPlaces > 1 ? "s" : ""} par commande.`,
          "info",
        );
        return;
      }
      if (next > cap) {
        notify(
          `Maximum ${cap} billet${cap > 1 ? "s" : ""} ${type.name} disponibles.`,
          "info",
        );
        return;
      }
    }
    setTypeQuantities((prev) => ({ ...prev, [type.id]: next }));
  };

  const changeSingleQty = (delta: number) => {
    const next = singleQty + delta;
    if (next < 0) return;
    if (next > maxPlaces) {
      notify(
        `Maximum ${maxPlaces} place${maxPlaces > 1 ? "s" : ""} par commande.`,
        "info",
      );
      return;
    }
    setSingleQty(next);
  };

  // Nouvelle réservation si la commande change après un essai de paiement.
  const selectionKey = `${selectedQuantity}-${JSON.stringify(typeQuantities)}`;

  const getNamesError = () =>
    needsNames && !namesComplete
      ? "Renseignez le nom et prénom de chaque participant (billets nominatifs)."
      : null;

  const buildOrder = (): TicketOrder => ({
    items: hasTypes
      ? typeLines.map((l) => ({
          ticketTypeId: l.type.id,
          quantity: l.quantity,
        }))
      : undefined,
    attendees: needsNames ? names.map((n) => ({ name: n.trim() })) : undefined,
    total: totalPrice,
    acceptTerms: true,
  });

  // Commande de la sidebar, ou null (avec un message) si elle est incomplète.
  const buildDirectOrder = (): TicketOrder | null => {
    if (selectedQuantity <= 0) {
      notify("Sélectionnez au moins un billet pour continuer.", "info");
      return null;
    }
    const namesError = getNamesError();
    if (namesError) {
      notify(namesError, "info");
      return null;
    }
    if (!acceptTerms) {
      notify(
        "Cochez la case d'acceptation des conditions générales pour continuer.",
        "info",
      );
      const checkbox = document.getElementById("direct-accept-terms");
      checkbox?.scrollIntoView({ behavior: "smooth", block: "center" });
      checkbox?.focus({ preventScroll: true });
      return null;
    }
    return buildOrder();
  };

  // Réservation gratuite : bouton « Réserver gratuitement ».
  const handleDirectBook = () => {
    const order = buildDirectOrder();
    if (order) handleJoin(selectedQuantity, order);
  };

  // Commande payante : crée la réservation au clic sur « Payer » et renvoie
  // la session FedaPay pour le paiement affiché dans la page.
  const prepareDirectPayment = async () => {
    const order = buildDirectOrder();
    return order ? reserveForPayment(selectedQuantity, order) : null;
  };

  // ---- Sans compte : les coordonnées sont demandées dans une fenêtre ----
  const getGuestFormError = () =>
    getBuyerError(buyer) ||
    getNamesError() ||
    (acceptTerms ? "" : "Acceptez les conditions générales pour continuer.");

  const openGuestModal = () => {
    // Le nombre de billets a pu changer : des noms peuvent manquer.
    if (getGuestFormError()) setGuestStep("info");
    setGuestError("");
    setGuestModal("open");
  };

  const submitGuestForm = () => {
    const error = getGuestFormError();
    setGuestError(error);
    if (error) return;
    if (!orderIsFree) {
      setGuestStep("payment");
      return;
    }
    startGuestBooking(async () => {
      const result = await reserveAsGuest(selectedQuantity, buildOrder());
      if (result) router.push(guestOrderPath(result.guest));
    });
  };

  const prepareGuestPayment = async () => {
    const result = await reserveAsGuest(selectedQuantity, buildOrder());
    if (result) setOrderedSelection(selectionKey);
    return result;
  };

  const scrollToCheckout = () => {
    document
      .getElementById("direct-checkout")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const isDisabled = isPending || isExpired || isFull || selectedQuantity <= 0;

  const namesFields = needsNames && !isExpired && !isFull && (
    <div className={styles.nominativeBox}>
      <p className={styles.nominativeLabel}>
        Noms des participants (billets nominatifs)
        <span className={styles.required} aria-hidden="true">
          {" "}
          *
        </span>
      </p>
      {names.map((name, idx) => (
        <input
          key={idx}
          type="text"
          className={styles.nominativeInput}
          value={name}
          onChange={(e) => {
            const next = [...names];
            next[idx] = e.target.value;
            setAttendeeNames(next);
          }}
          placeholder={`Nom et prénom du participant ${idx + 1}`}
          aria-label={`Nom et prénom du participant ${idx + 1}`}
          maxLength={120}
          disabled={isPending}
          required
        />
      ))}
    </div>
  );

  const termsField = (
    <div className={styles.termsField}>
      <input
        id="direct-accept-terms"
        type="checkbox"
        checked={acceptTerms}
        onChange={(e) => setAcceptTerms(e.target.checked)}
        disabled={isPending}
        required
      />
      <label htmlFor="direct-accept-terms">
        J&apos;accepte les{" "}
        <Link href="/legal/terms-of-use" target="_blank">
          conditions générales
        </Link>
        , notamment les règles d&apos;annulation et de remboursement.
        <span className={styles.required} aria-hidden="true">
          {" "}
          *
        </span>
      </label>
    </div>
  );

  return (
    <>
      {!isExpired && !isFull && (
        <ul
          className={styles.bookingTypesList}
          aria-label="Billets disponibles"
        >
          {hasTypes ? (
            ticketTypes.map((type) => {
              const q = typeQuantities[type.id] || 0;
              const soldOut = (type.remaining ?? 1) <= 0;
              const lowStock =
                !soldOut &&
                typeof type.remaining === "number" &&
                type.remaining < 20;
              const isVip = /vip/i.test(type.name);

              return (
                <li
                  key={type.id}
                  className={`${styles.bookingTypeRow} ${
                    q > 0 ? styles.bookingTypeRowActive : ""
                  } ${soldOut ? styles.bookingTypeRowSoldOut : ""}`}
                >
                  <div className={styles.bookingTypeInfo}>
                    <p className={styles.bookingTypeName}>
                      <span>{type.name}</span>
                      {isVip && <span className={styles.vipBadge}>VIP</span>}
                    </p>
                    {type.description && (
                      <p className={styles.bookingTypeDesc}>
                        {type.description}
                      </p>
                    )}
                    <p className={styles.bookingTypePrice}>
                      {formatPrice(Number(type.price || 0), currency)}
                    </p>
                    {soldOut ? (
                      <p className={styles.stockAlert}>Épuisé</p>
                    ) : lowStock ? (
                      <p className={styles.stockAlert}>
                        Plus que {type.remaining} disponible
                        {type.remaining > 1 ? "s" : ""}
                      </p>
                    ) : null}
                  </div>

                  <div className={styles.stepper}>
                    <button
                      type="button"
                      className={styles.stepperBtn}
                      onClick={() => changeTypeQty(type, -1)}
                      disabled={q <= 0 || isPending}
                      aria-label={`Retirer un billet ${type.name}`}
                    >
                      <Minus size={15} />
                    </button>
                    <span className={styles.stepperVal} aria-live="polite">
                      {q}
                    </span>
                    <button
                      type="button"
                      className={`${styles.stepperBtn} ${styles.stepperBtnPlus}`}
                      onClick={() => changeTypeQty(type, 1)}
                      disabled={soldOut || isPending}
                      aria-label={`Ajouter un billet ${type.name}`}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </li>
              );
            })
          ) : (
            <li
              className={`${styles.bookingTypeRow} ${
                selectedQuantity > 0 ? styles.bookingTypeRowActive : ""
              }`}
            >
              <div className={styles.bookingTypeInfo}>
                <p className={styles.bookingTypeName}>
                  <span>
                    {paymentRequired ? "Billet standard" : "Entrée libre"}
                  </span>
                </p>
                <p className={styles.bookingTypeDesc}>
                  {paymentRequired
                    ? "Accès complet, avec un billet QR code par personne"
                    : "Inscription gratuite, billet QR code à présenter à l'entrée"}
                </p>
                <p className={styles.bookingTypePrice}>
                  {formatPrice(baseUnitPrice, currency)}
                </p>
                {remainingPlaces > 0 && remainingPlaces < 20 && (
                  <p className={styles.stockAlert}>
                    Plus que {remainingPlaces} place
                    {remainingPlaces > 1 ? "s" : ""}
                  </p>
                )}
              </div>

              <div className={styles.stepper}>
                <button
                  type="button"
                  className={styles.stepperBtn}
                  onClick={() => changeSingleQty(-1)}
                  disabled={selectedQuantity <= 0 || isPending}
                  aria-label="Retirer un billet"
                >
                  <Minus size={15} />
                </button>
                <span className={styles.stepperVal} aria-live="polite">
                  {selectedQuantity}
                </span>
                <button
                  type="button"
                  className={`${styles.stepperBtn} ${styles.stepperBtnPlus}`}
                  onClick={() => changeSingleQty(1)}
                  disabled={selectedQuantity >= maxPlaces || isPending}
                  aria-label="Ajouter un billet"
                >
                  <Plus size={15} />
                </button>
              </div>
            </li>
          )}
        </ul>
      )}

      {isAuthenticated && namesFields}

      {!isExpired && !isFull && (
        <div className={styles.bookingTotals}>
          <div className={styles.bookingRow}>
            <span>Billets ({selectedQuantity})</span>
            <span>{totalLabel}</span>
          </div>
          <div className={styles.bookingTotalRow}>
            <span>Total</span>
            <strong>{totalLabel}</strong>
          </div>
        </div>
      )}

      {isAuthenticated && !isExpired && !isFull && termsField}

      {!orderIsFree &&
      !isExpired &&
      !isFull &&
      (isAuthenticated || !purchases) ? (
        <InlineCheckout
          key={selectionKey}
          id="direct-checkout"
          prepare={prepareDirectPayment}
          totalLabel={totalLabel}
          disabled={isDisabled}
        />
      ) : (
        <button
          type="button"
          className={`${styles.button} ${styles.primary} ${styles.bookCta}`}
          onClick={isAuthenticated ? handleDirectBook : openGuestModal}
          disabled={isDisabled}
        >
          <Ticket size={18} aria-hidden="true" />
          <span>
            {isPending
              ? "Préparation..."
              : isExpired
                ? "Événement terminé"
                : isFull
                  ? "Événement complet"
                  : orderIsFree
                    ? "Réserver gratuitement"
                    : "Réserver"}
          </span>
        </button>
      )}

      {!orderIsFree && !isExpired && !isFull && purchases && (
        <div className={styles.paymentTrust}>
          <div className={styles.paymentBadges}>
            {operators.mtn && <span className={styles.badgeMtn}>MTN</span>}
            {operators.moov && <span className={styles.badgeMoov}>Moov</span>}
            {operators.celtiis && (
              <span className={styles.badgeCeltiis}>Celtiis</span>
            )}
            {cardPayments && <span className={styles.badgeVisa}>VISA</span>}
          </div>
          <p className={styles.trustLine}>
            <ShieldCheck size={14} aria-hidden="true" />
            <span>
              Paiement sécurisé par FedaPay, billet QR code dès la confirmation.
            </span>
          </p>
        </div>
      )}

      {/* Barre fixe mobile */}
      <div className={styles.mobileStickyBar}>
        <div className={styles.mobileStickyBarPrice}>
          <span className={styles.stickyPriceLabel}>
            {selectedQuantity > 0
              ? `${selectedQuantity} billet${selectedQuantity > 1 ? "s" : ""}`
              : "Tarif"}
          </span>
          <span className={styles.stickyPriceValue}>{totalLabel}</span>
        </div>
        <div className={styles.mobileStickyBarBtnWrap}>
          <button
            type="button"
            className={`${styles.button} ${styles.primary} ${styles.stickyBtn}`}
            onClick={
              !isAuthenticated
                ? openGuestModal
                : orderIsFree
                  ? handleDirectBook
                  : scrollToCheckout
            }
            disabled={isDisabled || (!orderIsFree && !purchases)}
          >
            <Ticket size={16} />
            {isExpired
              ? "Terminé"
              : isFull
                ? "Complet"
                : !orderIsFree && !purchases
                  ? "Suspendu"
                  : orderIsFree || !isAuthenticated
                    ? "Réserver"
                    : "Payer"}
          </button>
        </div>
      </div>

      {!isAuthenticated && guestModal !== "none" && (
        <GuestBookingModal
          isOpen={guestModal === "open"}
          onClose={() => setGuestModal("closed")}
          eventId={eventId}
          summary={`${selectedQuantity} billet${selectedQuantity > 1 ? "s" : ""} · ${totalLabel}`}
          buyer={buyer}
          onBuyerChange={(next) => {
            setBuyer(next);
            setGuestError("");
            if (next.email !== buyer.email) setAccountExists(false);
          }}
          accountExists={accountExists}
          error={guestError}
          isPending={isPending}
          submitLabel={
            orderIsFree ? "Réserver gratuitement" : "Continuer vers le paiement"
          }
          onSubmit={submitGuestForm}
          payment={
            !orderIsFree && guestStep === "payment" ? (
              <InlineCheckout
                key={selectionKey}
                id="guest-checkout"
                prepare={prepareGuestPayment}
                totalLabel={totalLabel}
                disabled={isPending}
              />
            ) : undefined
          }
          onEdit={
            orderedSelection === selectionKey
              ? undefined
              : () => setGuestStep("info")
          }
        >
          {namesFields}
          {termsField}
        </GuestBookingModal>
      )}

      {paymentModal}
    </>
  );
}
