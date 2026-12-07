import { describe, expect, it } from "vitest";
import {
  findInvalidEventStep,
  validateEventStep,
} from "./event-form-validation";

const NOW = new Date("2026-11-29T12:00:00");

const GENERAL = {
  title: "Concert Afro-Jazz",
  category: "art",
  description: "Une soirée afro-jazz.",
  hasImage: true,
  isFree: true,
};

const LOGISTICS = {
  startDate: "2026-12-12",
  startTime: "18:00",
  endDate: "2026-12-12",
  endTime: "20:00",
  isOnline: false,
  location: "Cotonou",
  capacity: "100",
};

const opts = { isCreation: true, now: NOW };

describe("étape 1 : informations générales", () => {
  it("liste tous les champs manquants", () => {
    expect(validateEventStep(1, {}, opts)).toBe(
      "Complétez le titre et la catégorie.",
    );
  });

  it("n'exige ni affiche ni description", () => {
    expect(
      validateEventStep(
        1,
        { ...GENERAL, hasImage: false, description: "" },
        opts,
      ),
    ).toBeNull();
  });

  it("exige un prix pour un événement payant", () => {
    expect(
      validateEventStep(
        1,
        { ...GENERAL, isFree: false, paymentPrice: "" },
        opts,
      ),
    ).toMatch(/prix supérieur à zéro/);
    expect(
      validateEventStep(
        1,
        { ...GENERAL, isFree: false, paymentPrice: "500" },
        opts,
      ),
    ).toBeNull();
  });
});

describe("étape 2 : logistique", () => {
  it("accepte une étape complète", () => {
    expect(validateEventStep(2, LOGISTICS, opts)).toBeNull();
  });

  it("liste les champs manquants, dont le lieu", () => {
    expect(validateEventStep(2, { isOnline: false }, opts)).toBe(
      "Complétez la date de début, l'heure de début, la date de fin, l'heure de fin, le lieu et la capacité.",
    );
  });

  it("demande le lien, et non le lieu, pour un événement en ligne", () => {
    expect(
      validateEventStep(
        2,
        { ...LOGISTICS, isOnline: true, location: "", onlineUrl: "" },
        opts,
      ),
    ).toBe("Complétez le lien de l'événement.");
    expect(
      validateEventStep(
        2,
        {
          ...LOGISTICS,
          isOnline: true,
          location: "",
          onlineUrl: "meet.google.com",
        },
        opts,
      ),
    ).toMatch(/adresse web/);
    expect(
      validateEventStep(
        2,
        {
          ...LOGISTICS,
          isOnline: true,
          location: "",
          onlineUrl: "https://meet.google.com/abc-defg-hij",
        },
        opts,
      ),
    ).toBeNull();
  });

  it("refuse un début passé à la création et une fin avant le début", () => {
    expect(
      validateEventStep(2, { ...LOGISTICS, startDate: "2026-11-01" }, opts),
    ).toMatch(/dans le futur/);
    expect(
      validateEventStep(2, { ...LOGISTICS, endTime: "17:00" }, opts),
    ).toMatch(/après son début/);
  });

  it("refuse une capacité non entière ou nulle", () => {
    expect(validateEventStep(2, { ...LOGISTICS, capacity: "0" }, opts)).toMatch(
      /entier supérieur à zéro/,
    );
    expect(
      validateEventStep(2, { ...LOGISTICS, capacity: "2.5" }, opts),
    ).toMatch(/entier supérieur à zéro/);
  });
});

describe("findInvalidEventStep", () => {
  it("ramène à la première étape incomplète", () => {
    expect(findInvalidEventStep({ ...LOGISTICS }, opts)?.step).toBe(1);
    expect(findInvalidEventStep({ ...GENERAL }, opts)?.step).toBe(2);
    expect(findInvalidEventStep({ ...GENERAL, ...LOGISTICS }, opts)).toBeNull();
  });
});
