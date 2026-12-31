"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import { refreshAccessToken } from "@/actions/auth/authActions";
import { paymentsFedapay, paymentsStripe } from "@/services/api";
import { SITE_SETTINGS_TAG } from "@/lib/site-settings";
import type { Refund, RefundStatus } from "@/actions/types/payement";

type StripeStatusResult = {
  success: boolean;
  message: string;
  isComplete?: boolean;
};

type StripeAccountLinkResult = {
  success: boolean;
  message: string;
  accountLinkUrl?: string;
};

type OrganizerBalanceResult = {
  success: boolean;
  message: string;
  balance?: number;
  reservedBalance?: number;
  availableBalance?: number;
  // Ventes bloquées jusqu'à la fin des événements, plus 24 h si activé.
  heldBalance?: number;
  nextReleaseAt?: string | null;
  /** Plus long délai après la fin, en heures, parmi ces ventes (0 ou 24). */
  holdHours?: number;
  currency?: string;
  updatedAt?: string | null;
};

type PayoutResult = {
  success: boolean;
  message: string;
  amount?: number;
};

const getToken = async (): Promise<string | null> => {
  const cookieStore = await cookies();
  return cookieStore.get("token")?.value || (await refreshAccessToken());
};

export async function getStripeOnboardingStatus(): Promise<StripeStatusResult> {
  const token = await getToken();

  if (!token) {
    return {
      success: false,
      message: "Votre session a expiré.",
    };
  }

  const response = await paymentsStripe.getStripeOnboardingStatus(token);

  if (!response.success) {
    return {
      success: false,
      message: response.error || "Impossible de vérifier le compte Stripe.",
    };
  }

  const payload = response.data as {
    message?: string;
    data?: {
      isComplete?: boolean;
      details_submitted?: boolean;
      charges_enabled?: boolean;
    };
  };

  return {
    success: true,
    message: payload.message || "Statut Stripe récupéré.",
    isComplete: Boolean(
      payload.data?.isComplete ||
      payload.data?.details_submitted ||
      payload.data?.charges_enabled,
    ),
  };
}

export async function createSellerAccountLink(): Promise<StripeAccountLinkResult> {
  const token = await getToken();

  if (!token) {
    return {
      success: false,
      message: "Votre session a expiré.",
    };
  }

  const response = await paymentsStripe.createSellerAccountLink(token);

  if (!response.success) {
    return {
      success: false,
      message: response.error || "Impossible de créer le lien Stripe.",
    };
  }

  const payload = response.data as {
    message?: string;
    data?: { accountLinkUrl?: string };
  };

  if (!payload.data?.accountLinkUrl) {
    return {
      success: false,
      message: "Le lien de configuration Stripe est indisponible.",
    };
  }

  return {
    success: true,
    message: payload.message || "Lien Stripe créé.",
    accountLinkUrl: payload.data.accountLinkUrl,
  };
}

export async function getOrganizerBalance(): Promise<OrganizerBalanceResult> {
  const token = await getToken();

  if (!token) {
    return {
      success: false,
      message: "Votre session a expiré.",
    };
  }

  const response = await paymentsFedapay.getOrganizerBalance(token);

  if (!response.success) {
    return {
      success: false,
      message: response.error || "Impossible de récupérer votre solde.",
    };
  }

  const payload = response.data as {
    message?: string;
    data?: {
      balance?: number;
      reservedBalance?: number;
      availableBalance?: number;
      heldBalance?: number;
      nextReleaseAt?: string | null;
      holdHours?: number;
      currency?: string;
      updatedAt?: string | null;
    };
  };

  return {
    success: true,
    message: payload.message || "Solde récupéré.",
    balance: Number(payload.data?.balance ?? 0),
    reservedBalance: Number(payload.data?.reservedBalance ?? 0),
    availableBalance: Number(payload.data?.availableBalance ?? 0),
    heldBalance: Number(payload.data?.heldBalance ?? 0),
    nextReleaseAt: payload.data?.nextReleaseAt ?? null,
    holdHours: payload.data?.holdHours,
    currency: payload.data?.currency || "XOF",
    updatedAt: payload.data?.updatedAt ?? null,
  };
}

export type MobileMoneyOperator = "mtn" | "moov" | "celtiis";

export type PaymentStatus = "PENDING" | "SUCCESS" | "FAILED";

/** Envoie la demande de paiement Mobile Money sur le téléphone de l'acheteur. */
export async function sendMobileMoneyPayment(
  transactionId: number | string,
  operator: MobileMoneyOperator,
  phone: string,
): Promise<{ success: boolean; message: string }> {
  const token = await getToken();

  if (!token) {
    return {
      success: false,
      message: "Votre session a expiré. Reconnectez-vous pour payer.",
    };
  }

  const response = await paymentsFedapay.sendMobileMoneyPayment({
    transactionId: String(transactionId),
    operator,
    phone,
    token,
  });

  if (!response.success) {
    return {
      success: false,
      message:
        response.error ||
        "La demande n'a pas pu être envoyée. Vérifiez le numéro et réessayez.",
    };
  }

  return { success: true, message: "Demande envoyée sur votre téléphone." };
}

/**
 * État d'un paiement en cours (les billets sont créés une fois approuvé).
 * `message` : motif de l'échec donné par l'opérateur, s'il est connu.
 */
export async function getPaymentStatus(
  transactionId: number | string,
  operator?: MobileMoneyOperator,
): Promise<{ success: boolean; status: PaymentStatus; message?: string }> {
  const token = await getToken();

  if (!token) {
    return {
      success: false,
      status: "PENDING",
      message: "Votre session a expiré.",
    };
  }

  const response = await paymentsFedapay.getPaymentStatus({
    transactionId: String(transactionId),
    operator,
    token,
  });

  if (!response.success) {
    return {
      success: false,
      status: "PENDING",
      message: response.error || "État du paiement indisponible.",
    };
  }

  const payload = response.data as {
    data?: { status?: string; message?: string };
  };
  const status = payload.data?.status;

  return {
    success: true,
    status: status === "SUCCESS" || status === "FAILED" ? status : "PENDING",
    message: payload.data?.message,
  };
}

/** Demande un retrait vers le numéro du profil, chez l'opérateur choisi. */
export async function requestPayout(
  amount: number,
  operator: MobileMoneyOperator,
): Promise<PayoutResult> {
  const token = await getToken();

  if (!token) {
    return {
      success: false,
      message: "Votre session a expiré.",
    };
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      success: false,
      message: "Le montant du retrait doit être supérieur à 0.",
    };
  }

  const response = await paymentsFedapay.requestPayout({
    amount,
    operator,
    token,
  });

  if (!response.success) {
    return {
      success: false,
      message: response.error || "Impossible d'effectuer ce retrait.",
    };
  }

  const payload = response.data as {
    message?: string;
    data?: { amount?: number };
  };

  return {
    success: true,
    message: payload.message || "Retrait effectué.",
    amount: Number(payload.data?.amount ?? amount),
  };
}

export async function getRefunds(status = "PENDING"): Promise<{
  success: boolean;
  message: string;
  refunds: Refund[];
}> {
  const token = await getToken();

  if (!token) {
    return { success: false, message: "Votre session a expiré.", refunds: [] };
  }

  const response = await paymentsFedapay.getRefunds(token, status);

  if (!response.success) {
    return {
      success: false,
      message: response.error || "Impossible de récupérer les remboursements.",
      refunds: [],
    };
  }

  const payload = response.data as { message?: string; data?: Refund[] };
  return {
    success: true,
    message: payload.message || "Remboursements récupérés.",
    refunds: Array.isArray(payload.data) ? payload.data : [],
  };
}

export async function getMyRefunds(): Promise<{
  success: boolean;
  message: string;
  refunds: Refund[];
}> {
  const token = await getToken();

  if (!token) {
    return { success: false, message: "Votre session a expiré.", refunds: [] };
  }

  const response = await paymentsFedapay.getMyRefunds(token);

  if (!response.success) {
    return {
      success: false,
      message: response.error || "Impossible de récupérer vos remboursements.",
      refunds: [],
    };
  }

  const payload = response.data as { message?: string; data?: Refund[] };
  return {
    success: true,
    message: payload.message || "Remboursements récupérés.",
    refunds: Array.isArray(payload.data) ? payload.data : [],
  };
}

export async function updateRefundStatus({
  id,
  status,
  providerRefundId,
}: {
  id: string;
  status: Exclude<RefundStatus, "PENDING">;
  providerRefundId?: string;
}): Promise<{ success: boolean; message: string; refund?: Refund }> {
  const token = await getToken();

  if (!token) {
    return { success: false, message: "Votre session a expiré." };
  }

  const response = await paymentsFedapay.updateRefundStatus({
    id,
    status,
    providerRefundId,
    token,
  });

  if (!response.success) {
    return {
      success: false,
      message: response.error || "Impossible de traiter ce remboursement.",
    };
  }

  const payload = response.data as { message?: string; data?: Refund };
  return {
    success: true,
    message: payload.message || "Remboursement mis à jour.",
    refund: payload.data,
  };
}

export type AdminSetting = {
  key: string;
  enabled: boolean;
  value: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
};

/** Tous les réglages du site (administrateurs). */
export async function getSiteSettingsList(): Promise<{
  success: boolean;
  message: string;
  settings?: AdminSetting[];
}> {
  const token = await getToken();
  if (!token) return { success: false, message: "Votre session a expiré." };

  const response = await paymentsFedapay.getSiteSettings(token);
  if (!response.success) return { success: false, message: response.error };
  const payload = response.data as { settings: AdminSetting[] };
  return { success: true, message: "", settings: payload.settings };
}

/** Enregistre un réglage, appliqué tout de suite sur le site. */
export async function updateSiteSetting(
  key: string,
  enabled: boolean,
  value?: string,
): Promise<{ success: boolean; message: string; setting?: AdminSetting }> {
  const token = await getToken();
  if (!token) return { success: false, message: "Votre session a expiré." };

  const response = await paymentsFedapay.updateSiteSetting(token, key, {
    enabled,
    value,
  });
  if (!response.success) return { success: false, message: response.error };
  updateTag(SITE_SETTINGS_TAG);
  const payload = response.data as { setting: AdminSetting };
  return {
    success: true,
    message: "Réglage enregistré.",
    setting: payload.setting,
  };
}
