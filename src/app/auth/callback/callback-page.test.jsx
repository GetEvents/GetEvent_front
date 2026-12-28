import React, { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@/tests/render";
import CallbackPage from "./page";

const mocks = vi.hoisted(() => ({
  query: "",
  finishGoogleLogin: vi.fn(),
  hardRedirect: vi.fn(),
  hasPendingEventDraft: vi.fn(() => false),
}));

// Un nouvel objet à chaque rendu, comme après le rafraîchissement serveur
// déclenché par l'action qui enregistre les cookies.
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(mocks.query),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock("@/actions/auth/authActions", () => ({
  finishGoogleLogin: (...args) => mocks.finishGoogleLogin(...args),
}));

vi.mock("@/lib/hard-redirect", () => ({
  hardRedirect: (...args) => mocks.hardRedirect(...args),
}));

vi.mock("@/lib/event-draft", () => ({
  hasPendingEventDraft: () => mocks.hasPendingEventDraft(),
}));

const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

describe("page de retour de la connexion Google", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query = "";
    mocks.hasPendingEventDraft.mockReturnValue(false);
    mocks.finishGoogleLogin.mockResolvedValue({ error: false });
  });

  it("ne relance pas l'enregistrement quand le composant se re-rend", async () => {
    mocks.query = "code=code-1";
    const { createRoot } = await import("react-dom/client");
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    for (let i = 0; i < 4; i += 1) {
      await act(async () => {
        root.render(<CallbackPage key="callback" />);
      });
    }
    await flush();

    expect(mocks.finishGoogleLogin).toHaveBeenCalledTimes(1);
    expect(mocks.hardRedirect).toHaveBeenCalledTimes(1);
    await act(async () => root.unmount());
    container.remove();
  });

  it("renvoie vers le brouillon d'événement s'il y en a un", async () => {
    mocks.query = "code=code-1";
    mocks.hasPendingEventDraft.mockReturnValue(true);
    const view = await render(<CallbackPage />);
    await flush();
    expect(mocks.hardRedirect).toHaveBeenCalledWith("/events/new");
    await view.unmount();
  });

  it("affiche une erreur sans code, sans rien enregistrer", async () => {
    mocks.query = "";
    const view = await render(<CallbackPage />);
    await flush();
    expect(view.container.textContent).toContain("Lien de connexion incomplet");
    expect(mocks.finishGoogleLogin).not.toHaveBeenCalled();
    expect(mocks.hardRedirect).not.toHaveBeenCalled();
    await view.unmount();
  });

  it("n'ouvre pas de session si l'échange est refusé", async () => {
    mocks.query = "code=code-pirate";
    mocks.finishGoogleLogin.mockResolvedValue({
      error: true,
      message: "Refusé",
    });
    const view = await render(<CallbackPage />);
    await flush();
    expect(view.container.textContent).toContain("Refusé");
    expect(mocks.hardRedirect).not.toHaveBeenCalled();
    await view.unmount();
  });
});
