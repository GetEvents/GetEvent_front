import { removePushSubscriptionAction } from "@/actions/notification";

/**
 * Appareil partagé : retire ce qui appartient au compte avant la déconnexion
 * (billets gardés hors ligne, notifications push). Ne bloque jamais.
 */
export async function clearDeviceData(): Promise<void> {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("ge_offline_tickets_")) localStorage.removeItem(key);
    }
  } catch {
    // Stockage indisponible : rien n'y a été gardé.
  }
  try {
    if (!("serviceWorker" in navigator)) return;
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager?.getSubscription();
    if (!subscription) return;
    // Désabonné d'abord sur l'appareil : effectif même si l'API échoue.
    await subscription.unsubscribe();
    await removePushSubscriptionAction(subscription.endpoint);
  } catch {
    // La déconnexion continue.
  }
}
