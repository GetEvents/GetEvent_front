// Lecture des réglages du site côté serveur, gardés en mémoire une minute ;
// un changement depuis la page admin est visible tout de suite (updateTag).
import { cache } from "react";
import { getServerApiUrl } from "@/lib/api-url";
import {
  DEFAULT_SETTINGS,
  type SiteSettings,
} from "@/lib/site-settings-defaults";

export const SITE_SETTINGS_TAG = "site-settings";

/** API lente ou injoignable : réglages par défaut. */
export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  try {
    const response = await fetch(`${getServerApiUrl()}/api/settings`, {
      next: { revalidate: 60, tags: [SITE_SETTINGS_TAG] },
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) return DEFAULT_SETTINGS;
    const payload = await response.json();
    return { ...DEFAULT_SETTINGS, ...payload?.settings };
  } catch {
    return DEFAULT_SETTINGS;
  }
});
