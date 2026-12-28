import { describe, expect, it } from "vitest";
import { getSafeRedirect } from "./safe-redirect";

describe("getSafeRedirect", () => {
  it.each([
    "/\\\\pirate.test",
    "/\\pirate.test",
    "/\t/pirate.test",
    "//pirate.test",
    "https://pirate.test",
    "/auth/callback",
    "",
  ])("refuse %j", (path) => expect(getSafeRedirect(path)).toBeUndefined());

  it("accepte une page du site", () => {
    expect(getSafeRedirect("/events/6?tab=chat#avis")).toBe(
      "/events/6?tab=chat#avis",
    );
  });
});
