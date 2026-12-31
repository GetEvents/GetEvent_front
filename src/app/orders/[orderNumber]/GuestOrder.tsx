"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { FileDown } from "lucide-react";
import { cancelGuestTicket, getGuestPaymentStatus } from "@/actions/guest";
import DelectModal from "@/components/DelectModal";
import { useNotification } from "@/components/Notification/NotificationProvider";
import { WITHDRAWAL_WORKING_DAYS } from "@/lib/fees";
import type { GuestAccess } from "@/services/api/guestOrders";
import verify from "@/app/tickets/verify/verify.module.scss";
import styles from "./style.module.scss";

interface GuestTicket {
  id: number;
  number: string | null;
  qrCode: string;
  status: "VALID" | "USED" | "CANCELLED";
  holderName: string | null;
  type: string | null;
  pdfUrl: string | null;
}

export interface GuestOrderData {
  orderNumber: string;
  status: string;
  amount: number;
  currency: string;
  buyerName: string;
  buyerEmail: string;
  event: {
    id: number;
    title: string;
    startDate: string;
    startTime?: string | null;
    location?: string | null;
    isOnline?: boolean;
  };
  tickets: GuestTicket[];
}

const STATUS = {
  VALID: { label: "Valide", className: verify.valid },
  USED: { label: "Utilisé", className: verify.used },
  CANCELLED: { label: "Annulé", className: verify.cancelled },
};

const REFRESH_MS = 5000;
const MAX_REFRESHES = 36;

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(new Date(value));

export default function GuestOrder({
  access,
  order,
}: {
  access: GuestAccess;
  order: GuestOrderData;
}) {
  const router = useRouter();
  const { notify } = useNotification() as {
    // eslint-disable-next-line no-unused-vars
    notify: (message: string, type?: "success" | "error" | "info") => void;
  };
  const [toCancel, setToCancel] = useState<GuestTicket | null>(null);
  const [isCancelling, startCancel] = useTransition();
  const { event, tickets } = order;
  const isPending = order.status === "PENDING";
  const { orderNumber, exp, sig } = access;

  // Paiement en cours : la page se met à jour dès qu'il est confirmé.
  useEffect(() => {
    if (!isPending) return undefined;
    let checks = 0;
    const timer = window.setInterval(async () => {
      checks += 1;
      if (checks >= MAX_REFRESHES) window.clearInterval(timer);
      const { status } = await getGuestPaymentStatus({ orderNumber, exp, sig });
      if (status !== "PENDING") router.refresh();
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [isPending, orderNumber, exp, sig, router]);

  const handleCancel = () => {
    if (!toCancel) return;
    startCancel(async () => {
      const result = await cancelGuestTicket(access, toCancel.id);
      notify(result.message, result.success ? "success" : "error");
      setToCancel(null);
      if (result.success) router.refresh();
    });
  };

  return (
    <div className={verify.result}>
      <div>
        <h2 className={verify.resultTitle}>
          <Link href={`/events/${event.id}`}>{event.title}</Link>
        </h2>
        <p className={verify.resultMeta}>
          {formatDate(event.startDate)}
          {event.startTime ? `, ${event.startTime.replace(":", "h")}` : ""}
          {event.isOnline
            ? ", en ligne"
            : event.location
              ? `, ${event.location}`
              : ""}
        </p>
      </div>

      {order.status === "SUCCESS" ? (
        <p className={verify.resultMeta} role="status">
          Vos billets sont envoyés à {order.buyerEmail}. Gardez cet e-mail : son
          lien ouvre cette page.
        </p>
      ) : (
        <p className={verify.warning} role="status">
          {isPending
            ? "Paiement en cours de confirmation. Vos billets s'afficheront ici."
            : "Le paiement n'a pas abouti : aucun billet n'a été émis."}
        </p>
      )}

      {order.status === "FAILED" && (
        <Link href={`/events/${event.id}`} className={verify.submit}>
          Recommencer l&apos;achat
        </Link>
      )}

      {tickets.length > 0 && (
        <ul className={verify.tickets}>
          {tickets.map((ticket) => (
            <li key={ticket.id} className={`${verify.ticket} ${styles.ticket}`}>
              {ticket.status === "VALID" && (
                <span className={styles.qr}>
                  <QRCodeSVG
                    value={ticket.qrCode}
                    size={132}
                    level="M"
                    title={`QR code du billet ${ticket.number ?? ""}`}
                  />
                </span>
              )}
              <div className={styles.details}>
                <strong>{ticket.number}</strong>
                <span>
                  {[ticket.type, ticket.holderName].filter(Boolean).join(", ")}
                </span>
                <span
                  className={`${verify.status} ${STATUS[ticket.status].className}`}
                >
                  {STATUS[ticket.status].label}
                </span>
                {ticket.pdfUrl && (
                  <a
                    href={ticket.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.link}
                  >
                    <FileDown size={16} aria-hidden="true" /> Billet PDF
                  </a>
                )}
                {ticket.status === "VALID" && (
                  <button
                    type="button"
                    className={styles.link}
                    onClick={() => setToCancel(ticket)}
                  >
                    Annuler ce billet
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className={verify.resultMeta}>
        <Link href="/auth/register">Créez un compte</Link> avec la même adresse
        e-mail pour retrouver tous vos billets au même endroit.
      </p>

      <DelectModal
        isOpen={Boolean(toCancel)}
        onClose={() => setToCancel(null)}
        onConfirm={handleCancel}
        isLoading={isCancelling}
        eventTitle={event.title}
        title="Annuler ce billet"
        message={
          order.amount > 0
            ? `Votre annulation créera une demande de remboursement. Dans les ${WITHDRAWAL_WORKING_DAYS} jours ouvrables suivant l'achat, vous êtes remboursé à 100 %. Ensuite, la commission GetEvent n'est pas remboursée.`
            : "Votre place sera libérée et le billet ne sera plus valable."
        }
        confirmLabel="Annuler le billet"
        loadingLabel="Annulation..."
      />
    </div>
  );
}
