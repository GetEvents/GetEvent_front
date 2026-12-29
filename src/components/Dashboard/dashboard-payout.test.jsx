import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { change, click, render, submit } from "@/tests/render";
import { NotificationProvider } from "@/components/Notification/NotificationProvider";
import { AuthContext } from "@/context/AuthContext";
import { eventKeys } from "@/hooks/useEvents";
import { paymentKeys } from "@/hooks/usePayout";
import { SiteSettingsProvider } from "@/context/SiteSettingsContext";
import { DEFAULT_SETTINGS } from "@/lib/site-settings-defaults";
import Dashboard from "./index";

const mocks = vi.hoisted(() => ({ requestPayout: vi.fn() }));

const BALANCE = {
  success: true,
  balance: 20000,
  reservedBalance: 0,
  heldBalance: 0,
  availableBalance: 20000,
  currency: "XOF",
};

vi.mock("@/actions/payment", () => ({
  requestPayout: (...args) => mocks.requestPayout(...args),
  getOrganizerBalance: vi.fn(async () => BALANCE),
  getRefunds: vi.fn(async () => ({ success: true, refunds: [] })),
  updateRefundStatus: vi.fn(),
  getSiteSettingsList: vi.fn(),
  updateSiteSetting: vi.fn(),
}));
// Actions serveur : elles ne se chargent pas dans le navigateur de test.
vi.mock("@/actions/event", () => ({
  addEvent: vi.fn(),
  cancelEvent: vi.fn(),
  deleteEvent: vi.fn(),
  editEvent: vi.fn(),
  getAllEvent: vi.fn(),
  getEventById: vi.fn(),
  getEventByUser: vi.fn(),
  joinEvent: vi.fn(),
  leaveEvent: vi.fn(),
}));
vi.mock("@/actions/participant", () => ({
  addParticipantWithPayment: vi.fn(),
  delectParticipant: vi.fn(),
  getAllParticipantByUser: vi.fn(),
  getParticipantByEventId: vi.fn(),
  getOrganizerParticipants: vi.fn(),
  getParticipantId: vi.fn(),
  isRegistered: vi.fn(),
  unsubscribeParticipant: vi.fn(),
  validateTicketQrCode: vi.fn(),
}));
vi.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, className }) => (
    <a href={String(href)} className={className}>
      {children}
    </a>
  ),
}));
vi.mock("next/dynamic", () => ({
  __esModule: true,
  default: () => () => null,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(),
}));

const renderDashboard = (
  numero = "+2290145255282",
  settings = DEFAULT_SETTINGS,
) => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(eventKeys.mine(), { events: [] });
  client.setQueryData(paymentKeys.balance(), BALANCE);
  client.setQueryData(paymentKeys.refunds("PENDING"), {
    success: true,
    refunds: [],
  });
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider
        value={{
          user: {
            id: 4,
            prenom: "Marc",
            nom: "O",
            numero,
            role: "ORGANISATEUR",
          },
          isAuthenticated: true,
          loading: false,
        }}
      >
        <NotificationProvider>
          <SiteSettingsProvider settings={settings}>
            <Dashboard />
          </SiteSettingsProvider>
        </NotificationProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
};

const chooseOperator = (container, operator) =>
  click(container.querySelector(`input[type="radio"][value="${operator}"]`));

const requestAmount = async (container, amount) => {
  const input = container.querySelector(
    'input[placeholder="Montant à retirer"]',
  );
  await change(input, String(amount));
  await submit(input.form);
};

/** Textes affichés par le composant de notification. */
const toasts = (container) =>
  Array.from(container.querySelectorAll('[role="status"][aria-live]')).map(
    (node) => node.textContent,
  );

describe("demande de retrait : messages en notification", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    [false, "Le retrait n'a pas pu être effectué."],
    [true, "Virement effectué avec succès"],
  ])(
    "affiche la réponse (succès : %s) une seule fois",
    async (success, message) => {
      mocks.requestPayout.mockResolvedValue({ success, message });
      const { container, unmount } = await renderDashboard();

      await chooseOperator(container, "moov");
      await requestAmount(container, 5000);

      await vi.waitFor(() => expect(toasts(container)).toEqual([message]));
      expect(container.textContent.split(message)).toHaveLength(2);
      await unmount();
    },
  );

  it("retraits suspendus : pas de formulaire, un message clair", async () => {
    const { container, unmount } = await renderDashboard(undefined, {
      ...DEFAULT_SETTINGS,
      payouts: false,
    });
    expect(container.textContent).toContain(
      "retraits sont momentanément suspendus",
    );
    expect(
      container.querySelector('input[placeholder="Montant à retirer"]'),
    ).toBeNull();
    await unmount();
  });

  it("opérateur coupé : absent des choix de retrait", async () => {
    const { container, unmount } = await renderDashboard(undefined, {
      ...DEFAULT_SETTINGS,
      operators: { mtn: false, moov: true, celtiis: true },
    });
    const values = [
      ...container.querySelectorAll('input[name="payout-operator"]'),
    ].map((input) => input.value);
    expect(values).toEqual(["moov", "celtiis"]);
    await unmount();
  });

  it("montre le numéro du profil sans permettre de le modifier", async () => {
    mocks.requestPayout.mockResolvedValue({ success: true, message: "ok" });
    const { container, unmount } = await renderDashboard();

    expect(container.textContent).toContain("+229 01 45 25 52 82");
    const amount = container.querySelector(
      'input[placeholder="Montant à retirer"]',
    );
    expect([
      ...amount.form.querySelectorAll('input:not([type="radio"])'),
    ]).toEqual([amount]);

    // Opérateur obligatoire.
    await requestAmount(container, 5000);
    expect(toasts(container)[0]).toContain("Choisissez l'opérateur");
    expect(mocks.requestPayout).not.toHaveBeenCalled();

    // Numéro Moov, MTN choisi : conseil seulement.
    await chooseOperator(container, "mtn");
    expect(container.textContent).toContain("semble être un numéro Moov");
    await requestAmount(container, 5000);
    await vi.waitFor(() =>
      expect(mocks.requestPayout).toHaveBeenCalledWith(5000, "mtn"),
    );
    await unmount();
  });

  it("demande d'ajouter un numéro si le profil n'en a pas", async () => {
    const { container, unmount } = await renderDashboard(null);

    expect(container.textContent).toContain("Ajoutez votre numéro");
    expect(container.querySelector('input[type="radio"]')).toBeNull();
    await unmount();
  });

  it("signale un montant trop élevé sans appeler l'API", async () => {
    const { container, unmount } = await renderDashboard();

    await chooseOperator(container, "moov");
    await requestAmount(container, 50000);

    expect(toasts(container)).toEqual([
      "Le solde disponible est insuffisant pour ce retrait.",
    ]);
    expect(mocks.requestPayout).not.toHaveBeenCalled();
    await unmount();
  });
});
