"use server";

// Appels aux routes « billetterie » du backend : favoris, avis, types de
// billets, vérification d'un billet. Le jeton est lu dans les cookies.
import { cookies } from "next/headers";
import { refreshAccessToken } from "@/actions/auth/authActions";
import { getEventById } from "@/actions/event";
import { apiRequest } from "@/services/api/client";
import type {
  Event,
  ManagedTicketType,
  TicketTypeOption,
} from "@/actions/types/event";

const getToken = async (): Promise<string | null> => {
  const cookieStore = await cookies();
  return cookieStore.get("token")?.value || (await refreshAccessToken());
};

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

type Result<T = undefined> = { ok: boolean; message?: string; data?: T };

/* ------------------------------------------------------------------ Favoris */

type FavoritesPayload = { favorites?: number[] };

/** Identifiants des favoris, ou null si non connecté. */
export async function getFavoriteIds(): Promise<number[] | null> {
  const token = await getToken();
  if (!token) return null;
  const response = await apiRequest<FavoritesPayload>("GET", "/favorites", {
    headers: auth(token),
  });
  return response.success ? (response.data?.favorites ?? []) : null;
}

export async function toggleFavorite(
  eventId: number,
  add: boolean,
): Promise<Result<number[]>> {
  const token = await getToken();
  if (!token) {
    return {
      ok: false,
      message: "Connectez-vous pour enregistrer vos favoris.",
    };
  }
  const response = add
    ? await apiRequest<FavoritesPayload>("POST", "/favorites", {
        headers: auth(token),
        body: { eventId: Number(eventId) },
      })
    : await apiRequest<FavoritesPayload>(
        "DELETE",
        `/favorites/${Number(eventId)}`,
        { headers: auth(token) },
      );
  return response.success
    ? { ok: true, data: response.data?.favorites ?? [] }
    : { ok: false, message: response.error || "Action impossible." };
}

/** Événements favoris (page Favoris), du plus récent au plus ancien. */
export async function getFavoriteEvents(): Promise<Event[] | null> {
  const ids = await getFavoriteIds();
  if (ids === null) return null;
  const events = await Promise.all(
    ids.slice(0, 60).map((id) => getEventById(id).catch(() => null)),
  );
  return events.filter((event): event is Event => Boolean(event));
}

/* --------------------------------------------------------------------- Avis */

export type PublicReview = {
  id: number;
  rating: number;
  comment: string;
  createdAt: string;
  authorName: string;
  authorPhoto?: string | null;
};

export type ReviewSummary = {
  average: number;
  count: number;
  distribution: Record<string, number>;
};

export async function getEventReviews(eventId: number): Promise<{
  reviews: PublicReview[];
  summary: ReviewSummary | null;
}> {
  const response = await apiRequest<{
    reviews?: PublicReview[];
    summary?: ReviewSummary;
  }>("GET", `/reviews/event/${Number(eventId)}`);
  if (!response.success) return { reviews: [], summary: null };
  return {
    reviews: response.data?.reviews ?? [],
    summary: response.data?.summary ?? null,
  };
}

export async function getReviewEligibility(
  eventId: number,
): Promise<{ canReview: boolean; reason?: string }> {
  const token = await getToken();
  if (!token) return { canReview: false, reason: "login" };
  const response = await apiRequest<{ canReview?: boolean; reason?: string }>(
    "GET",
    `/reviews/event/${Number(eventId)}/eligibility`,
    { headers: auth(token) },
  );
  return response.success
    ? {
        canReview: Boolean(response.data?.canReview),
        reason: response.data?.reason,
      }
    : { canReview: false };
}

export async function submitReview(input: {
  eventId: number;
  rating: number;
  comment: string;
}): Promise<Result> {
  const token = await getToken();
  if (!token)
    return { ok: false, message: "Connectez-vous pour laisser un avis." };
  const response = await apiRequest<{ message?: string }>("POST", "/reviews", {
    headers: auth(token),
    body: {
      eventId: Number(input.eventId),
      rating: Number(input.rating),
      comment: String(input.comment || "").slice(0, 1000),
    },
  });
  return response.success
    ? {
        ok: true,
        message:
          response.data?.message ||
          "Merci ! Votre avis sera publié après modération.",
      }
    : {
        ok: false,
        message: response.error || "Impossible d'envoyer votre avis.",
      };
}

/* --------------------------------------------------------- Types de billets */

export async function getTicketTypes(
  eventId: number,
): Promise<TicketTypeOption[]> {
  const response = await apiRequest<{ ticketTypes?: TicketTypeOption[] }>(
    "GET",
    `/events/${Number(eventId)}/ticket-types`,
  );
  return response.success ? (response.data?.ticketTypes ?? []) : [];
}

export async function getManagedTicketTypes(
  eventId: number,
): Promise<Result<ManagedTicketType[]>> {
  const token = await getToken();
  if (!token) return { ok: false, message: "Session expirée." };
  const response = await apiRequest<{ ticketTypes?: ManagedTicketType[] }>(
    "GET",
    `/events/${Number(eventId)}/ticket-types/manage`,
    { headers: auth(token) },
  );
  return response.success
    ? { ok: true, data: response.data?.ticketTypes ?? [] }
    : { ok: false, message: response.error || "Chargement impossible." };
}

export type TicketTypeInput = {
  name: string;
  description?: string | null;
  price: number;
  quantity: number;
  maxPerOrder?: number;
  isActive?: boolean;
};

export async function saveTicketType(
  eventId: number,
  input: TicketTypeInput,
  id?: number,
): Promise<Result> {
  const token = await getToken();
  if (!token) return { ok: false, message: "Session expirée." };
  const path = id
    ? `/events/${Number(eventId)}/ticket-types/${Number(id)}`
    : `/events/${Number(eventId)}/ticket-types`;
  const response = await apiRequest(id ? "PATCH" : "POST", path, {
    headers: auth(token),
    body: input,
  });
  return response.success
    ? { ok: true, message: id ? "Billet mis à jour." : "Billet ajouté." }
    : { ok: false, message: response.error || "Enregistrement impossible." };
}

export async function deleteTicketType(
  eventId: number,
  id: number,
): Promise<Result> {
  const token = await getToken();
  if (!token) return { ok: false, message: "Session expirée." };
  const response = await apiRequest<{ deactivated?: boolean }>(
    "DELETE",
    `/events/${Number(eventId)}/ticket-types/${Number(id)}`,
    { headers: auth(token) },
  );
  if (!response.success) {
    return { ok: false, message: response.error || "Suppression impossible." };
  }
  return {
    ok: true,
    message: response.data?.deactivated
      ? "Des billets sont déjà vendus : ce type est désactivé (plus en vente)."
      : "Billet supprimé.",
  };
}

/* --------------------------------------------------------------- Vérification */

export type VerifyResult = {
  kind: "ticket" | "order";
  code: string;
  paymentStatus?: string;
  event?: {
    id: number;
    title: string;
    startDate?: string | null;
    startTime?: string | null;
    location?: string | null;
    isOnline?: boolean;
  };
  tickets: Array<{
    number?: string | null;
    status: string;
    statusLabel?: string;
    type?: string | null;
    validatedAt?: string | null;
  }>;
};

export async function verifyTicketCode(
  code: string,
): Promise<Result<VerifyResult>> {
  const value = String(code || "")
    .trim()
    .toUpperCase();
  if (!value) return { ok: false, message: "Saisissez un numéro." };
  const response = await apiRequest<{ result?: VerifyResult }>(
    "GET",
    `/verify/${encodeURIComponent(value)}`,
  );
  return response.success && response.data?.result
    ? { ok: true, data: response.data.result }
    : { ok: false, message: response.error || "Vérification impossible." };
}
