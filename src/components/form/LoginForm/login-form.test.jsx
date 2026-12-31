import React from "react";
import { describe, expect, it, vi } from "vitest";
import { act } from "react";
import { click, render, submit } from "@/tests/render";
import LoginForm from "./index";

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  resend: vi.fn(),
  verifyCode: vi.fn(),
  notify: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...props }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("@/hooks/useAuthMutations", () => ({
  useLogin: () => ({
    isPending: false,
    mutate: mocks.mutate,
  }),
  useVerifyLoginCode: () => ({
    isPending: false,
    mutate: mocks.verifyCode,
  }),
  useResendVerification: () => ({
    isPending: false,
    mutate: mocks.resend,
  }),
}));

vi.mock("@/components/Notification/NotificationProvider", () => ({
  useNotification: () => ({ notify: mocks.notify }),
}));

describe("LoginForm", () => {
  it("affiche les champs et liens de connexion attendus", async () => {
    const { container } = await render(<LoginForm />);

    expect(container.querySelector('input[name="email"]')).toBeTruthy();
    expect(container.querySelector('input[name="password"]')).toBeTruthy();
    expect(
      container.querySelector('a[href="/auth/forgot-password"]'),
    ).toBeTruthy();
    expect(container.querySelector('a[href="/auth/register"]')).toBeTruthy();
    expect(
      container.querySelector('button[type="submit"]')?.textContent,
    ).toContain("Se connecter");
  });

  it("soumet le formulaire avec les identifiants saisis", async () => {
    const { container } = await render(<LoginForm />);
    const form = container.querySelector("form");

    container.querySelector('input[name="email"]').value = "user@example.com";
    container.querySelector('input[name="password"]').value = "Password123!";

    await submit(form);

    expect(mocks.mutate).toHaveBeenCalledTimes(1);
    const formData = mocks.mutate.mock.calls[0][0];
    expect(form).toBeTruthy();
    expect(formData).toBeInstanceOf(FormData);
    expect(formData.get("email")).toBe("user@example.com");
    expect(formData.get("password")).toBe("Password123!");
  });

  it("affiche le message après l'inscription", async () => {
    const { container } = await render(<LoginForm notice="sent" />);
    expect(container.textContent).toContain("confirmer votre adresse");
  });

  it("propose de renvoyer l'e-mail si le compte n'est pas confirmé", async () => {
    mocks.mutate.mockImplementation((_data, { onSuccess }) =>
      onSuccess({
        error: true,
        reason: "EMAIL_NOT_VERIFIED",
        message: "Confirmez votre adresse e-mail.",
      }),
    );
    const { container } = await render(<LoginForm />);
    container.querySelector('input[name="email"]').value = "new@example.com";
    container.querySelector('input[name="password"]').value = "Password123!";
    await submit(container.querySelector("form"));
    await act(async () => {});

    const resend = [...container.querySelectorAll("button")].find((button) =>
      button.textContent.includes("Renvoyer"),
    );
    expect(resend).toBeTruthy();
    await click(resend);
    expect(mocks.resend).toHaveBeenCalledWith(
      "new@example.com",
      expect.any(Object),
    );
  });

  it("demande le code reçu par e-mail à un administrateur", async () => {
    mocks.mutate.mockImplementation((_data, { onSuccess }) =>
      onSuccess({ error: false, message: "Code envoyé", challengeId: "abc" }),
    );
    const { container } = await render(<LoginForm />);
    container.querySelector('input[name="email"]').value = "a@example.com";
    container.querySelector('input[name="password"]').value = "Password123!";
    await submit(container.querySelector("form"));
    await act(async () => {});

    expect(container.querySelector('input[name="password"]')).toBeNull();
    container.querySelector('input[name="code"]').value = "123456";
    await submit(container.querySelector("form"));
    expect(mocks.verifyCode).toHaveBeenCalledWith(
      { challengeId: "abc", code: "123456" },
      expect.any(Object),
    );
  });

  it("cache le formulaire dès que la connexion est acceptée", async () => {
    mocks.mutate.mockImplementation((_data, { onSuccess }) =>
      onSuccess({ error: false, message: "Bienvenue", redirect: "/events" }),
    );
    const { container } = await render(<LoginForm redirectTo="/events/6" />);
    container.querySelector('input[name="email"]').value = "u@example.com";
    container.querySelector('input[name="password"]').value = "Password123!";
    await submit(container.querySelector("form"));
    await act(async () => {});
    expect(container.querySelector("form")).toBeNull();
    expect(container.textContent).toContain("Connexion en cours");
    expect(mocks.replace).toHaveBeenCalledWith("/events/6");
  });

  it("affiche la saisie du code après une connexion Google", async () => {
    const { container } = await render(<LoginForm challengeId="abc" />);
    expect(container.querySelector('input[name="code"]')).toBeTruthy();
  });

  it("explique un échec au retour de Google", async () => {
    const { container } = await render(<LoginForm error="code_not_sent" />);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "n'a pas pu être envoyé",
    );
    const unknown = await render(<LoginForm error="toString" />);
    expect(unknown.container.querySelector('[role="alert"]')).toBeNull();
  });

  it("ne propose pas de renvoi pour un mauvais mot de passe", async () => {
    mocks.mutate.mockImplementation((_data, { onSuccess }) =>
      onSuccess({ error: true, message: "Mot de passe incorrect" }),
    );
    const { container } = await render(<LoginForm />);
    container.querySelector('input[name="email"]').value = "u@example.com";
    container.querySelector('input[name="password"]').value = "x";
    await submit(container.querySelector("form"));
    await act(async () => {});
    expect(container.textContent).not.toContain("Renvoyer");
  });
});
