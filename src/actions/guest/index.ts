"use server";

import type { MobileMoneyOperator, PaymentStatus } from "@/actions/payment";
import type { TicketOrder } from "@/actions/types/event";
import type { GuestBuyer } from "@/lib/guest-order";
import { guestOrders, type GuestAccess } from "@/services/api/guestOrders";

// Achat sans compte. Aucune session : chaque appel passe par le lien signé.

type GuestOrderResult =
  | {
      success: true;
      guest: GuestAccess;
      paymentUrl?: string;
      paymentTransactionId?: number | string;
      paymentReturnUrl?: string;
    }
  | { success: false; message: string; accountExists: boolean };

export async function createGuestOrder(
  eventId: number,
  quantity: number,
  order: TicketOrder,
  buyer: GuestBuyer,
): Promise<GuestOrderResult> {
  const response = await guestOrders.create({
    eventId,
    quantity,
    ...(order.items?.length ? { items: order.items } : {}),
    ...(order.attendees?.length ? { attendees: order.attendees } : {}),
    acceptTerms: order.acceptTerms === true,
    prenom: buyer.prenom,
    nom: buyer.nom,
    email: buyer.email,
  });
  if (!response.success)
    return {
      success: false,
      message: response.error,
      accountExists: response.reason === "ACCOUNT_EXISTS",
    };

  const { data } = response.data as {
    data: Omit<Extract<GuestOrderResult, { success: true }>, "success">;
  };
  return { success: true, ...data };
}

export async function payGuestOrder(
  access: GuestAccess,
  operator: MobileMoneyOperator,
  phone: string,
): Promise<{ success: boolean; message: string }> {
  const response = await guestOrders.pay(access, operator, phone);
  return response.success
    ? { success: true, message: "Demande envoyée sur votre téléphone." }
    : { success: false, message: response.error };
}

export async function getGuestPaymentStatus(
  access: GuestAccess,
  operator?: MobileMoneyOperator,
): Promise<{ success: boolean; status: PaymentStatus; message?: string }> {
  const response = await guestOrders.status(access, operator);
  if (!response.success)
    return { success: false, status: "PENDING", message: response.error };

  const { data } = response.data as {
    data?: { status?: string; message?: string };
  };
  const status = data?.status;
  return {
    success: true,
    status: status === "SUCCESS" || status === "FAILED" ? status : "PENDING",
    message: data?.message,
  };
}

export async function cancelGuestTicket(
  access: GuestAccess,
  ticketId: number,
): Promise<{ success: boolean; message: string }> {
  const response = await guestOrders.cancelTicket(access, ticketId);
  if (!response.success) return { success: false, message: response.error };
  const { data } = response.data as { data?: { refundRequired?: boolean } };
  return {
    success: true,
    message: data?.refundRequired
      ? "Billet annulé. Votre demande de remboursement est en attente."
      : "Billet annulé.",
  };
}
