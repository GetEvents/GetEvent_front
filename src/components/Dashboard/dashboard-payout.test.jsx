import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { change, click, render, submit } from "@/tests/render";
import { NotificationProvider } from "@/components/Notification/NotificationProvider";
import { AuthContext } from "@/context/AuthContext";
import { eventKeys } from "@/hooks/useEvents";
import { participantKeys } from "@/hooks/useParticipants";
import { paymentKeys } from "@/hooks/usePayout";
import { SiteSettingsProvider } from "@/context/SiteSettingsContext";
import { DEFAULT_SETTINGS } from "@/lib/site-settings-defaults";
import Dashboard from "./index";

const mocks = vi.hoisted(() => ({
  requestPayout: vi.fn(),
  setVisibility: vi.fn(),
  adminEvents: vi.fn(),
  setPayoutException: vi.fn(),
  myEvents: vi.fn(),
}));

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
  getEventByUser: () => mocks.myEvents(),
  joinEvent: vi.fn(),
  leaveEvent: vi.fn(),
  setEventVisibility: (...args) => mocks.setVisibility(...args),
  getAdminEvents: (...args) => mocks.adminEvents(...args),
  setPayoutException: (...args) => mocks.setPayoutException(...args),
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
  { role = "ORGANISATEUR", events = [] } = {},
) => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(eventKeys.mine(), { events });
  client.setQueryData(participantKeys.organizer(), []);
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
            role,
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

describe("affichage des événements", () => {
  const event = {
    id: 6,
    title: "Concert",
    startDate: "2099-01-01",
    capacity: 10,
    hiddenAt: null,
    hiddenByAdmin: false,
  };
  const table = (container) => container.querySelector("table");
  const byLabel = (container, label) =>
    container.querySelector(`button[aria-label^="${label}"]`);

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.setVisibility.mockResolvedValue({ error: false, message: "Fait." });
  });

  it.each([
    [null, "publié", "Masquer", true],
    ["2026-12-29", "masqué", "Réafficher", false],
  ])(
    "organisateur, hiddenAt=%s : statut « %s », bouton « %s »",
    async (hiddenAt, status, label, hidden) => {
      const { container, unmount } = await renderDashboard(
        undefined,
        undefined,
        { events: [{ ...event, hiddenAt }] },
      );
      expect(table(container).textContent).toContain(status);
      expect(container.textContent).not.toContain("Remboursements");

      await click(byLabel(container, `${label} Concert`));
      await vi.waitFor(() =>
        expect(mocks.setVisibility).toHaveBeenCalledWith(6, hidden),
      );
      await vi.waitFor(() =>
        expect(toasts(container).join()).toContain("Fait."),
      );
      await unmount();
    },
  );

  it.each([
    ["un refus", () => ({ error: true, message: "Refusé." }), "Refusé."],
    [
      "une panne",
      () => Promise.reject(new Error("panne")),
      "L'affichage n'a pas pu être changé.",
    ],
  ])(
    "change le statut dès le clic et revient en arrière après %s",
    async (_cas, respond, message) => {
      let answer;
      mocks.setVisibility.mockImplementation(
        () =>
          new Promise((resolve) => {
            answer = () => resolve(respond());
          }),
      );
      const events = [event, { ...event, id: 7, title: "Atelier" }];
      mocks.myEvents.mockResolvedValue(events);
      const { container, unmount } = await renderDashboard(
        undefined,
        undefined,
        { events },
      );
      await click(byLabel(container, "Masquer Concert"));
      // Le serveur n'a pas encore répondu.
      await vi.waitFor(() =>
        expect(byLabel(container, "Réafficher Concert").disabled).toBe(true),
      );
      expect(table(container).textContent).toContain("masqué");
      expect(byLabel(container, "Masquer Atelier").disabled).toBe(false);
      expect(toasts(container)).toEqual([]);

      await vi.waitFor(() => expect(answer).toBeTruthy());
      answer();
      await vi.waitFor(() =>
        expect(byLabel(container, "Masquer Concert").disabled).toBe(false),
      );
      expect(table(container).textContent).not.toContain("masqué");
      await vi.waitFor(() => expect(container.textContent).toContain(message));
      await unmount();
    },
  );

  it("bloque le bouton si GetEvent a masqué l'événement", async () => {
    const { container, unmount } = await renderDashboard(undefined, undefined, {
      events: [{ ...event, hiddenAt: "2026-12-29", hiddenByAdmin: true }],
    });
    expect(byLabel(container, "GetEvent a masqué").disabled).toBe(true);
    await unmount();
  });

  it("admin : cherche et masque l'événement d'un organisateur", async () => {
    mocks.adminEvents.mockResolvedValue({
      success: true,
      message: "",
      events: [
        {
          ...event,
          organisateur: { prenom: "Awa", nom: "D", email: "awa@x.test" },
        },
      ],
      page: 1,
      totalPages: 2,
    });
    const { container, unmount } = await renderDashboard(undefined, undefined, {
      role: "ADMIN",
    });
    await click(
      [...container.querySelectorAll('[role="tab"]')].find((tab) =>
        tab.textContent.includes("Événements"),
      ),
    );
    await vi.waitFor(() => expect(container.textContent).toContain("Awa D"));

    const input = container.querySelector('form[role="search"] input');
    await change(input, " jazz ");
    await submit(input.form);
    await vi.waitFor(() =>
      expect(mocks.adminEvents).toHaveBeenLastCalledWith({
        search: "jazz",
        page: 1,
      }),
    );
    await vi.waitFor(() =>
      expect(byLabel(container, "Masquer Concert").disabled).toBe(false),
    );
    await click(byLabel(container, "Masquer Concert"));
    await vi.waitFor(() =>
      expect(mocks.setVisibility).toHaveBeenCalledWith(6, true),
    );
    await unmount();
  });

  it("admin : supprime les 24 h pour un seul événement", async () => {
    const list = (payoutException) => ({
      success: true,
      message: "",
      events: [{ ...event, payoutException }],
      page: 1,
      totalPages: 1,
    });
    mocks.adminEvents.mockResolvedValue(list(null));
    mocks.setPayoutException.mockResolvedValue({ error: false, message: "OK" });
    const { container, unmount } = await renderDashboard(undefined, undefined, {
      role: "ADMIN",
    });
    await click(
      [...container.querySelectorAll('[role="tab"]')].find((tab) =>
        tab.textContent.includes("Événements"),
      ),
    );
    const label = "Supprimer les 24 h pour Concert";
    await vi.waitFor(() => expect(byLabel(container, label)).toBeTruthy());

    mocks.adminEvents.mockResolvedValue(
      list({
        createdAt: "2026-12-31T10:00:00Z",
        createdBy: { prenom: "Awa", nom: "D" },
      }),
    );
    await click(byLabel(container, label));
    expect(mocks.setPayoutException).toHaveBeenCalledWith(6, true);
    await vi.waitFor(() =>
      expect(container.textContent).toContain(
        "Retrait dès la fin, accordé par Awa D le 31 déc. 2026",
      ),
    );
    expect(byLabel(container, "Remettre les 24 h pour Concert")).toBeTruthy();
    await unmount();
  });
});
