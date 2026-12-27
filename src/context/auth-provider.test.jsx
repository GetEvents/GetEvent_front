import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@/tests/render";
import { useAuth } from "@/hooks/useAuth";
import AuthProvider from "./AuthProvider";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), refresh: vi.fn() }));

vi.mock("@/actions/auth/authActions", () => ({
  getUser: () => mocks.getUser(),
}));
vi.mock("next/navigation", () => {
  const router = { refresh: () => mocks.refresh() };
  return { useRouter: () => router };
});

const USER = { id: 4, nom: "Organisateur", role: "ORGANISATEUR" };

function State() {
  const { user, loading } = useAuth();
  return <p>{loading ? "chargement" : user ? user.nom : "déconnecté"}</p>;
}

const renderAuth = (props) =>
  render(
    <AuthProvider {...props}>
      <State />
    </AuthProvider>,
  );

describe("AuthProvider : profil illisible au chargement", () => {
  beforeEach(() => vi.clearAllMocks());

  it("retrouve l'utilisateur après un échec passager", async () => {
    mocks.getUser
      .mockResolvedValueOnce({ error: true, user: null })
      .mockResolvedValue({ error: false, user: USER });
    const { container, unmount } = await renderAuth({ sessionPending: true });

    expect(container.textContent).toBe("chargement");
    await vi.waitFor(() => expect(container.textContent).toBe(USER.nom), {
      timeout: 4000,
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    await unmount();
  });

  it("déconnecte si l'API refuse la session", async () => {
    mocks.getUser.mockResolvedValue(null);
    const { container, unmount } = await renderAuth({ sessionPending: true });

    await vi.waitFor(() => expect(container.textContent).toBe("déconnecté"));
    await unmount();
  });

  it("ne demande rien quand le profil est déjà connu ou sans session", async () => {
    const known = await renderAuth({ initialUser: USER });
    const guest = await renderAuth({});

    expect(known.container.textContent).toBe(USER.nom);
    expect(guest.container.textContent).toBe("déconnecté");
    expect(mocks.getUser).not.toHaveBeenCalled();
    await known.unmount();
    await guest.unmount();
  });
});
