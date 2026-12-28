import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { change, click, render, submit } from "@/tests/render";
import SignupCompletion from "./index";

const mocks = vi.hoisted(() => ({
  user: null,
  pathname: "/events",
  completeSignup: vi.fn(),
  hardRedirect: vi.fn(),
}));
vi.mock("@/actions/auth/authActions", () => ({
  completeSignup: (...args) => mocks.completeSignup(...args),
  logout: vi.fn(),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock("next/link", () => ({
  __esModule: true,
  default: ({ children, ...props }) => <a {...props}>{children}</a>,
}));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));
vi.mock("@/lib/hard-redirect", () => ({
  hardRedirect: (...args) => mocks.hardRedirect(...args),
}));

const googleUser = { id: 1, role: "PARTICIPANT", date_naissance: null };
const birthDate = (age) => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - age, 0, 1);
  return date.toISOString().slice(0, 10);
};
const fill = async (container, age, accept = true) => {
  await change(
    container.querySelector('input[name="date_naissance"]'),
    birthDate(age),
  );
  if (accept) {
    await click(container.querySelector('input[name="acceptTerms"]'));
  }
  await submit(container.querySelector("form"));
};

describe("SignupCompletion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.user = googleUser;
    mocks.pathname = "/events";
    mocks.completeSignup.mockResolvedValue({ error: false, message: "ok" });
  });

  it.each([
    ["visiteur", null, "/events"],
    ["profil complet", { ...googleUser, date_naissance: "2000-01-01" }, "/"],
    ["administrateur", { ...googleUser, role: "ADMIN" }, "/"],
    ["page juridique", googleUser, "/legal/terms-of-use"],
  ])("ne bloque pas : %s", async (_label, user, pathname) => {
    mocks.user = user;
    mocks.pathname = pathname;
    const view = await render(<SignupCompletion />);
    expect(view.container.querySelector("form")).toBeNull();
    await view.unmount();
  });

  it("enregistre la date et recharge la page", async () => {
    const view = await render(<SignupCompletion />);
    await fill(view.container, 20);
    expect(mocks.completeSignup).toHaveBeenCalledWith(birthDate(20));
    expect(mocks.hardRedirect).toHaveBeenCalled();
    await view.unmount();
  });

  it("refuse avant 16 ans ou sans accord", async () => {
    const view = await render(<SignupCompletion />);
    await fill(view.container, 14);
    expect(view.container.textContent).toContain("au moins 16 ans");
    await view.unmount();

    const other = await render(<SignupCompletion />);
    await fill(other.container, 20, false);
    expect(other.container.querySelector('[role="alert"]')).toBeTruthy();
    expect(mocks.completeSignup).not.toHaveBeenCalled();
    await other.unmount();
  });
});
