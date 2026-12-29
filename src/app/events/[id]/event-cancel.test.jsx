import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { click, render } from "@/tests/render";
import EventActions from "./EventActions";

const mocks = vi.hoisted(() => ({
  cancel: vi.fn(),
  visibility: vi.fn(),
  notify: vi.fn(),
  idle: () => ({ isPending: false, mutate: () => {} }),
}));

vi.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...props }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/hooks/useEvents", () => ({
  useCancelEvent: () => ({ isPending: false, mutate: mocks.cancel }),
  useDeleteEvent: mocks.idle,
  useEventVisibility: () => ({ isPending: false, mutate: mocks.visibility }),
  useJoinEvent: mocks.idle,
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
  default: () => null,
}));
vi.mock("@/components/Notification/NotificationProvider", () => ({
  useNotification: () => ({ notify: mocks.notify }),
}));

const show = (event, isOwner = true) =>
  render(
    <EventActions
      eventId={6}
      eventTitle="Concert"
      isOwner={isOwner}
      isRegistered={false}
      paymentRequired
      isExpired={false}
      isFull={false}
      event={event}
    />,
  );
const button = (container, text) =>
  [...container.querySelectorAll("button")].find((node) =>
    node.textContent.includes(text),
  );

describe("annulation d'un événement", () => {
  beforeEach(() => vi.clearAllMocks());

  it("propose d'annuler, pas de supprimer, quand des billets existent", async () => {
    const { container, unmount } = await show({
      tickets: [{ status: "VALID" }],
    });
    expect(button(container, "Supprimer")).toBeUndefined();

    await click(button(container, "Annuler l'événement"));
    expect(document.body.textContent).toContain("remboursés à 100 %");
    expect(mocks.cancel).not.toHaveBeenCalled();

    await click(button(document.body, "Confirmer l'annulation"));
    expect(mocks.cancel).toHaveBeenCalledWith(6, expect.any(Object));
    await unmount();
  });

  it("garde la suppression sans billet", async () => {
    const { container, unmount } = await show({
      tickets: [{ status: "CANCELLED" }],
    });
    expect(button(container, "Supprimer")).toBeTruthy();
    await unmount();
  });

  it("n'affiche plus la vente après l'annulation", async () => {
    const { container, unmount } = await show(
      { cancelledAt: "2026-12-28T10:00:00Z", paymentPrice: 5000 },
      false,
    );
    expect(container.textContent).toContain("a annulé cet événement");
    expect(container.querySelector("button")).toBeNull();
    await unmount();
  });
});

describe("affichage d'un événement", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    [null, "Masquer l'événement", true],
    ["2026-12-29", "Réafficher l'événement", false],
  ])("hiddenAt=%s : « %s »", async (hiddenAt, label, hidden) => {
    const { container, unmount } = await show({ hiddenAt });
    await click(button(container, label));
    expect(mocks.visibility.mock.calls[0][0]).toEqual({ eventId: 6, hidden });
    await unmount();
  });

  it("l'organisateur ne réaffiche pas ce que GetEvent a masqué", async () => {
    const { container, unmount } = await show({
      hiddenAt: "2026-12-29",
      hiddenByAdmin: true,
    });
    expect(button(container, "Réafficher").disabled).toBe(true);
    await unmount();
  });
});
