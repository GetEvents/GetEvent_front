import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearEventDraft,
  hasPendingEventDraft,
  loadEventDraft,
  saveEventDraft,
} from "./event-draft";

const base = {
  step: 2,
  form: { title: "Soirée jazz", capacity: "300" },
  ticketTypes: [{ name: "Standard", price: "2000" }],
  program: [],
};

describe("brouillon d'événement", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearEventDraft();
  });

  it("enregistre puis reprend le brouillon", () => {
    expect(saveEventDraft(base)).toEqual({ saved: true, imageDropped: false });
    const draft = loadEventDraft();
    expect(draft?.form.title).toBe("Soirée jazz");
    expect(draft?.step).toBe(2);
    expect(hasPendingEventDraft()).toBe(false);
  });

  it("signale un brouillon à publier après la connexion", () => {
    saveEventDraft({ ...base, pendingPublish: true });
    expect(hasPendingEventDraft()).toBe(true);
    clearEventDraft();
    expect(loadEventDraft()).toBeNull();
  });

  it("garde le texte sans l'affiche quand la place manque", () => {
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      key: string,
      value: string,
    ) {
      if (value.includes("data:image")) {
        throw new DOMException("plein", "QuotaExceededError");
      }
      return original.call(this, key, value);
    });

    const result = saveEventDraft({
      ...base,
      image: {
        dataUrl: "data:image/png;base64,AAAA",
        name: "a.png",
        type: "image/png",
      },
    });
    expect(result).toEqual({ saved: true, imageDropped: true });
    expect(loadEventDraft()?.image).toBeNull();
  });

  it("ignore un brouillon illisible", () => {
    localStorage.setItem("getevent:event-draft", "{pas du json");
    expect(loadEventDraft()).toBeNull();
  });
});
