import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, getByText } from "@/tests/render";
import WelcomePage from "./index";

vi.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...props }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  __esModule: true,
  default: (props) => {
    const imageProps = { ...props };
    delete imageProps.priority;
    delete imageProps.quality;
    delete imageProps.fill;

    return <img alt={imageProps.alt || ""} {...imageProps} />;
  },
}));

vi.mock("../FAQ", () => ({
  default: () => <section>Questions frequentes</section>,
}));

vi.mock("../Features", () => ({
  default: () => <section>Fonctionnalites principales</section>,
}));

// HowItWorks charge une police via next/font/google, indisponible sous Vitest.
vi.mock("../HowItWorks", () => ({
  default: () => <section>Comment ça marche ?</section>,
}));

vi.mock("@/components/welcome/FeaturedEventsSection", () => ({
  default: () => <section id="featured-events">Événements à la une</section>,
}));

describe("WelcomePage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("affiche les appels a l'action principaux de la page d'accueil", async () => {
    const { container, unmount } = await render(<WelcomePage />);

    expect(getByText(container, /Vendez vos billets en ligne/)).toBeTruthy();
    expect(getByText(container, /Créer mon événement/)).toBeTruthy();
    expect(getByText(container, /Voir les événements/)).toBeTruthy();
    expect(container.querySelector('a[href="/events/new"]')).toBeTruthy();
    expect(container.querySelector('a[href="/events"]')).toBeTruthy();

    await unmount();
  });

  it("rend les sections de presentation du prototype", async () => {
    const { container, unmount } = await render(<WelcomePage />);

    expect(container.querySelector("#featured-events")).toBeTruthy();
    expect(container.querySelector("#how-it-works")).toBeTruthy();
    expect(container.querySelector("#features")).toBeTruthy();
    expect(container.querySelector("#faq")).toBeTruthy();

    await unmount();
  });

  it("propose une recherche par mot-clé, ville et catégorie vers /events", async () => {
    const { container, unmount } = await render(<WelcomePage />);

    const form = container.querySelector('form[role="search"]');
    expect(form?.getAttribute("action")).toBe("/events");
    expect(form?.querySelector('input[name="q"]')).toBeTruthy();
    // Listes stylées : la valeur part par un champ caché.
    expect(
      form?.querySelector('input[type="hidden"][name="city"]'),
    ).toBeTruthy();
    expect(
      form?.querySelector('input[type="hidden"][name="category"]'),
    ).toBeTruthy();
    expect(
      form?.querySelectorAll('button[aria-haspopup="listbox"]'),
    ).toHaveLength(2);

    await unmount();
  });
});
