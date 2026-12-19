"use server";
import { cookies } from "next/headers";
import { scanLinks } from "@/services/api/scanLinks";
import { refreshAccessToken } from "@/actions/auth/authActions";

export type ScanLink = {
  id: string;
  eventId: number;
  label: string;
  token: string;
  scanCount: number;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

export type ScanLinkInfo = {
  label: string;
  scanCount: number;
  event: {
    id: number;
    title: string;
    startDate: string | null;
    endDate: string | null;
    location: string;
    image: string;
  };
  stats: { validated: number; total: number };
};

export type ScanValidation =
  | {
      error: false;
      message: string;
      holder: string | null;
      ticketType: string | null;
      number: string | null;
    }
  | { error: true; message: string };

type Envelope<T> = { message?: string; data?: T };

const getToken = async (): Promise<string | null> => {
  const cookieStore = await cookies();
  return cookieStore.get("token")?.value || (await refreshAccessToken());
};

const NOT_LOGGED_IN = "Vous devez être connecté.";

// ---------- Organisateur ----------

export async function listScanLinks(
  eventId: number,
): Promise<
  { error: false; links: ScanLink[] } | { error: true; message: string }
> {
  const token = await getToken();
  if (!token) return { error: true, message: NOT_LOGGED_IN };
  const response = await scanLinks.list({ eventId, token });
  if (!response.success) return { error: true, message: response.error };
  const body = response.data as Envelope<ScanLink[]>;
  return { error: false, links: Array.isArray(body?.data) ? body.data : [] };
}

export async function createScanLink(
  eventId: number,
  label: string,
): Promise<
  { error: false; link: ScanLink } | { error: true; message: string }
> {
  const name = label.trim();
  if (!name) return { error: true, message: "Donnez un nom à l'agent." };
  const token = await getToken();
  if (!token) return { error: true, message: NOT_LOGGED_IN };
  const response = await scanLinks.create({ eventId, label: name, token });
  if (!response.success) return { error: true, message: response.error };
  const body = response.data as Envelope<ScanLink>;
  if (!body?.data) return { error: true, message: "Réponse inattendue." };
  return { error: false, link: body.data };
}

export async function revokeScanLink(
  eventId: number,
  linkId: string,
): Promise<{ error: boolean; message: string }> {
  const token = await getToken();
  if (!token) return { error: true, message: NOT_LOGGED_IN };
  const response = await scanLinks.revoke({ eventId, linkId, token });
  if (!response.success) return { error: true, message: response.error };
  return { error: false, message: "Lien révoqué." };
}

// ---------- Agent (sans compte) ----------

export async function getScanLinkInfo(
  scanToken: string,
): Promise<
  { error: false; info: ScanLinkInfo } | { error: true; message: string }
> {
  const response = await scanLinks.info(scanToken);
  if (!response.success) return { error: true, message: response.error };
  const body = response.data as Envelope<ScanLinkInfo>;
  if (!body?.data) return { error: true, message: "Lien de scan invalide." };
  return { error: false, info: body.data };
}

export async function validateWithScanLink(
  scanToken: string,
  qrCode: string,
): Promise<ScanValidation> {
  const code = qrCode.trim();
  if (!code) return { error: true, message: "QR code vide." };
  const response = await scanLinks.validate(scanToken, code);
  if (!response.success) return { error: true, message: response.error };
  const body = response.data as Envelope<{
    holder: string | null;
    ticketType: string | null;
    number: string | null;
  }>;
  return {
    error: false,
    message: body?.message || "Entrée validée",
    holder: body?.data?.holder ?? null,
    ticketType: body?.data?.ticketType ?? null,
    number: body?.data?.number ?? null,
  };
}
