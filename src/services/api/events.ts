import { API_BASE_URL, apiRequest } from "./client";
import type { IdTokenParam, FormTokenParam, GetAllParams } from "./client";
import { getClientForwardHeaders } from "@/lib/client-forwarding";

// EVENTS API
// =====================================================

export const events = {
  /**
   * Créer un événement
   * @param {FormData} formData - FormData avec title, description, date, location, price, photo
   */
  create: async ({ formData, token }: FormTokenParam) => {
    const url = `${API_BASE_URL}/api/events/createEvent`;

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          ...(await getClientForwardHeaders()),
          Authorization: `Bearer ${token}`,
        },
        body: formData,
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Erreur création");
      }

      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Erreur inconnue",
      };
    }
  },

  /**
   * Mettre à jour un événement
   * @param {FormData} formData
   */
  update: async ({ formData, token }: FormTokenParam) => {
    const url = `${API_BASE_URL}/api/events/editEvent`;
    try {
      const response = await fetch(url, {
        method: "PATCH",
        headers: {
          ...(await getClientForwardHeaders()),
          Authorization: `Bearer ${token}`,
        },
        body: formData,
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Erreur mise à jour");
      }

      return {
        success: true,
        data,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Erreur inconnue",
      };
    }
  },

  /**
   * Supprimer un événement
   * @param {number} id
   */
  delete: async ({ id, token }: IdTokenParam) => {
    return apiRequest("DELETE", `/events/deleteEvent?id=${id}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  },

  /** Annuler un événement : les participants sont remboursés. */
  cancel: async ({ id, token }: IdTokenParam) => {
    return apiRequest("POST", `/events/cancelEvent?id=${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /** Masquer ou réafficher un événement (son organisateur ou un ADMIN). */
  setVisibility: async ({
    id,
    hidden,
    token,
  }: IdTokenParam & { hidden: boolean }) => {
    return apiRequest("PATCH", `/events/${id}/visibility`, {
      headers: { Authorization: `Bearer ${token}` },
      body: { hidden },
    });
  },

  /** Supprime ou rétablit le délai de 24 h avant retrait d'un événement (ADMIN). */
  setPayoutException: async ({
    id,
    allowed,
    token,
  }: IdTokenParam & { allowed: boolean }) => {
    return apiRequest("PATCH", `/admin/events/${id}/payout-delay`, {
      headers: { Authorization: `Bearer ${token}` },
      body: { allowed },
    });
  },

  /** Tous les événements, masqués compris (ADMIN). */
  getAllForAdmin: async ({
    search = "",
    page = 1,
    token,
  }: {
    search?: string;
    page?: number;
    token: string;
  }) => {
    const query = new URLSearchParams({ search, page: String(page) });
    return apiRequest("GET", `/admin/events?${query.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Récupérer tous les événements
   * @param {Object} params - { skip, take, search }
   */
  getAll: async (params: GetAllParams = {}) => {
    const queryString = new URLSearchParams();

    if (params.page !== undefined) {
      queryString.set("page", params.page.toString());
    }

    if (params.search) {
      queryString.set("search", params.search);
    }

    if (params.location) queryString.set("location", params.location);
    if (params.category) queryString.set("category", params.category);
    if (params.filter) queryString.set("filter", params.filter);
    if (params.pageSize)
      queryString.set("pageSize", params.pageSize.toString());
    if (params.upcoming) queryString.set("upcoming", "true");

    return apiRequest("GET", `/events/getAllEvent?${queryString.toString()}`);
  },

  /**
   * Récupérer les détails d'un événement
   * @param {number} id
   */
  getById: async ({ id, token }: { id: number; token?: string | null }) => {
    return apiRequest("GET", `/events/getEventById?id=${id}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  },

  /**
   * Récupérer mes événements créés
   */
  getMyCreated: async (token: string) => {
    return apiRequest("GET", "/events/getEventByUser", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  },

  /**
   * Récupérer les événements auxquels je suis inscrit
   */
  getMyRegistered: async (token: string) => {
    return apiRequest("GET", "/events/my/registered", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  },

  /**
   * Récupérer mes statistiques d'événements
   */
  getMyStats: async (token: string) => {
    return apiRequest("GET", "/events/my/stats", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  },
};

// =====================================================
