import React from "react";
import { act } from "react";
import { describe, expect, it } from "vitest";
import { click, render } from "@/tests/render";
import SearchSelect from "./index";

const OPTIONS = [
  { value: "", label: "Toutes" },
  { value: "Cotonou", label: "Cotonou" },
  { value: "Parakou", label: "Parakou" },
];

const key = async (element, k) => {
  await act(async () => {
    element.dispatchEvent(
      new KeyboardEvent("keydown", { key: k, bubbles: true }),
    );
  });
};

describe("SearchSelect", () => {
  it("choisit une option au clic et l'envoie dans le champ caché", async () => {
    const { container, unmount } = await render(
      <SearchSelect name="city" label="Ville" options={OPTIONS} />,
    );
    const hidden = container.querySelector('input[name="city"]');
    expect(hidden.value).toBe("");

    await click(container.querySelector("button"));
    const options = container.querySelectorAll('[role="option"]');
    expect(options).toHaveLength(3);

    await click(options[2]);
    expect(hidden.value).toBe("Parakou");
    expect(container.querySelector('[role="listbox"]')).toBeNull();
    expect(container.querySelector("button").textContent).toContain("Parakou");

    await unmount();
  });

  it("se pilote au clavier", async () => {
    const { container, unmount } = await render(
      <SearchSelect name="city" label="Ville" options={OPTIONS} />,
    );
    await key(container.querySelector("button"), "ArrowDown");
    const list = container.querySelector('[role="listbox"]');
    expect(list).not.toBeNull();

    await key(list, "ArrowDown");
    await key(list, "Enter");
    expect(container.querySelector('input[name="city"]').value).toBe("Cotonou");

    await key(container.querySelector("button"), "Enter");
    await key(container.querySelector('[role="listbox"]'), "Escape");
    expect(container.querySelector('[role="listbox"]')).toBeNull();

    await unmount();
  });
});
