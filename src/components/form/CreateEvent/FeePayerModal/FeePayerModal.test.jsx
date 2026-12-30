import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import FeePayerModal from "./index";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
beforeEach(() => {
  root = createRoot(document.createElement("div"));
});
afterEach(async () => {
  await act(async () => root.unmount());
});

const cells = () =>
  [...document.querySelectorAll("[role=dialog] td")].map((cell) =>
    cell.textContent.replace(/\s/g, ""),
  );
const publish = () =>
  [...document.querySelectorAll("[role=dialog] button")].find(
    (button) => button.textContent === "Publier",
  );

it("met la commission à la charge de l'organisateur par défaut, puis des participants", async () => {
  const onConfirm = vi.fn();
  await act(async () =>
    root.render(
      <FeePayerModal
        tickets={[
          { name: "Standard", price: "2000" },
          { name: "Invité", price: "0" },
        ]}
        onConfirm={onConfirm}
        onClose={() => {}}
      />,
    ),
  );
  expect(cells()).toEqual(["2000F", "1900F"]);

  await act(async () => document.querySelectorAll("input")[1].click());
  expect(cells()).toEqual(["2100F", "2000F"]);

  await act(async () => publish().click());
  expect(onConfirm).toHaveBeenCalledWith(true);
});
