import React from "react";
import { describe, expect, it, vi } from "vitest";
import { change, click, render } from "@/tests/render";
import PricingSection from "./index";

vi.mock("next/image", () => ({ __esModule: true, default: () => null }));
vi.mock("next/link", () => ({
  __esModule: true,
  default: ({ children, href, ...props }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const textOf = (container) => container.textContent.replace(/\s/g, "");

describe("Section Tarifs", () => {
  it("affiche le même taux pour chaque opérateur disponible", async () => {
    const { container, unmount } = await render(<PricingSection />);
    const text = textOf(container);
    for (const name of ["MTN", "Moov", "Celtiis"])
      expect(text).toContain(`${name}5%`);
    await unmount();
  });
});

describe("Simulateur de recettes", () => {
  it("retire 5 % des ventes quand l'organisateur paie la commission", async () => {
    const { container, unmount } = await render(<PricingSection />);

    // 2 000 F × 120 billets = 240 000 F, commission 5 % = 12 000 F.
    const text = textOf(container);
    expect(text).toContain("Voustouchez228000F");
    expect(text).toContain("Prixaffichédubillet2000F");
    expect(text).toContain("Totalpayéparlesparticipants240000F");
    expect(text).toContain("CommissionGetEvent12000F");
    await unmount();
  });

  it("ajoute 5 % au prix quand les participants la paient", async () => {
    const { container, unmount } = await render(<PricingSection />);
    await click(container.querySelectorAll('input[name="simPayer"]')[1]);

    const text = textOf(container);
    expect(text).toContain("Voustouchez240000F");
    expect(text).toContain("Prixaffichédubillet2100F");
    expect(text).toContain("Totalpayéparlesparticipants252000F");
    await unmount();
  });

  it("accepte un prix tapé au clavier, au-delà du curseur", async () => {
    const { container, unmount } = await render(<PricingSection />);
    await change(container.querySelector("#simPrice"), "50 000 F");
    expect(textOf(container)).toContain("Voustouchez5700000F");

    await change(container.querySelector("#simPrice"), "");
    expect(textOf(container)).toContain("Voustouchez0F");
    await unmount();
  });
});
