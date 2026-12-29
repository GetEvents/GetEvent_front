import React from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { click, render } from "@/tests/render";
import { SiteSettingsProvider } from "@/context/SiteSettingsContext";
import { DEFAULT_SETTINGS } from "@/lib/site-settings-defaults";
import AnnouncementBanner from "./index";

const renderBanner = (announcement) =>
  render(
    <SiteSettingsProvider settings={{ ...DEFAULT_SETTINGS, announcement }}>
      <AnnouncementBanner />
    </SiteSettingsProvider>,
  );

describe("message d'information", () => {
  beforeEach(() => sessionStorage.clear());

  it("n'affiche rien sans message", async () => {
    const view = await renderBanner(null);
    expect(view.container.textContent).toBe("");
    await view.unmount();
  });

  it("fermé, il ne revient que si le message change", async () => {
    let view = await renderBanner("Maintenance ce soir");
    expect(view.container.textContent).toContain("Maintenance ce soir");
    await click(view.container.querySelector("button"));
    expect(view.container.textContent).toBe("");
    await view.unmount();

    view = await renderBanner("Maintenance ce soir");
    expect(view.container.textContent).toBe("");
    await view.unmount();

    view = await renderBanner("Tout est rétabli");
    expect(view.container.textContent).toContain("Tout est rétabli");
    await view.unmount();
  });
});
