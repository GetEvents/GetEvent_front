import { apiRequest } from "./client";

// ACHAT SANS COMPTE : la commande est désignée par un lien signé.

export interface GuestAccess {
  orderNumber: string;
  exp: number | string;
  sig: string;
}

const path = ({ orderNumber, exp, sig }: GuestAccess, suffix = "") =>
  `/guest-orders/${encodeURIComponent(orderNumber)}${suffix}?exp=${encodeURIComponent(exp)}&sig=${encodeURIComponent(sig)}`;

export const guestOrders = {
  create: (body: Record<string, unknown>) =>
    apiRequest("POST", "/guest-orders", { body }),

  get: (access: GuestAccess) => apiRequest("GET", path(access)),

  pay: (access: GuestAccess, operator: string, phone: string) =>
    apiRequest("POST", path(access, "/mobile-money"), {
      body: { operator, phone },
    }),

  status: (access: GuestAccess, operator?: string) =>
    apiRequest(
      "GET",
      `${path(access, "/status")}${operator ? `&operator=${encodeURIComponent(operator)}` : ""}`,
    ),

  cancelTicket: (access: GuestAccess, ticketId: number) =>
    apiRequest("DELETE", path(access, `/tickets/${ticketId}`)),
};
