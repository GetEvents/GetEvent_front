import { describe, expect, it } from "vitest";
import { getBuyerError, guestOrderPath } from "./guest-order";

describe("achat sans compte", () => {
  it("demande prénom, nom et e-mail valides", () => {
    const buyer = { prenom: "Awa", nom: "Dossou", email: "awa@test.bj" };
    expect(getBuyerError(buyer)).toBeNull();
    expect(getBuyerError({ ...buyer, prenom: " " })).toContain("prénom");
    expect(getBuyerError({ ...buyer, nom: "" })).toContain("nom");
    expect(getBuyerError({ ...buyer, email: "awa@test" })).toContain("e-mail");
  });

  it("garde la signature dans l'adresse de la commande", () => {
    expect(guestOrderPath({ orderNumber: "GE-1", exp: 5, sig: "a+b" })).toBe(
      "/orders/GE-1?exp=5&sig=a%2Bb",
    );
  });
});
