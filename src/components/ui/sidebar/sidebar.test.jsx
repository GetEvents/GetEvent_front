import React, { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import Sidebar from "./index";

const mocks = vi.hoisted(() => ({ pathname: "/events" }));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ push: vi.fn() }),
}));

// Lien factice : appelle le onClick du composant puis bloque la navigation.
vi.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, onClick, ...props }) => {
    const linkProps = { ...props };
    delete linkProps.prefetch;
    return (
      <a
        href={href}
        onClick={(event) => {
          onClick?.(event);
          event.preventDefault();
        }}
        {...linkProps}
      >
        {children}
      </a>
    );
  },
}));

vi.mock("next/image", () => ({
  __esModule: true,
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt }) => <img alt={alt} />,
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { prenom: "Awa", nom: "D", role: "PARTICIPANT" } }),
}));

vi.mock("@/hooks/useAuthMutations", () => ({
  useLogout: () => ({ mutateAsync: vi.fn() }),
}));

let container;
let root;

const renderSidebar = async () => {
  await act(async () => {
    root.render(<Sidebar visible />);
  });
};

const mobileTab = (label) =>
  container.querySelector(`[class*="mobileNav"] a[aria-label="${label}"]`);

const click = async (element) => {
  await act(async () => {
    element.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }),
    );
  });
};

describe("barre de navigation : sélection immédiate de l'onglet", () => {
  beforeEach(() => {
    mocks.pathname = "/events";
    container?.remove();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  it("allume l'onglet touché tout de suite, avant la fin du chargement", async () => {
    await renderSidebar();
    expect(mobileTab("Découvrir").getAttribute("aria-current")).toBe("page");
    expect(mobileTab("Billets").getAttribute("aria-current")).toBeNull();

    await click(mobileTab("Billets"));

    // L'adresse n'a pas encore changé (page en cours de chargement).
    expect(mocks.pathname).toBe("/events");
    expect(mobileTab("Billets").getAttribute("aria-current")).toBe("page");
    expect(mobileTab("Découvrir").getAttribute("aria-current")).toBeNull();
  });

  it("suit l'adresse réelle une fois la navigation terminée, même redirigée", async () => {
    await renderSidebar();
    await click(mobileTab("Billets"));

    // La page demandée a redirigé ailleurs (ex. vers les favoris).
    mocks.pathname = "/favorites";
    await renderSidebar();

    expect(mobileTab("Favoris").getAttribute("aria-current")).toBe("page");
    expect(mobileTab("Billets").getAttribute("aria-current")).toBeNull();
  });

  it("ne change rien pour un clic avec Ctrl (nouvel onglet)", async () => {
    await renderSidebar();
    await act(async () => {
      mobileTab("Billets").dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          ctrlKey: true,
        }),
      );
    });
    expect(mobileTab("Découvrir").getAttribute("aria-current")).toBe("page");
  });
});
