import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { change, click, render, submit } from "@/tests/render";
import EventActions from "./EventActions";

const mocks = vi.hoisted(() => ({
  createGuestOrder: vi.fn(),
  push: vi.fn(),
  join: vi.fn(),
  idle: () => ({ isPending: false, mutate: () => {} }),
}));

vi.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children }) => <a href={href}>{children}</a>,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: vi.fn() }),
}));
vi.mock("@/actions/guest", () => ({
  createGuestOrder: (...args) => mocks.createGuestOrder(...args),
}));
vi.mock("@/hooks/useEvents", () => ({
  useCancelEvent: mocks.idle,
  useDeleteEvent: mocks.idle,
  useEventVisibility: mocks.idle,
  useJoinEvent: () => ({ isPending: false, mutate: mocks.join }),
  useLeaveEvent: mocks.idle,
}));
vi.mock("@/hooks/usePaymentCheckout", () => ({
  usePaymentCheckout: () => ({ startPayment: vi.fn(), paymentModal: null }),
}));
vi.mock("@/components/ui/TicketPurchaseModal", () => ({
  __esModule: true,
  default: () => null,
}));
vi.mock("@/components/ui/PaymentCheckoutModal/InlineCheckout", () => ({
  __esModule: true,
  default: ({ prepare }) => (
    <button type="button" onClick={() => prepare()}>
      Payer maintenant
    </button>
  ),
}));
vi.mock("@/components/Notification/NotificationProvider", () => ({
  useNotification: () => ({ notify: vi.fn() }),
}));

const show = (props = {}) =>
  render(
    <EventActions
      eventId={6}
      eventTitle="Concert"
      isOwner={false}
      isRegistered={false}
      isAuthenticated={false}
      paymentRequired={false}
      isExpired={false}
      isFull={false}
      event={{}}
      {...props}
    />,
  );
const button = (node, text) =>
  [...node.querySelectorAll("button")].find((b) =>
    b.textContent.includes(text),
  );
const dialog = () => document.querySelector("dialog");
const fill = async () => {
  await change(document.getElementById("guest-prenom"), "Awa");
  await change(document.getElementById("guest-nom"), "Dossou");
  await change(document.getElementById("guest-email"), "awa@x.test");
  await click(document.getElementById("direct-accept-terms"));
};

describe("réservation sans compte", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    HTMLDialogElement.prototype.showModal = function open() {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close() {
      this.open = false;
    };
  });

  it("demande les coordonnées au clic sur « Réserver gratuitement »", async () => {
    const guest = { orderNumber: "GE-1", exp: "9", sig: "s" };
    mocks.createGuestOrder.mockResolvedValue({ success: true, guest });
    const { container, unmount } = await show();
    expect(document.getElementById("guest-email")).toBeNull();

    await click(button(container, "Réserver gratuitement"));
    expect(dialog().open).toBe(true);

    await submit(dialog().querySelector("form"));
    expect(dialog().textContent).toContain("Indiquez votre prénom.");
    expect(mocks.createGuestOrder).not.toHaveBeenCalled();

    await fill();
    await submit(dialog().querySelector("form"));
    expect(mocks.createGuestOrder).toHaveBeenCalledWith(
      6,
      1,
      expect.objectContaining({ acceptTerms: true }),
      { prenom: "Awa", nom: "Dossou", email: "awa@x.test" },
    );
    await vi.waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith("/orders/GE-1?exp=9&sig=s"),
    );
    await unmount();
  });

  it("billet payant : coordonnées, puis paiement dans la même fenêtre", async () => {
    mocks.createGuestOrder.mockResolvedValue({
      success: false,
      accountExists: true,
      message: "Compte existant",
    });
    const { container, unmount } = await show({
      paymentRequired: true,
      event: { paymentPrice: 2000 },
    });
    expect(button(container, "Payer maintenant")).toBeUndefined();
    await click(button(container, "Réserver"));
    await fill();
    await submit(dialog().querySelector("form"));
    expect(dialog().textContent).toContain("Billets envoyés à awa@x.test");
    expect(mocks.createGuestOrder).not.toHaveBeenCalled();

    // Adresse déjà liée à un compte : retour au formulaire, saisie gardée.
    await click(button(dialog(), "Payer maintenant"));
    await vi.waitFor(() =>
      expect(dialog().textContent).toContain("Un compte existe déjà"),
    );
    expect(document.getElementById("guest-nom").value).toBe("Dossou");

    await click(dialog().querySelector('[aria-label="Fermer"]'));
    expect(dialog().open).toBe(false);
    await unmount();
  });

  it("personne connectée : pas de fenêtre", async () => {
    const { container, unmount } = await show({ isAuthenticated: true });
    await click(document.getElementById("direct-accept-terms"));
    await click(button(container, "Réserver gratuitement"));
    expect(dialog()).toBeNull();
    expect(mocks.join).toHaveBeenCalled();
    await unmount();
  });
});
