import React from "react";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { change, click, render, submit } from "@/tests/render";
import { formatPhone, phoneDigits } from "@/lib/benin-operators";
import MobileMoneyForm from "./MobileMoneyForm";

const mocks = vi.hoisted(() => ({
  sendMobileMoneyPayment: vi.fn(),
  getPaymentStatus: vi.fn(),
  payGuestOrder: vi.fn(),
}));

vi.mock("@/actions/guest", () => ({
  payGuestOrder: (...args) => mocks.payGuestOrder(...args),
  getGuestPaymentStatus: vi.fn(),
}));

vi.mock("@/actions/payment", () => ({
  sendMobileMoneyPayment: (...args) => mocks.sendMobileMoneyPayment(...args),
  getPaymentStatus: (...args) => mocks.getPaymentStatus(...args),
}));

const renderForm = (props = {}) =>
  render(
    <MobileMoneyForm
      transactionId={42}
      totalLabel="50 000 XOF"
      onPaid={vi.fn()}
      onRestart={vi.fn()}
      {...props}
    />,
  );

const operator = (container, label) =>
  [...container.querySelectorAll('[role="radio"]')].find(
    (button) => button.getAttribute("aria-label") === label,
  );

describe("numéro Mobile Money", () => {
  it("garde 10 chiffres sans indicatif et les groupe par deux", () => {
    expect(phoneDigits("+229 01 90 00 00 00")).toBe("0190000000");
    expect(phoneDigits("0022901970000001")).toBe("0197000000");
    expect(formatPhone("0190000000")).toBe("01 90 00 00 00");
    expect(formatPhone("019")).toBe("01 9");
  });
});

describe("MobileMoneyForm", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("paie par le lien signé quand la commande est passée sans compte", async () => {
    const guest = { orderNumber: "GE-1", exp: 1, sig: "s" };
    mocks.payGuestOrder.mockResolvedValue({ success: true, message: "" });
    const { container, unmount } = await renderForm({ getGuest: () => guest });
    await click(
      operator(container, "MTN MoMo") ??
        container.querySelector('[role="radio"]'),
    );
    await change(container.querySelector("#momo-phone"), "0190000000");
    await submit(container.querySelector("form"));

    expect(mocks.payGuestOrder).toHaveBeenCalledWith(
      guest,
      expect.any(String),
      "0190000000",
    );
    expect(mocks.sendMobileMoneyPayment).not.toHaveBeenCalled();
    await unmount();
  });

  it("demande l'opérateur avant d'envoyer", async () => {
    const { container, unmount } = await renderForm();
    await change(container.querySelector("#momo-phone"), "0190000000");
    await submit(container.querySelector("form"));

    expect(container.querySelector('[role="alert"]').textContent).toContain(
      "opérateur",
    );
    expect(mocks.sendMobileMoneyPayment).not.toHaveBeenCalled();
    await unmount();
  });

  it("envoie la demande puis attend la validation sur le téléphone", async () => {
    vi.useFakeTimers();
    mocks.sendMobileMoneyPayment.mockResolvedValue({
      success: true,
      message: "ok",
    });
    mocks.getPaymentStatus
      .mockResolvedValueOnce({ success: true, status: "PENDING" })
      .mockResolvedValueOnce({ success: true, status: "SUCCESS" });
    const onPaid = vi.fn();
    const { container, unmount } = await renderForm({ onPaid });

    await click(operator(container, "Moov"));
    expect(operator(container, "Moov").getAttribute("aria-checked")).toBe(
      "true",
    );
    await change(container.querySelector("#momo-phone"), "01 90 00 00 00");
    expect(container.querySelector("#momo-phone").value).toBe("01 90 00 00 00");
    await submit(container.querySelector("form"));

    expect(mocks.sendMobileMoneyPayment).toHaveBeenCalledWith(
      42,
      "moov",
      "0190000000",
    );
    expect(container.textContent).toContain(
      "Validez le paiement sur votre téléphone",
    );
    expect(container.textContent).toContain("01 90 00 00 00 (Moov)");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(onPaid).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(mocks.getPaymentStatus).toHaveBeenCalledWith(42, "moov");
    expect(onPaid).toHaveBeenCalledTimes(1);
    await unmount();
  });

  it("affiche le refus et propose de recommencer", async () => {
    vi.useFakeTimers();
    mocks.sendMobileMoneyPayment.mockResolvedValue({ success: true });
    mocks.getPaymentStatus.mockResolvedValue({
      success: true,
      status: "FAILED",
    });
    const onRestart = vi.fn();
    const { container, unmount } = await renderForm({ onRestart });

    await click(operator(container, "MTN"));
    await change(container.querySelector("#momo-phone"), "0190000000");
    await submit(container.querySelector("form"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });

    expect(container.textContent).toContain("Paiement refusé");
    const restart = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Recommencer",
    );
    await click(restart);
    expect(onRestart).toHaveBeenCalledTimes(1);
    await unmount();
  });

  it("affiche le motif de l'opérateur et rend le formulaire pour corriger", async () => {
    vi.useFakeTimers();
    const reason = "Ce numéro n'a pas de compte Mobile Money MTN.";
    mocks.sendMobileMoneyPayment.mockResolvedValue({ success: true });
    mocks.getPaymentStatus.mockResolvedValue({
      success: true,
      status: "PENDING",
      message: reason,
    });
    const { container, unmount } = await renderForm();

    await click(operator(container, "MTN"));
    await change(container.querySelector("#momo-phone"), "0145255282");
    // Numéro Moov avec MTN choisi : conseil, sans bloquer le paiement.
    expect(container.textContent).toContain("semble être un numéro Moov");
    await submit(container.querySelector("form"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(container.querySelector('[role="alert"]').textContent).toBe(reason);

    // Nouvel essai : l'ancien motif ne coupe pas l'attente tout de suite.
    await click(operator(container, "Moov"));
    expect(container.textContent).not.toContain("semble être");
    await submit(container.querySelector("form"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(container.textContent).toContain(
      "Validez le paiement sur votre téléphone",
    );
    await unmount();
  });

  it("montre le message du serveur si l'envoi échoue", async () => {
    mocks.sendMobileMoneyPayment.mockResolvedValue({
      success: false,
      message: "Numéro invalide : saisissez les 10 chiffres.",
    });
    const { container, unmount } = await renderForm();

    await click(operator(container, "Celtiis"));
    await change(container.querySelector("#momo-phone"), "01234567");
    await submit(container.querySelector("form"));

    expect(container.querySelector('[role="alert"]').textContent).toBe(
      "Numéro invalide : saisissez les 10 chiffres.",
    );
    expect(container.querySelector("form")).not.toBeNull();
    expect(mocks.getPaymentStatus).not.toHaveBeenCalled();
    await unmount();
  });
});
