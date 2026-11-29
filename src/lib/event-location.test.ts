import { describe, expect, it } from "vitest";
import {
  getEventLocationLabel,
  isOnlineEvent,
  isValidOnlineUrl,
} from "./event-location";

describe("getEventLocationLabel", () => {
  it("affiche « En ligne » pour un événement en ligne, même avec une adresse", () => {
    expect(getEventLocationLabel({ isOnline: true, location: "Cotonou" })).toBe(
      "En ligne",
    );
  });

  it("affiche l'adresse d'un événement en présentiel", () => {
    expect(
      getEventLocationLabel({ isOnline: false, location: " Cotonou " }),
    ).toBe("Cotonou");
  });

  it("retire le Plus Code Google en tête d'adresse", () => {
    expect(
      getEventLocationLabel({ location: "C84V+XR3, Godomey, Bénin" }),
    ).toBe("Godomey, Bénin");
    expect(getEventLocationLabel({ location: "C84V+XR3" })).toBe("C84V+XR3");
  });

  it("utilise le texte de repli sans adresse", () => {
    expect(getEventLocationLabel({ location: "" })).toBe("Lieu à confirmer");
    expect(getEventLocationLabel(null, "")).toBe("");
  });

  it("détecte un événement en ligne", () => {
    expect(isOnlineEvent({ isOnline: true })).toBe(true);
    expect(isOnlineEvent({ location: "Cotonou" })).toBe(false);
  });
});

describe("isValidOnlineUrl", () => {
  it("accepte une adresse https ou http", () => {
    expect(isValidOnlineUrl("https://meet.google.com/abc-defg-hij")).toBe(true);
    expect(isValidOnlineUrl(" http://zoom.us/j/123 ")).toBe(true);
  });

  it("refuse un lien vide, invalide ou dangereux", () => {
    expect(isValidOnlineUrl("")).toBe(false);
    expect(isValidOnlineUrl("meet.google.com")).toBe(false);
    expect(isValidOnlineUrl("javascript:alert(1)")).toBe(false);
    expect(isValidOnlineUrl(`https://x.org/${"a".repeat(500)}`)).toBe(false);
  });
});
