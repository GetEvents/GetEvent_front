import React from "react";
import { describe, expect, it, vi } from "vitest";
import { change, click, render, submit } from "@/tests/render";
import RegisterForm from "./index";

const mocks = vi.hoisted(() => ({
  notify: vi.fn(),
  user: null,
  registerMutate: vi.fn(),
  setUser: vi.fn(),
  updateProfileMutate: vi.fn(),
}));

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
    delete imageProps.unoptimized;

    return <img alt={imageProps.alt || ""} {...imageProps} />;
  },
}));

vi.mock("@/components/Notification/NotificationProvider", () => ({
  useNotification: () => ({ notify: mocks.notify }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: mocks.user,
    setUser: mocks.setUser,
  }),
}));

vi.mock("@/hooks/useAuthMutations", () => ({
  useRegister: () => ({
    isPending: false,
    mutate: mocks.registerMutate,
  }),
  useUpdateProfile: () => ({
    isPending: false,
    mutate: mocks.updateProfileMutate,
  }),
}));

describe("RegisterForm", () => {
  it("affiche les champs de la premiere etape d'inscription", async () => {
    const { container } = await render(<RegisterForm id={false} />);

    expect(container.querySelector('input[name="prenom"]')).toBeTruthy();
    expect(container.querySelector('input[name="nom"]')).toBeTruthy();
    expect(container.querySelector('input[name="email"]')).toBeTruthy();
    expect(
      container.querySelector('input[name="date_naissance"]'),
    ).toBeTruthy();
    expect(container.querySelector('input[name="password"]')).toBeTruthy();
    expect(
      container.querySelector('input[name="passwordConfime"]'),
    ).toBeTruthy();
    expect(container.querySelector('input[name="photo"]')).toBeTruthy();
    expect(container.querySelector('a[href="/auth/login"]')).toBeTruthy();
  });

  it("bloque le passage a l'etape suivante si les champs obligatoires sont vides", async () => {
    const { container } = await render(<RegisterForm id={false} />);

    const nextButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent.includes("Suivant"),
    );

    await click(nextButton);

    expect(mocks.notify).toHaveBeenCalledWith(
      "Veuillez remplir tous les champs de cette étape.",
      "error",
    );
    expect(mocks.registerMutate).not.toHaveBeenCalled();
    expect(container.querySelector('select[name="role"]')).toBeFalsy();
  });

  it.each([
    ["+2290197000000", false],
    [null, true],
  ])("profil avec le numéro %s : modifiable = %s", async (numero, editable) => {
    mocks.updateProfileMutate.mockClear();
    mocks.user = {
      nom: "A",
      prenom: "B",
      email: "a@b.test",
      numero,
      pays: "BJ",
      role: "PARTICIPANT",
      date_naissance: "1990-01-01",
    };
    const { container, unmount } = await render(<RegisterForm id={4} />);
    const phone = container.querySelector("#numero");

    expect(phone.readOnly).toBe(!editable);
    if (!editable) expect(phone.value).toContain("+229");

    await submit(phone.form);
    const formData = mocks.updateProfileMutate.mock.calls[0][0];
    expect(formData.has("numero")).toBe(editable);
    await unmount();
    mocks.user = null;
  });

  it.each([
    ["verrouillé", "+2290197000000", true],
    ["à saisir", null, false],
  ])(
    "organisateur, autre pays, numéro %s (%s) : enregistré = %s",
    async (_titre, numero, saved) => {
      mocks.updateProfileMutate.mockClear();
      mocks.notify.mockClear();
      mocks.user = {
        nom: "A",
        prenom: "B",
        email: "a@b.test",
        numero,
        pays: "BJ",
        role: "ORGANISATEUR",
        date_naissance: "1990-01-01",
      };
      const { container, unmount } = await render(<RegisterForm id={4} />);
      await change(container.querySelector('select[name="pays"]'), "AU");
      if (!numero) {
        await change(container.querySelector("#numero"), "+2290197000000");
      }
      await submit(container.querySelector("form"));

      expect(mocks.updateProfileMutate).toHaveBeenCalledTimes(saved ? 1 : 0);
      if (saved) expect(mocks.notify).not.toHaveBeenCalled();
      else expect(mocks.notify).toHaveBeenCalled();
      await unmount();
      mocks.user = null;
    },
  );
});
