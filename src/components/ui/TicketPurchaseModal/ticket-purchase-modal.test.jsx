import React from "react";
import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { change, click, render } from "@/tests/render";
import TicketPurchaseModal from "./index";

const mocks = vi.hoisted(() => ({ push: vi.fn(), createGuestOrder: vi.fn() }));

vi.mock("@/actions/guest", () => ({
  createGuestOrder: (...args) => mocks.createGuestOrder(...args),
  payGuestOrder: vi.fn(),
  getGuestPaymentStatus: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/events/6",
  useRouter: () => ({ push: mocks.push, replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...props }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  __esModule: true,
  default: (props) => <span data-alt={props.alt} />,
}));

vi.mock("@/actions/billetterie", () => ({ getTicketTypes: vi.fn() }));

const event = {
  id: 6,
  title: "Concert",
  paymentRequired: true,
  paymentPrice: 5000,
  currency: "XOF",
  ticketTypes: [],
};

const renderModal = (onConfirm) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TicketPurchaseModal
        isOpen
        onClose={() => {}}
        onConfirm={onConfirm}
        event={event}
      />
    </QueryClientProvider>,
  );

const findPayButton = () =>
  Array.from(document.body.querySelectorAll("button")).find((button) =>
    button.textContent.includes("Payer"),
  );

describe("TicketPurchaseModal", () => {
  it("n'autorise le paiement qu'après acceptation des conditions générales", async () => {
    const onConfirm = vi.fn();
    const { unmount } = await renderModal(onConfirm);

    expect(findPayButton().disabled).toBe(true);
    expect(
      document.body.querySelector('a[href="/legal/terms-of-use"]'),
    ).toBeTruthy();

    await click(document.getElementById("purchase-accept-terms"));
    expect(findPayButton().disabled).toBe(false);

    await click(findPayButton());
    expect(onConfirm).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ acceptTerms: true }),
    );

    await unmount();
  });

  it("n'affiche pas « Chargement des billets » pour un événement à prix unique de la liste", async () => {
    const { unmount } = await render(
      <QueryClientProvider client={new QueryClient()}>
        <TicketPurchaseModal
          isOpen
          onClose={() => {}}
          onConfirm={() => {}}
          // Carte de la liste : pas de ticketTypes, prix unique.
          event={{ ...event, ticketTypes: undefined, hasTicketTypes: false }}
        />
      </QueryClientProvider>,
    );

    expect(document.body.textContent).not.toContain("Chargement des billets");
    expect(findPayButton()).toBeTruthy();
    await unmount();
  });

  it("n'affiche pas « Gratuit » tant qu'aucun billet payant n'est choisi", async () => {
    const { unmount } = await render(
      <QueryClientProvider client={new QueryClient()}>
        <TicketPurchaseModal
          isOpen
          onClose={() => {}}
          onConfirm={() => {}}
          event={{
            ...event,
            ticketTypes: [
              {
                id: 1,
                name: "Balcon",
                price: 4000,
                remaining: 10,
                maxPerOrder: 10,
                quantity: 10,
              },
              {
                id: 2,
                name: "Orchestre",
                price: 8000,
                remaining: 10,
                maxPerOrder: 10,
                quantity: 10,
              },
            ],
          }}
        />
      </QueryClientProvider>,
    );

    expect(document.body.textContent).not.toContain("Gratuit");
    expect(document.body.textContent).toContain("0 XOF");
    await unmount();
  });
});

describe("TicketPurchaseModal sans compte", () => {
  const show = (extra) =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <TicketPurchaseModal
          isOpen
          guest
          onClose={() => {}}
          onConfirm={() => {}}
          event={{ ...event, ...extra }}
        />
      </QueryClientProvider>,
    );
  const button = (text) =>
    [...document.body.querySelectorAll("button")].find((node) =>
      node.textContent.includes(text),
    );
  const fill = async () => {
    await change(document.getElementById("guest-prenom"), "Awa");
    await change(document.getElementById("guest-nom"), "Dossou");
    await change(document.getElementById("guest-email"), "awa@x.test");
    await click(document.getElementById("purchase-accept-terms"));
  };

  it("événement gratuit : inscrit directement, sans passer par la fiche", async () => {
    const guest = { orderNumber: "GE-1", exp: "9", sig: "s" };
    mocks.createGuestOrder.mockResolvedValue({ success: true, guest });
    const { unmount } = await show({ paymentRequired: false });

    await click(button("Valider"));
    expect(document.body.textContent).toContain("Indiquez votre prénom.");
    expect(mocks.createGuestOrder).not.toHaveBeenCalled();

    await fill();
    await click(button("Valider"));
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

  it("événement payant : coordonnées, puis paiement", async () => {
    mocks.createGuestOrder.mockClear();
    const { unmount } = await show();
    await fill();
    expect(document.getElementById("momo-phone")).toBeNull();
    await click(button("Continuer vers le paiement"));
    expect(document.getElementById("momo-phone")).toBeTruthy();
    expect(document.body.textContent).toContain("Billets envoyés à awa@x.test");

    await click(button("Modifier"));
    expect(document.getElementById("guest-nom").value).toBe("Dossou");
    expect(mocks.createGuestOrder).not.toHaveBeenCalled();
    await unmount();
  });

  it("événement complet : réservation impossible", async () => {
    const { unmount } = await show({ capacity: 50, soldCount: 50 });
    expect(button("Événement complet").disabled).toBe(true);
    await unmount();
  });
});
