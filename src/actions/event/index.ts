"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { refreshAccessToken } from "@/actions/auth/authActions";
import { events, participations } from "@/services/api";
import { findInvalidEventStep } from "@/lib/event-form-validation";
import type {
  AdminEvent,
  Event,
  EventActionState,
  EventFilters,
  TicketOrder,
} from "@/actions/types/event";

const getToken = async (): Promise<string | null> => {
  const cookieStore = await cookies();
  return cookieStore.get("token")?.value || (await refreshAccessToken());
};

const requireToken = async (): Promise<string> => {
  const token = await getToken();
  if (!token) redirect("/auth/login");
  return token;
};

const getString = (formData: FormData, key: string): string => {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
};

const buildEventFormData = (formData: FormData): FormData => {
  const payload = new FormData();
  const fields = [
    "id",
    "title",
    "description",
    "startDate",
    "startTime",
    "endDate",
    "endTime",
    "location",
    "isOnline",
    "onlineUrl",
    "category",
    "capacity",
    "paymentPrice",
    "isFree",
    "feePaidByBuyer",
  ];

  for (const field of fields) {
    const value = getString(formData, field);
    if (value) payload.set(field, value);
  }

  // Champs facultatifs : envoyés même vides pour pouvoir les effacer.
  for (const field of [
    "nominative",
    "practicalInfo",
    "refundPolicy",
    "program",
    "ticketTypes",
    "existingGallery",
  ]) {
    const value = formData.get(field);
    if (typeof value === "string") payload.set(field, value);
  }

  const photo = formData.get("photo");
  if (photo instanceof File && photo.size > 0) payload.set("photo", photo);

  const galleryFiles = formData.getAll("gallery");
  for (const item of galleryFiles) {
    if (item instanceof File && item.size > 0) {
      payload.append("gallery", item);
    }
  }
  return payload;
};

// Dernier contrôle avant l'envoi au backend : mêmes règles que les étapes
// du formulaire (src/lib/event-form-validation.ts).
const validateEvent = (
  formData: FormData,
  requireImage: boolean,
): string | null => {
  const photo = formData.get("photo");
  const rawTicketTypes = getString(formData, "ticketTypes");
  let parsedTicketTypes: Array<{
    name?: string;
    price?: number | string;
    quantity?: number | string;
  }> = [];
  if (rawTicketTypes) {
    try {
      const parsed = JSON.parse(rawTicketTypes);
      if (Array.isArray(parsed)) parsedTicketTypes = parsed;
    } catch {
      return "Format des types de billets invalide.";
    }
  }
  const invalid = findInvalidEventStep(
    {
      title: getString(formData, "title"),
      category: getString(formData, "category"),
      description: getString(formData, "description"),
      hasImage: photo instanceof File && photo.size > 0,
      isFree: getString(formData, "isFree") === "true",
      paymentPrice: getString(formData, "paymentPrice"),
      hasCustomTicketTypes: parsedTicketTypes.length > 0,
      ticketTypes: parsedTicketTypes,
      startDate: getString(formData, "startDate"),
      startTime: getString(formData, "startTime"),
      endDate: getString(formData, "endDate"),
      endTime: getString(formData, "endTime"),
      isOnline: getString(formData, "isOnline") === "true",
      location: getString(formData, "location"),
      onlineUrl: getString(formData, "onlineUrl"),
      capacity: getString(formData, "capacity"),
    },
    { isCreation: requireImage },
  );
  return invalid?.message ?? null;
};

export async function getAllEvent(
  filters: EventFilters = {},
): Promise<{ events: Event[]; error?: string }> {
  const response = await events.getAll(filters);
  if (!response.success) return { events: [], error: response.error };
  return {
    events: (response.data as { events?: Event[] }).events || [],
  };
}

// La fiche d'un événement est publique : le jeton est transmis s'il existe
// (le back renvoie alors les billets et le chat de l'utilisateur), sinon la
// requête part en anonyme au lieu de rediriger vers la connexion.
export async function getEventById(id: number | string): Promise<Event | null> {
  const token = await getToken();
  const response = await events.getById({ id: Number(id), token });
  if (!response.success) return null;
  return (response.data as { event?: Event }).event || null;
}

export async function getEventByUser(): Promise<Event[]> {
  const token = await requireToken();
  const response = await events.getMyCreated(token);
  if (!response.success) return [];
  return (response.data as { events?: Event[] }).events || [];
}

export async function addEvent(
  _state: EventActionState | null,
  formData: FormData,
): Promise<EventActionState> {
  const error = validateEvent(formData, true);
  if (error) return { error: true, message: error };

  const token = await requireToken();
  const response = await events.create({
    token,
    formData: buildEventFormData(formData),
  });

  return response.success
    ? {
        error: false,
        message: "Événement créé avec succès.",
        redirect: "/dashboard",
      }
    : {
        error: true,
        message: response.error || "Impossible de créer l’événement.",
      };
}

export async function editEvent(
  _state: EventActionState | null,
  formData: FormData,
): Promise<EventActionState> {
  const error = validateEvent(formData, false);
  if (error) return { error: true, message: error };

  const id = getString(formData, "id");
  if (!id) return { error: true, message: "Identifiant manquant." };

  const token = await requireToken();
  const response = await events.update({
    token,
    formData: buildEventFormData(formData),
  });

  return response.success
    ? {
        error: false,
        message: "Événement modifié avec succès.",
        redirect: `/events/${id}`,
      }
    : {
        error: true,
        message: response.error || "Impossible de modifier l’événement.",
      };
}

export async function deleteEvent(id: number): Promise<EventActionState> {
  const token = await requireToken();
  const response = await events.delete({ id, token });
  return response.success
    ? {
        error: false,
        message: "Événement supprimé avec succès.",
        redirect: "/dashboard",
      }
    : {
        error: true,
        message: response.error || "Impossible de supprimer l’événement.",
      };
}

/** Annule un événement et demande le remboursement des participants. */
export async function cancelEvent(id: number): Promise<EventActionState> {
  const token = await requireToken();
  const response = await events.cancel({ id, token });
  if (!response.success) {
    return {
      error: true,
      message: response.error || "Impossible d’annuler l’événement.",
    };
  }
  const payload = response.data as { message?: string };
  return { error: false, message: payload?.message || "Événement annulé." };
}

/** Masque ou réaffiche un événement, sans le supprimer. */
export async function setEventVisibility(
  id: number,
  hidden: boolean,
): Promise<EventActionState> {
  const token = await requireToken();
  const response = await events.setVisibility({ id, hidden, token });
  if (!response.success) {
    return {
      error: true,
      message: response.error || "L’affichage n’a pas pu être changé.",
    };
  }
  return {
    error: false,
    message: hidden
      ? "Événement masqué : il n’apparaît plus sur le site."
      : "Événement de nouveau affiché sur le site.",
  };
}

/** Ventes d'un événement retirables dès sa fin, sans attendre 24 h (ADMIN). */
export async function setPayoutException(
  id: number,
  allowed: boolean,
): Promise<EventActionState> {
  const token = await requireToken();
  const response = await events.setPayoutException({ id, allowed, token });
  if (!response.success) {
    return {
      error: true,
      message: response.error || "Le délai de retrait n’a pas pu être changé.",
    };
  }
  return {
    error: false,
    message: allowed
      ? "Ventes retirables dès la fin de cet événement."
      : "Délai de 24 h remis pour cet événement.",
  };
}

/** Tous les événements du site, pour la page administrateur. */
export async function getAdminEvents(
  params: { search?: string; page?: number } = {},
): Promise<{
  success: boolean;
  message: string;
  events: AdminEvent[];
  page: number;
  totalPages: number;
}> {
  const empty = { events: [], page: 1, totalPages: 1 };
  const token = await getToken();
  if (!token) {
    return { success: false, message: "Votre session a expiré.", ...empty };
  }
  const response = await events.getAllForAdmin({ ...params, token });
  if (!response.success) {
    return {
      success: false,
      message: response.error || "Les événements n’ont pas pu être lus.",
      ...empty,
    };
  }
  const {
    events: list,
    page,
    totalPages,
  } = response.data as {
    events: AdminEvent[];
    page: number;
    totalPages: number;
  };
  return { success: true, message: "", events: list, page, totalPages };
}

export async function joinEvent(
  id: number,
  quantity: number = 1,
  order: Pick<TicketOrder, "items" | "attendees" | "acceptTerms"> = {},
): Promise<
  EventActionState & {
    paymentUrl?: string;
    paymentTransactionId?: number | string;
    paymentReturnUrl?: string;
  }
> {
  const token = await requireToken();
  const response = await participations.create({
    eventId: id,
    quantity,
    token,
    items: order.items,
    attendees: order.attendees,
    acceptTerms: order.acceptTerms,
  });

  if (!response.success) {
    return {
      error: true,
      message: response.error || "Impossible de vous inscrire.",
    };
  }

  const payload = response.data as {
    message?: string;
    data?: {
      paymentUrl?: string;
      paymentTransactionId?: number | string;
      paymentReturnUrl?: string;
    };
  };
  const paymentUrl = payload.data?.paymentUrl;
  const paymentTransactionId = payload.data?.paymentTransactionId;
  const paymentReturnUrl = payload.data?.paymentReturnUrl;

  return {
    error: false,
    message:
      payload.message ||
      (paymentUrl
        ? "Ouverture du paiement..."
        : quantity > 1
          ? `${quantity} billets confirmés ! Retrouvez vos billets dans vos participations.`
          : "Inscription confirmée. Votre billet est disponible dans vos participations."),
    paymentUrl,
    paymentTransactionId,
    paymentReturnUrl,
  };
}

export async function leaveEvent(ticketId: number): Promise<
  EventActionState & {
    refundRequired?: boolean;
    refundStatus?: string | null;
  }
> {
  const token = await requireToken();
  const response = await participations.delete({ id: ticketId, token });

  if (!response.success) {
    return {
      error: true,
      message: response.error || "Impossible de vous désinscrire.",
    };
  }

  const payload = response.data as {
    message?: string;
    data?: {
      message?: string;
      refundRequired?: boolean;
      refundStatus?: string | null;
    };
  };

  return {
    error: false,
    message:
      payload.data?.message || payload.message || "Désinscription effectuée.",
    refundRequired: Boolean(payload.data?.refundRequired),
    refundStatus: payload.data?.refundStatus ?? null,
  };
}
