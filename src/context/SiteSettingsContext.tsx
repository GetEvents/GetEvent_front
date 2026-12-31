"use client";

import { createContext, useContext, type ReactNode } from "react";
import { OPERATORS } from "@/lib/benin-operators";
import {
  DEFAULT_SETTINGS,
  type SiteSettings,
} from "@/lib/site-settings-defaults";

const SiteSettingsContext = createContext<SiteSettings>(DEFAULT_SETTINGS);

/** Transmet aux composants les réglages lus par le layout. */
export function SiteSettingsProvider({
  settings,
  children,
}: {
  settings: SiteSettings;
  children: ReactNode;
}) {
  return (
    <SiteSettingsContext.Provider value={settings}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export const useSiteSettings = () => useContext(SiteSettingsContext);

/** Vrai si le paiement par carte est proposé sur le site. */
export const useCardPayments = () => useSiteSettings().cardPayments;

/** Moment du retrait, à compléter par « de l'événement ». */
export const usePayoutTiming = () =>
  useSiteSettings().payoutDelay ? "24 h après la fin" : "dès la fin";

/** Opérateurs Mobile Money du Bénin qui ne sont pas coupés. */
export const useAvailableOperators = () => {
  const { operators } = useSiteSettings();
  return OPERATORS.filter(({ id }) => operators[id]);
};
