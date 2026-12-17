"use server";
import { cookies } from "next/headers";
import { messages } from "../../services/api";
import { refreshAccessToken } from "@/actions/auth/authActions";

const getToken = async (): Promise<string | null> => {
  const cookieStore = await cookies();
  return cookieStore.get("token")?.value || (await refreshAccessToken());
};

/** Événements dont l'utilisateur a coupé les notifications de discussion. */
export async function getMutedChatEventIds(): Promise<number[]> {
  const token = await getToken();
  if (!token) return [];
  try {
    const response = await messages.getMuted(token);
    if (!response.success) return [];
    const body = response.data as { data?: { eventIds?: unknown } } | undefined;
    const ids = body?.data?.eventIds;
    return Array.isArray(ids) ? ids.map(Number).filter(Number.isInteger) : [];
  } catch {
    return [];
  }
}

/** Coupe (`muted: true`) ou réactive les notifications push d'une discussion. */
export async function setChatMuted(
  eventId: number,
  muted: boolean,
): Promise<{ success: boolean }> {
  const token = await getToken();
  if (!token || !Number.isInteger(eventId) || eventId <= 0) {
    return { success: false };
  }
  try {
    const response = await messages.setMuted(eventId, muted, token);
    return { success: Boolean(response.success) };
  } catch {
    return { success: false };
  }
}
