import React from "react";
import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { click, render } from "@/tests/render";
import TicketPurchaseModal from "./index";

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
});
