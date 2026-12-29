import React from "react";
import { describe, expect, it, vi } from "vitest";
import { click, render } from "@/tests/render";
import { SiteSettingsProvider } from "@/context/SiteSettingsContext";
import { DEFAULT_SETTINGS } from "@/lib/site-settings-defaults";
import InlineCheckout from "./InlineCheckout";

const openFedaPayCheckout = vi.hoisted(() =>
  vi.fn(() => new Promise(() => {})),
);
vi.mock("@/lib/fedapay-checkout", () => ({ openFedaPayCheckout }));
vi.mock("@/actions/payment", () => ({
  sendMobileMoneyPayment: vi.fn(),
  getPaymentStatus: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const findButton = (container, text) =>
  [...container.querySelectorAll("button")].find((button) =>
    button.textContent.includes(text),
  );

const withSettings = (changes) => (
  <SiteSettingsProvider settings={{ ...DEFAULT_SETTINGS, ...changes }}>
    <InlineCheckout prepare={vi.fn()} totalLabel="500 XOF" />
  </SiteSettingsProvider>
);

const operatorNames = (container) =>
  [...container.querySelectorAll('[role="radio"]')].map((b) => b.ariaLabel);

describe("moyens de paiement", () => {
  it("opérateur ou « Autre pays » coupé : il disparaît", async () => {
    const view = await render(
      withSettings({
        otherCountry: false,
        operators: { mtn: false, moov: true, celtiis: true },
      }),
    );
    expect(operatorNames(view.container)).toEqual(["Moov", "Celtiis"]);
    expect(findButton(view.container, "Autre pays")).toBeUndefined();
    await view.unmount();
  });

  it("tous les opérateurs coupés : « Autre pays » reste possible", async () => {
    const view = await render(
      withSettings({ operators: { mtn: false, moov: false, celtiis: false } }),
    );
    expect(view.container.textContent).toContain("indisponible");
    expect(view.container.querySelector("input")).toBeNull();
    expect(findButton(view.container, "Autre pays")).toBeTruthy();
    await view.unmount();
  });

  it("achats suspendus : aucun moyen de payer", async () => {
    const view = await render(withSettings({ purchases: false }));
    expect(view.container.textContent).toContain("suspendus");
    expect(view.container.querySelector("button")).toBeNull();
    await view.unmount();
  });

  it("la carte revient quand l'administrateur l'active", async () => {
    const view = await render(withSettings({ cardPayments: true }));
    expect(view.container.textContent).toContain("Carte bancaire");
    await view.unmount();
  });

  it("« Autre pays » réserve la commande puis ouvre la page FedaPay", async () => {
    const session = { paymentUrl: "https://pay.test", paymentTransactionId: 4 };
    const prepare = vi.fn(async () => session);
    const view = await render(
      <InlineCheckout prepare={prepare} totalLabel="500 XOF" />,
    );
    expect(view.container.textContent).not.toContain("Carte");

    await click(findButton(view.container, "Autre pays"));
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(openFedaPayCheckout).toHaveBeenCalledWith(
      session,
      expect.objectContaining({ container: expect.any(HTMLElement) }),
    );

    // Retour possible au formulaire Mobile Money du Bénin.
    await click(findButton(view.container, "Revenir au Mobile Money"));
    expect(findButton(view.container, "Payer 500 XOF")).toBeTruthy();
    await view.unmount();
  });

  it("commande invalide : reste sur le formulaire", async () => {
    openFedaPayCheckout.mockClear();
    const view = await render(
      <InlineCheckout prepare={async () => null} totalLabel="500 XOF" />,
    );
    await click(findButton(view.container, "Autre pays"));
    expect(openFedaPayCheckout).not.toHaveBeenCalled();
    expect(findButton(view.container, "Autre pays").disabled).toBe(false);
    await view.unmount();
  });
});
