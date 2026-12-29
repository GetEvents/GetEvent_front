import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";

// « next/headers » est remplacé par ce fichier dans les tests (vitest.config).
vi.mock("@/tests/stubs/next-headers", () => ({
  cookies: async () => ({
    get: () => ({ value: "jeton" }),
    set: vi.fn(),
    delete: vi.fn(),
  }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { auth } from "@/services/api";
import { editProfil } from "./authActions";

let updateProfile: MockInstance<typeof auth.updateProfile>;

const profile = (fields: Record<string, string | File> = {}) => {
  const formData = new FormData();
  const values = { nom: "A", prenom: "B", pays: "BJ", role: "ORGANISATEUR" };
  Object.entries({ ...values, ...fields }).forEach(([name, value]) =>
    formData.set(name, value),
  );
  return formData;
};
const save = (formData: FormData) =>
  editProfil(
    undefined as unknown as Parameters<typeof editProfil>[0],
    formData,
  );

describe("editProfil", () => {
  beforeEach(() => {
    updateProfile = vi
      .spyOn(auth, "updateProfile")
      .mockResolvedValue({ success: true, data: {} } as Awaited<
        ReturnType<typeof auth.updateProfile>
      >);
  });

  it("change la photo d'un organisateur dont le numéro est verrouillé", async () => {
    const photo = new File(["x"], "photo.png", { type: "image/png" });

    expect(await save(profile({ photo }))).toMatchObject({
      error: false,
    });

    const sent = updateProfile.mock.calls[0][0].formData as FormData;
    expect(sent.has("numero")).toBe(false);
    expect((sent.get("photo") as File).name).toBe("photo.png");
  });

  it.each([
    ["numéro laissé vide", { numero: "" }],
    ["pays manquant", { pays: "" }],
  ])("refuse un organisateur : %s", async (_titre, fields) => {
    expect((await save(profile(fields))).error).toBe(true);
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it("envoie le numéro saisi pour la première fois", async () => {
    expect(await save(profile({ numero: "+2290197000000" }))).toMatchObject({
      message: "Profil mis à jour avec succès.",
    });

    const sent = updateProfile.mock.calls[0][0].formData as FormData;
    expect(sent.get("numero")).toBe("+2290197000000");
  });
});
