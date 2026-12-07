import React from "react";
import { describe, expect, it } from "vitest";
import { render } from "@/tests/render";
import PricingSection from "./index";

describe("PricingSection", () => {
  it("affiche 5 % et le montant reversé pour l'exemple par défaut", async () => {
    const { container, unmount } = await render(<PricingSection />);
    const text = container.textContent.replace(/\s/g, "");

    // 2 000 F × 120 billets = 240 000 F, commission 5 % = 12 000 F.
    expect(text).toContain("CommissionGetEvent(5%)");
    expect(text).toContain("Recettesbrutes240000F");
    expect(text).toContain("−12000F");
    expect(text).toContain("NetretirableenMobileMoney228000F");

    await unmount();
  });
});
