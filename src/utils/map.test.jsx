import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { click, render } from "@/tests/render";
import { COOKIE_NAME, saveConsent } from "@/lib/cookie-consent";

const SCRIPT = 'script[src*="maps.googleapis.com"]';

describe("carte Google et choix de cookies", () => {
  beforeEach(() => {
    vi.stubGlobal("process", {
      env: { NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: "test-key" },
    });
    document.cookie = `${COOKIE_NAME}=; Path=/; Max-Age=0`;
    document.head.innerHTML = "";
  });

  it("ne contacte pas Google sans accord, puis charge la carte au clic", async () => {
    const { default: EventMap } = await import("./map");
    saveConsent(false);
    const view = await render(<EventMap title="Concert" location="Cotonou" />);
    expect(document.querySelector(SCRIPT)).toBeNull();
    expect(view.container.textContent).toContain("Cotonou");

    await click(view.container.querySelector("button"));
    expect(document.querySelector(SCRIPT)).toBeTruthy();
    await view.unmount();
  });
});
