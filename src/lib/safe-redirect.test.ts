import { describe, expect, it } from "vitest";
import { getSafeRedirect } from "./safe-redirect";

describe("getSafeRedirect", () => {
  it("garde une page interne", () => {
    expect(getSafeRedirect("/events/new")).toBe("/events/new");
    expect(getSafeRedirect(["/tickets", "/x"])).toBe("/tickets");
  });

  it("refuse un autre site et les pages d'authentification", () => {
    expect(getSafeRedirect("https://exemple.com")).toBeUndefined();
    expect(getSafeRedirect("//exemple.com")).toBeUndefined();
    expect(getSafeRedirect("/auth/login")).toBeUndefined();
    expect(getSafeRedirect(undefined)).toBeUndefined();
  });
});
