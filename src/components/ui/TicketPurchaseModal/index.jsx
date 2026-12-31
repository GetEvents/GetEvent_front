"use client";

import { useCardPayments } from "@/context/SiteSettingsContext";
import React, {
  useState,
  useEffect,
  useSyncExternalStore,
  useTransition,
} from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import {
  CalendarDays,
  Clock,
  MapPin,
  Video,
  Minus,
  Plus,
  Ticket,
  Users,
  X,
  CreditCard,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import styles from "./style.module.scss";
import { getEventLocationLabel } from "@/lib/event-location";
import { getTicketTypes } from "@/actions/billetterie";
import { createGuestOrder } from "@/actions/guest";
import GuestBuyerFields from "@/components/GuestBuyerFields";
import { getBuyerError, guestOrderPath } from "@/lib/guest-order";
import InlineCheckout from "../PaymentCheckoutModal/InlineCheckout";

const emptySubscribe = () => () => {};

// Même valeur que MAX_TICKETS_PER_USER côté backend (participation.service).
const MAX_TICKETS_PER_USER = 10;

/**
 * Achat depuis une carte ou la fiche d'un événement. `guest` : réservation sans
 * compte ; la fenêtre demande les coordonnées et crée elle-même la commande.
 */
export default function TicketPurchaseModal({
  isOpen,
  onClose,
  onConfirm,
  onPrepare,
  event,
  isLoading: isConfirming = false,
  alreadyRegisteredCount = 0,
  guest = false,
}) {
  const router = useRouter();
  const cardPayments = useCardPayments();
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [quantity, setQuantity] = useState(1);
  // Quantités par type de billet ({ [ticketTypeId]: quantité }).
  const [typeQuantities, setTypeQuantities] = useState({});
  // Noms des participants (billets nominatifs), un par billet.
  const [attendeeNames, setAttendeeNames] = useState([]);
  // Acceptation des conditions générales (vérifiée aussi par le serveur).
  const [acceptTerms, setAcceptTerms] = useState(false);
  // Message affiché au-dessus du paiement intégré (commande incomplète).
  const [prepareError, setPrepareError] = useState("");
  // Sans compte : coordonnées, puis paiement si le billet est payant.
  const [buyer, setBuyer] = useState({ prenom: "", nom: "", email: "" });
  const [accountExists, setAccountExists] = useState(false);
  const [guestStep, setGuestStep] = useState("info"); // info | payment
  const [guestOrdered, setGuestOrdered] = useState(false);
  const [isGuestBooking, startGuestBooking] = useTransition();
  const isLoading = isConfirming || isGuestBooking;

  // Types de billets : fournis par la fiche, sinon chargés à l'ouverture
  // (cartes de la liste des événements).
  const providedTypes = Array.isArray(event?.ticketTypes)
    ? event.ticketTypes
    : null;
  const typesQuery = useQuery({
    queryKey: ["ticket-types", event?.id],
    queryFn: () => getTicketTypes(event.id),
    enabled:
      Boolean(isOpen && event?.id) &&
      !providedTypes &&
      event?.hasTicketTypes !== false,
    staleTime: 30 * 1000,
  });
  const ticketTypes = providedTypes || typesQuery.data || [];
  const hasTypes = ticketTypes.length > 0;
  // `isLoading` et non `isPending` : une requête désactivée (événement à
  // prix unique, sans types de billets) reste « pending » pour toujours et
  // laisserait « Chargement des billets… » affiché.
  const loadingTypes = !providedTypes && typesQuery.isLoading && isOpen;

  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  if (!isOpen || !event) return null;

  const isFree =
    !event.paymentRequired ||
    !event.paymentPrice ||
    Number(event.paymentPrice) === 0;

  const unitPrice = isFree ? 0 : Number(event.paymentPrice);
  const currency = event.currency || "XOF";

  // Même limite que le backend : 10 places par personne et par événement,
  // tous achats confondus, et jamais plus que les places restantes.
  const remainingPlaces =
    typeof event?.capacity === "number" && Array.isArray(event?.tickets)
      ? Math.max(
          0,
          event.capacity -
            event.tickets.filter((t) => t.status !== "CANCELLED").length,
        )
      : // Cartes de la liste : nombre de billets vendus.
        typeof event?.capacity === "number" &&
          typeof event?.soldCount === "number"
        ? Math.max(0, event.capacity - event.soldCount)
        : Infinity;
  const maxPlaces = Math.max(
    0,
    Math.min(MAX_TICKETS_PER_USER - alreadyRegisteredCount, remainingPlaces),
  );
  const canBuy = maxPlaces > 0;
  // Mode « types de billets » : total = somme des lignes choisies.
  const typeLines = hasTypes
    ? ticketTypes
        .map((type) => ({ type, quantity: typeQuantities[type.id] || 0 }))
        .filter((line) => line.quantity > 0)
    : [];
  const typesQuantity = typeLines.reduce((sum, line) => sum + line.quantity, 0);
  const typesTotal = typeLines.reduce(
    (sum, line) => sum + Number(line.type.price || 0) * line.quantity,
    0,
  );

  // La quantité choisie ne dépasse jamais ce qu'il reste possible d'acheter.
  const selectedQuantity = hasTypes
    ? typesQuantity
    : Math.max(1, Math.min(quantity, maxPlaces || 1));
  const totalPrice = hasTypes ? typesTotal : unitPrice * selectedQuantity;
  // Aucun billet choisi : gratuit seulement si tous les types le sont.
  const orderIsFree = hasTypes
    ? selectedQuantity > 0
      ? typesTotal === 0
      : ticketTypes.every((type) => Number(type.price || 0) <= 0)
    : isFree;

  const changeTypeQuantity = (type, delta) => {
    const current = typeQuantities[type.id] || 0;
    const next = current + delta;
    if (next < 0) return;
    if (delta > 0) {
      if (selectedQuantity >= maxPlaces) return;
      if (next > Math.min(type.maxPerOrder || 10, type.remaining ?? Infinity))
        return;
    }
    setTypeQuantities({ ...typeQuantities, [type.id]: next });
  };

  // Billets nominatifs : un nom par billet choisi.
  const needsNames = Boolean(event.nominative) && selectedQuantity > 0;
  const names = Array.from(
    { length: needsNames ? selectedQuantity : 0 },
    (_, index) => attendeeNames[index] || "",
  );
  const namesComplete = names.every((name) => name.trim().length >= 2);
  const setName = (index, value) => {
    const next = [...names];
    next[index] = value;
    setAttendeeNames(next);
  };

  // Sans compte, le paiement vient après les coordonnées.
  const isGuestPaying = guest && guestStep === "payment" && !orderIsFree;
  const showInlineCheckout = guest
    ? isGuestPaying
    : Boolean(onPrepare) && !orderIsFree && selectedQuantity > 0;

  const canConfirm =
    canBuy &&
    selectedQuantity > 0 &&
    // Sans compte, un message dit ce qui manque.
    (guest || ((!needsNames || namesComplete) && acceptTerms));

  const buildOrder = () => ({
    items: hasTypes
      ? typeLines.map((line) => ({
          ticketTypeId: line.type.id,
          quantity: line.quantity,
        }))
      : undefined,
    attendees: needsNames
      ? names.map((name) => ({ name: name.trim() }))
      : undefined,
    total: totalPrice,
    acceptTerms,
  });

  // Commande sans compte, ou null (avec un message).
  const createOrderAsGuest = async () => {
    setPrepareError("");
    const result = await createGuestOrder(
      event.id,
      selectedQuantity,
      buildOrder(),
      buyer,
    );
    if (result.success) return result;
    setAccountExists(result.accountExists);
    if (result.accountExists) setGuestStep("info");
    else setPrepareError(result.message);
    return null;
  };

  const confirmAsGuest = () => {
    const error =
      getBuyerError(buyer) ||
      (needsNames && !namesComplete
        ? "Renseignez le nom et prénom de chaque participant."
        : "") ||
      (acceptTerms ? "" : "Acceptez les conditions générales pour continuer.");
    setPrepareError(error);
    if (error) return;
    if (!orderIsFree) {
      setGuestStep("payment");
      return;
    }
    startGuestBooking(async () => {
      const result = await createOrderAsGuest();
      if (result) router.push(guestOrderPath(result.guest));
    });
  };

  const confirm = () =>
    guest ? confirmAsGuest() : onConfirm(selectedQuantity, buildOrder());

  const prepareGuestPayment = async () => {
    const result = await createOrderAsGuest();
    if (result) setGuestOrdered(true);
    return result;
  };

  // Paiement intégré : la réservation est créée au clic sur « Payer ».
  const prepareInlinePayment = async () => {
    if (selectedQuantity <= 0) {
      setPrepareError("Choisissez au moins un billet.");
      return null;
    }
    if (needsNames && !namesComplete) {
      setPrepareError("Renseignez le nom et prénom de chaque participant.");
      return null;
    }
    if (!acceptTerms) {
      setPrepareError(
        "Cochez la case d'acceptation des conditions générales pour continuer.",
      );
      return null;
    }
    setPrepareError("");
    return onPrepare(selectedQuantity, buildOrder());
  };

  const handleIncrement = () => {
    if (selectedQuantity < maxPlaces) setQuantity(selectedQuantity + 1);
  };

  const handleDecrement = () => {
    if (selectedQuantity > 1) setQuantity(selectedQuantity - 1);
  };

  const handleQuickSelect = (num) => {
    setQuantity(Math.min(num, maxPlaces));
  };

  const formatDate = (dateString) => {
    if (!dateString) return "Date à confirmer";
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "Date à confirmer";
    return new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
  };

  const formatTime = (timeString) => {
    if (!timeString) return "";
    if (timeString.includes("T")) {
      const date = new Date(timeString);
      if (!Number.isNaN(date.getTime())) {
        return `${String(date.getHours()).padStart(2, "0")}:${String(
          date.getMinutes(),
        ).padStart(2, "0")}`;
      }
    }
    const [h = "00", m = "00"] = timeString.split(":");
    return `${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
  };

  const modalContent = (
    <div
      className={styles.overlay}
      onClick={isLoading ? undefined : onClose}
      role="presentation"
    >
      <div
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ticket-modal-title"
      >
        {/* Bouton Fermer */}
        <button
          type="button"
          className={styles.closeBtn}
          onClick={onClose}
          disabled={isLoading}
          aria-label="Fermer la fenêtre"
        >
          <X size={18} />
        </button>

        {/* En-tête */}
        <div className={styles.header}>
          <div className={styles.headerIcon}>
            <Ticket size={24} />
          </div>
          <div>
            <h3 id="ticket-modal-title" className={styles.title}>
              {isFree ? "Participer à l'événement" : "Réserver des places"}
            </h3>
            <p className={styles.subtitle}>
              Achetez ou réservez pour vous et vos accompagnateurs
            </p>
          </div>
        </div>

        {/* Aperçu de l'événement */}
        <div className={styles.eventCardPreview}>
          <div className={styles.eventThumb}>
            <Image
              src={event.image || "/images/ev1.jpg"}
              alt={event.title}
              fill
              sizes="80px"
              style={{ objectFit: "cover" }}
            />
          </div>
          <div className={styles.eventDetails}>
            <h4 className={styles.eventTitle}>{event.title}</h4>
            <div className={styles.metaRow}>
              <span className={styles.meta}>
                <CalendarDays size={13} />
                {formatDate(event.startDate)}
              </span>
              {event.startTime && (
                <span className={styles.meta}>
                  <Clock size={13} />
                  {formatTime(event.startTime)}
                </span>
              )}
            </div>
            {(event.location || event.isOnline) && (
              <span className={styles.metaLocation}>
                {event.isOnline ? <Video size={13} /> : <MapPin size={13} />}
                <span>{getEventLocationLabel(event)}</span>
              </span>
            )}
          </div>
        </div>

        {!isGuestPaying && (
          <>
            {alreadyRegisteredCount > 0 && (
              <div className={styles.alreadyRegisteredNotice}>
                <Users size={15} />
                <span>
                  Vous avez déjà {alreadyRegisteredCount} billet
                  {alreadyRegisteredCount > 1 ? "s" : ""} enregistré
                  {alreadyRegisteredCount > 1 ? "s" : ""}.{" "}
                  {canBuy
                    ? `Vous pouvez encore ajouter jusqu'à ${maxPlaces} place${maxPlaces > 1 ? "s" : ""}.`
                    : `Vous avez atteint la limite de ${MAX_TICKETS_PER_USER} places par personne.`}
                </span>
              </div>
            )}

            {/* Types de billets (Standard, VIP…) */}
            {(hasTypes || loadingTypes) && (
              <div className={styles.quantitySection}>
                <div className={styles.quantityHeader}>
                  <label className={styles.label}>Choisissez vos billets</label>
                  <span className={styles.hint}>
                    Chaque personne reçoit un QR Code unique
                  </span>
                </div>
                {loadingTypes ? (
                  <p className={styles.loadingTypes}>Chargement des billets…</p>
                ) : (
                  <div className={styles.typeList}>
                    {ticketTypes.map((type) => {
                      const count = typeQuantities[type.id] || 0;
                      const soldOut = (type.remaining ?? 1) <= 0;
                      const lowStock =
                        !soldOut &&
                        typeof type.remaining === "number" &&
                        type.remaining <= 10;
                      return (
                        <div
                          key={type.id}
                          className={`${styles.typeRow} ${
                            count > 0 ? styles.typeRowActive : ""
                          } ${soldOut ? styles.typeRowSoldOut : ""}`}
                        >
                          <div className={styles.typeInfo}>
                            <p className={styles.typeName}>{type.name}</p>
                            {type.description && (
                              <p className={styles.typeDescription}>
                                {type.description}
                              </p>
                            )}
                            <p className={styles.typePrice}>
                              {Number(type.price) > 0
                                ? `${Number(type.price).toLocaleString("fr-FR")} ${currency}`
                                : "Gratuit"}
                            </p>
                            {soldOut ? (
                              <p className={styles.typeStock}>Épuisé</p>
                            ) : lowStock ? (
                              <p className={styles.typeStock}>
                                Plus que {type.remaining} place
                                {type.remaining > 1 ? "s" : ""}
                              </p>
                            ) : null}
                          </div>
                          <div className={styles.typeCounter}>
                            <button
                              type="button"
                              className={styles.counterBtn}
                              onClick={() => changeTypeQuantity(type, -1)}
                              disabled={count <= 0 || isLoading}
                              aria-label={`Retirer un billet ${type.name}`}
                            >
                              <Minus size={16} />
                            </button>
                            <span
                              className={styles.typeCount}
                              aria-live="polite"
                            >
                              {count}
                            </span>
                            <button
                              type="button"
                              className={styles.counterBtn}
                              onClick={() => changeTypeQuantity(type, 1)}
                              disabled={
                                soldOut ||
                                isLoading ||
                                selectedQuantity >= maxPlaces ||
                                count >=
                                  Math.min(
                                    type.maxPerOrder || 10,
                                    type.remaining ?? Infinity,
                                  )
                              }
                              aria-label={`Ajouter un billet ${type.name}`}
                            >
                              <Plus size={16} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Sélecteur de quantité (prix unique) */}
            {!hasTypes && !loadingTypes && (
              <div className={styles.quantitySection}>
                <div className={styles.quantityHeader}>
                  <label className={styles.label}>Nombre de participants</label>
                  <span className={styles.hint}>
                    Chaque personne reçoit un QR Code unique
                  </span>
                </div>

                <div className={styles.counterRow}>
                  <button
                    type="button"
                    className={styles.counterBtn}
                    onClick={handleDecrement}
                    disabled={selectedQuantity <= 1 || isLoading}
                    aria-label="Diminuer le nombre de places"
                  >
                    <Minus size={18} />
                  </button>

                  <div className={styles.counterDisplay}>
                    <span className={styles.counterValue}>
                      {selectedQuantity}
                    </span>
                    <span className={styles.counterUnit}>
                      {selectedQuantity > 1 ? "personnes" : "personne"}
                    </span>
                  </div>

                  <button
                    type="button"
                    className={styles.counterBtn}
                    onClick={handleIncrement}
                    disabled={selectedQuantity >= maxPlaces || isLoading}
                    aria-label="Augmenter le nombre de places"
                  >
                    <Plus size={18} />
                  </button>
                </div>

                {/* Raccourcis rapides */}
                <div className={styles.quickSelectRow}>
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      type="button"
                      key={num}
                      className={`${styles.quickBtn} ${
                        selectedQuantity === num ? styles.active : ""
                      }`}
                      onClick={() => handleQuickSelect(num)}
                      disabled={isLoading || num > maxPlaces}
                    >
                      {num} {num === 1 ? "place" : "places"}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Billets nominatifs : nom de chaque participant */}
            {needsNames && (
              <div className={styles.attendeesSection}>
                <div className={styles.quantityHeader}>
                  <label className={styles.label}>Nom des participants</label>
                  <span className={styles.hint}>
                    Billets nominatifs : une pièce d&apos;identité peut être
                    demandée à l&apos;entrée
                  </span>
                </div>
                {names.map((name, index) => (
                  <input
                    key={index}
                    type="text"
                    className={styles.attendeeInput}
                    value={name}
                    onChange={(e) => setName(index, e.target.value)}
                    placeholder={`Nom et prénom du participant ${index + 1}`}
                    aria-label={`Nom et prénom du participant ${index + 1}`}
                    maxLength={120}
                    autoComplete={index === 0 ? "name" : "off"}
                    disabled={isLoading}
                  />
                ))}
              </div>
            )}

            {guest && (
              <div className={styles.quantitySection}>
                <span className={styles.label}>Vos coordonnées</span>
                <GuestBuyerFields
                  eventId={event.id}
                  value={buyer}
                  onChange={(next) => {
                    setBuyer(next);
                    setPrepareError("");
                    if (next.email !== buyer.email) setAccountExists(false);
                  }}
                  accountExists={accountExists}
                  disabled={isLoading}
                />
              </div>
            )}
          </>
        )}

        {/* Récapitulatif du tarif */}
        <div className={styles.pricingSummary}>
          {hasTypes ? (
            typeLines.length ? (
              typeLines.map((line) => (
                <div key={line.type.id} className={styles.priceRow}>
                  <span>
                    {line.type.name} × {line.quantity}
                  </span>
                  <span>
                    {Number(line.type.price) > 0
                      ? `${(Number(line.type.price) * line.quantity).toLocaleString("fr-FR")} ${currency}`
                      : "Gratuit"}
                  </span>
                </div>
              ))
            ) : (
              <div className={styles.priceRow}>
                <span>Aucun billet sélectionné</span>
                <span>-</span>
              </div>
            )
          ) : (
            <>
              <div className={styles.priceRow}>
                <span>Prix unitaire</span>
                <span className={styles.priceUnitValue}>
                  {isFree
                    ? "Gratuit"
                    : `${unitPrice.toLocaleString("fr-FR")} ${currency}`}
                </span>
              </div>

              <div className={styles.priceRow}>
                <span>Nombre de places</span>
                <span>× {selectedQuantity}</span>
              </div>
            </>
          )}

          <div className={`${styles.priceRow} ${styles.totalRow}`}>
            <span className={styles.totalLabel}>Total à régler</span>
            <span className={styles.totalValue}>
              {orderIsFree
                ? "Gratuit"
                : `${totalPrice.toLocaleString("fr-FR")} ${currency}`}
            </span>
          </div>
        </div>

        {/* Note de réassurance */}
        <div className={styles.assuranceNote}>
          <ShieldCheck size={16} />
          <span>
            {orderIsFree
              ? guest
                ? "Vos billets électroniques vous sont envoyés par e-mail."
                : "Vos billets électroniques seront instantanément ajoutés à votre compte."
              : `Paiement 100% sécurisé via FedaPay (Mobile Money${cardPayments ? " & Carte bancaire" : ""}).`}
          </span>
        </div>

        {/* Acceptation des conditions générales */}
        {!isGuestPaying && (
          <div className={styles.termsField}>
            <input
              id="purchase-accept-terms"
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => {
                setAcceptTerms(e.target.checked);
                setPrepareError("");
              }}
              disabled={isLoading}
              required
            />
            <label htmlFor="purchase-accept-terms">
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
        )}

        {isGuestPaying && (
          <div className={styles.guestRecap}>
            <span>
              Billets envoyés à <strong>{buyer.email.trim()}</strong>
            </span>
            {!guestOrdered && (
              <button type="button" onClick={() => setGuestStep("info")}>
                Modifier
              </button>
            )}
          </div>
        )}

        {prepareError && (guest || showInlineCheckout) && (
          <p className={styles.prepareError} role="alert">
            {prepareError}
          </p>
        )}

        {/* Paiement intégré : choix du moyen de paiement puis « Payer ». */}
        {showInlineCheckout && (
          <InlineCheckout
            key={`${selectedQuantity}-${JSON.stringify(typeQuantities)}`}
            tone="light"
            prepare={guest ? prepareGuestPayment : prepareInlinePayment}
            totalLabel={`${totalPrice.toLocaleString("fr-FR")} ${currency}`}
            disabled={!canBuy || selectedQuantity <= 0}
          />
        )}

        {/* Boutons d'action */}
        <div className={styles.footerActions}>
          <button
            type="button"
            className={styles.cancelButton}
            onClick={onClose}
            disabled={isLoading}
          >
            Annuler
          </button>

          {!showInlineCheckout && (
            <button
              type="button"
              className={styles.confirmButton}
              onClick={confirm}
              disabled={isLoading || !canConfirm}
            >
              {isLoading ? (
                <span>Traitement en cours...</span>
              ) : !canBuy && alreadyRegisteredCount === 0 ? (
                <span>Événement complet</span>
              ) : hasTypes && selectedQuantity === 0 ? (
                <span>Choisissez vos billets</span>
              ) : orderIsFree ? (
                <span>
                  Valider{" "}
                  {selectedQuantity > 1
                    ? `les ${selectedQuantity} places`
                    : "la place"}
                </span>
              ) : guest ? (
                <span>Continuer vers le paiement</span>
              ) : (
                <>
                  <CreditCard size={18} />
                  <span>
                    Payer {totalPrice.toLocaleString("fr-FR")} {currency}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (!isMounted || typeof document === "undefined") {
    return null;
  }

  return createPortal(modalContent, document.body);
}
