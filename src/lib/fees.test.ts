import { describe, expect, it } from "vitest";
import { PLATFORM_FEE_PERCENT, splitSale, ticketPrice } from "./fees";

describe("splitSale", () => {
  it("retient 5 % et reverse le reste", () => {
    expect(PLATFORM_FEE_PERCENT).toBe(5);
    expect(splitSale(500000)).toEqual({
      total: 500000,
      fee: 25000,
      organizer: 475000,
    });
  });

  it("ramène les montants invalides à zéro", () => {
    expect(splitSale(-10)).toEqual({ total: 0, fee: 0, organizer: 0 });
    expect(splitSale(Number.NaN)).toEqual({ total: 0, fee: 0, organizer: 0 });
  });
});

describe("ticketPrice", () => {
  it("laisse le prix tel quel quand l'organisateur paie", () => {
    expect(ticketPrice(2000, false)).toEqual({ shown: 2000, organizer: 1900 });
  });

  it("ajoute la commission quand les participants paient", () => {
    expect(ticketPrice(2000, true)).toEqual({ shown: 2100, organizer: 2000 });
  });
});
