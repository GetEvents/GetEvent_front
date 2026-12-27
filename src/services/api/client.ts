import { getClientForwardHeaders } from "@/lib/client-forwarding";
import { PUBLIC_API_URL, getServerApiUrl } from "@/lib/api-url";
/**
 * Client HTTP commun : URL de base, types partagés et apiRequest.
 * Les appels par domaine sont dans les fichiers voisins (auth, events…).
 */

// Côté serveur : API_INTERNAL_URL si elle est définie, sinon l'URL publique.
const getApiBaseUrl = () =>
  typeof window === "undefined" ? getServerApiUrl() : PUBLIC_API_URL;

export const API_BASE_URL = getApiBaseUrl();

// Helper pour les requêtes
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ApiRequestOptions {
  headers?: Record<string, string>;
  body?: unknown;
  fetchOptions?: RequestInit;
}
export type ApiResponse<T = unknown> =
  | {
      success: true;
      message?: string;
      data: T;
      error?: string;
    }
  | {
      success: false;
      message?: string;
      error: string;
      /** Code d'erreur métier renvoyé par l'API (ex. EMAIL_NOT_VERIFIED). */
      reason?: string;
      /** Code HTTP ; absent si le serveur n'a pas répondu. */
      status?: number;
      data?: T;
    };

// interface string {
//   token: string;
// }

export interface IdTokenParam {
  id: number;
  token: string;
}

export interface UnsubscribeParticipantParam extends IdTokenParam {
  eventId?: number;
  reason?: string;
}

export interface EventTokenParam {
  eventId: number;
  token: string;
  quantity?: number;
  items?: Array<{ ticketTypeId: number; quantity: number }>;
  attendees?: Array<{ name: string }>;
  acceptTerms?: boolean;
}

export interface QrCodeTokenParam {
  qrCode: string;
  eventId: number;
  token: string;
}

export interface FormTokenParam {
  formData: FormData;
  token: string;
}

export interface GetAllParams {
  page?: number;
  search?: string;
  location?: string;
  category?: string;
  filter?: string;
  pageSize?: number;
  upcoming?: boolean;
}
export interface NotificationParams {
  token: string;
  limit?: number;
  skip?: number;
}
export interface NotificationAction {
  notificationId: string | number;
  token: string;
}

export interface PaymentParam {
  eventid: number;
  token: string;
}

export interface PaginationParams {
  skip?: number;
  take?: number;
}

const NETWORK_ERROR_MESSAGE =
  "Connexion au serveur impossible. Vérifiez votre réseau puis réessayez.";

export const apiRequest = async <T = unknown>(
  method: HttpMethod,
  endpoint: string,
  options: ApiRequestOptions = {},
): Promise<ApiResponse<T>> => {
  const url = `${API_BASE_URL}/api${endpoint}`;

  // IP du visiteur pour la limitation des appels (appels côté serveur).
  const forwarded = await getClientForwardHeaders();
  const headers =
    options.body instanceof FormData
      ? {
          ...forwarded,
          ...options.headers,
        }
      : {
          "Content-Type": "application/json",
          ...forwarded,
          ...options.headers,
        };

  try {
    const response = await fetch(url, {
      method,
      headers,
      credentials: "include",
      body:
        options.body instanceof FormData
          ? options.body
          : options.body
            ? JSON.stringify(options.body)
            : undefined,
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        status: response.status,
        error:
          data.message ||
          "Une erreur est survenue. Veuillez réessayer dans quelques instants.",
        ...(typeof data.reason === "string" ? { reason: data.reason } : {}),
      };
    }

    return { success: true, data };
  } catch {
    // Réseau coupé, serveur injoignable ou réponse illisible : jamais le
    // message technique du navigateur (« fetch failed », « Unexpected token »).
    return {
      success: false,
      error: NETWORK_ERROR_MESSAGE,
    };
  }
};

// =====================================================
