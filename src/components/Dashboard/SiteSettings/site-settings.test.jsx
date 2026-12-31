import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { change, click, render, submit } from "@/tests/render";
import { NotificationProvider } from "@/components/Notification/NotificationProvider";
import SiteSettings from "./index";

const mocks = vi.hoisted(() => ({ list: vi.fn(), update: vi.fn() }));
vi.mock("@/actions/payment", () => ({
  getSiteSettingsList: () => mocks.list(),
  updateSiteSetting: (...args) => mocks.update(...args),
}));

const KEYS = [
  "purchases",
  "payouts",
  "payout_delay",
  "card_payments",
  "other_country",
  "operator_mtn",
  "operator_moov",
  "operator_celtiis",
  "announcement",
];
const makeSetting = (key, changes) => ({
  key,
  enabled: !["card_payments", "announcement"].includes(key),
  value: null,
  updatedAt: null,
  updatedBy: null,
  ...changes,
});

const renderSettings = async () => {
  const view = await render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <NotificationProvider>
        <SiteSettings />
      </NotificationProvider>
    </QueryClientProvider>,
  );
  await vi.waitFor(() =>
    expect(view.container.querySelector("textarea")).toBeTruthy(),
  );
  return view;
};

const findSwitch = (container, key) =>
  container.querySelector(`[aria-labelledby="setting-${key}"]`);

describe("réglages du site (admin)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.list.mockResolvedValue({
      success: true,
      settings: KEYS.map((key) => makeSetting(key)),
    });
    mocks.update.mockImplementation(async (key, enabled, value) => ({
      success: true,
      message: "Réglage enregistré.",
      setting: makeSetting(key, {
        enabled,
        value: value ?? null,
        updatedAt: "2026-12-29T10:00:00.000Z",
        updatedBy: "Awa Test",
      }),
    }));
  });

  it("suspend les achats sans toucher aux autres réglages", async () => {
    const { container, unmount } = await renderSettings();
    expect(container.querySelectorAll('[role="switch"]')).toHaveLength(8);

    await click(findSwitch(container, "purchases"));
    expect(mocks.update).toHaveBeenCalledWith("purchases", false, undefined);
    await vi.waitFor(() =>
      expect(findSwitch(container, "purchases").ariaChecked).toBe("false"),
    );
    expect(findSwitch(container, "payouts").ariaChecked).toBe("true");
    expect(container.textContent).toContain("par Awa Test");
    await unmount();
  });

  it("échec : le bouton garde l'état enregistré", async () => {
    mocks.update.mockResolvedValue({ success: false, message: "Refusé" });
    const { container, unmount } = await renderSettings();
    await click(findSwitch(container, "operator_mtn"));
    await vi.waitFor(() => expect(container.textContent).toContain("Refusé"));
    expect(findSwitch(container, "operator_mtn").ariaChecked).toBe("true");
    await unmount();
  });

  it("affiche puis masque le message d'information", async () => {
    const { container, unmount } = await renderSettings();
    const textarea = container.querySelector("textarea");
    await change(textarea, "Maintenance ce soir");
    await submit(textarea.form);
    expect(mocks.update).toHaveBeenCalledWith(
      "announcement",
      true,
      "Maintenance ce soir",
    );
    const findHide = () =>
      [...container.querySelectorAll("button")].find(
        (button) => button.textContent === "Masquer",
      );
    await vi.waitFor(() => expect(findHide()).toBeTruthy());
    await click(findHide());
    expect(mocks.update).toHaveBeenLastCalledWith(
      "announcement",
      false,
      "Maintenance ce soir",
    );
    await unmount();
  });
});
