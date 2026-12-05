import React from "react";
import { describe, expect, test } from "vitest";
import { render } from "@/tests/render";
import PasswordChecklist from "./index";
import { getPasswordError, isPasswordValid } from "@/lib/password";

const metRules = (container) =>
  Array.from(container.querySelectorAll('li[data-met="true"]')).map(
    (li) => li.dataset.rule,
  );

describe("PasswordChecklist", () => {
  test("coche chaque condition dès qu'elle est remplie", async () => {
    let view = await render(<PasswordChecklist password="" />);
    expect(metRules(view.container)).toEqual([]);
    await view.unmount();

    view = await render(<PasswordChecklist password="abcdefgh" />);
    expect(metRules(view.container)).toEqual(["length"]);
    await view.unmount();

    view = await render(<PasswordChecklist password="Abcdefg1" />);
    expect(metRules(view.container)).toEqual(["length", "uppercase", "digit"]);
    await view.unmount();

    view = await render(<PasswordChecklist password="Abcdefg1!" />);
    expect(metRules(view.container)).toEqual([
      "length",
      "uppercase",
      "digit",
      "special",
    ]);
    await view.unmount();
  });

  test("ajoute la vérification de la confirmation", async () => {
    let view = await render(
      <PasswordChecklist password="Abcdefg1!" confirmation="Abcdefg1" />,
    );
    expect(metRules(view.container)).not.toContain("match");
    await view.unmount();

    view = await render(
      <PasswordChecklist password="Abcdefg1!" confirmation="Abcdefg1!" />,
    );
    expect(metRules(view.container)).toContain("match");
    expect(view.container.textContent).toContain("condition remplie");
    await view.unmount();
  });
});

describe("règles du mot de passe", () => {
  test("acceptent un mot de passe complet, accents et symboles compris", () => {
    expect(isPasswordValid("Éléphant9€")).toBe(true);
    expect(getPasswordError("Abcdefg1!")).toBeNull();
  });

  test("listent ce qui manque", () => {
    expect(getPasswordError("abc")).toBe(
      "Le mot de passe doit contenir au moins 8 caractères, une lettre majuscule, un chiffre, un caractère spécial (! ? @ # …).",
    );
  });
});
