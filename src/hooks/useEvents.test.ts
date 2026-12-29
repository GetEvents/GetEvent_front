import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  addEvent: vi.fn(),
  cancelEvent: vi.fn(),
  deleteEvent: vi.fn(),
  editEvent: vi.fn(),
  getAllEvent: vi.fn(),
  getEventById: vi.fn(),
  getEventByUser: vi.fn(),
  joinEvent: vi.fn(),
  leaveEvent: vi.fn(),
  setEventVisibility: vi.fn(),
}));

vi.mock("@/actions/event", () => actions);
vi.mock("@/hooks/useParticipants", () => ({
  participantKeys: { all: ["participants"] },
}));

import {
  eventKeys,
  eventMutations,
  eventQueries,
  fetchEvents,
  patchVisibility,
} from "./useEvents";

describe("useEvents query options", () => {
  beforeEach(() => vi.clearAllMocks());

  it("construit des cles de cache stables", () => {
    expect(eventKeys.all).toEqual(["events"]);
    expect(eventKeys.list({ search: "concert" })).toEqual([
      "events",
      "list",
      { search: "concert" },
    ]);
    expect(eventKeys.detail(7)).toEqual(["events", "detail", 7]);
    expect(eventKeys.mine()).toEqual(["events", "mine"]);
  });

  it("retourne les evenements de l'action", async () => {
    actions.getAllEvent.mockResolvedValue({ events: [{ id: 1 }] });
    await expect(fetchEvents({ search: "jazz" })).resolves.toEqual([{ id: 1 }]);
    expect(actions.getAllEvent).toHaveBeenCalledWith({ search: "jazz" });
  });

  it("change l'affichage d'un seul événement, sans changer l'ordre", () => {
    const state = { hiddenAt: "2026-12-29", hiddenByAdmin: false };
    const list = [{ id: 2 }, { id: 1 }];
    const expected = [{ id: 2 }, { id: 1, ...state }];
    expect(patchVisibility(list, 1, state)).toEqual(expected);
    expect(patchVisibility({ page: 1, events: list }, 1, state)).toEqual({
      page: 1,
      events: expected,
    });
    expect(patchVisibility({ id: 1 }, 1, state)).toEqual({ id: 1 });
    expect(patchVisibility(undefined, 1, state)).toBeUndefined();
  });

  it("propage une erreur de chargement", async () => {
    actions.getAllEvent.mockResolvedValue({
      error: "Indisponible",
      events: [],
    });
    await expect(fetchEvents()).rejects.toThrow("Indisponible");
  });

  it("configure correctement les requetes", async () => {
    const list = eventQueries.list({ category: "music" });
    actions.getAllEvent.mockResolvedValue({ events: [] });
    await expect(list.queryFn!({} as any)).resolves.toEqual([]);
    expect(eventQueries.detail(0).enabled).toBe(false);
    expect(eventQueries.detail(2).enabled).toBe(true);
    expect(eventQueries.mine().queryFn).toBe(actions.getEventByUser);
  });

  it("relie chaque mutation a son action", async () => {
    const data = new FormData();
    await eventMutations.create().mutationFn!(data, undefined as any);
    await eventMutations.update().mutationFn!(data, undefined as any);
    await eventMutations.delete().mutationFn!(4, undefined as any);
    await eventMutations.join().mutationFn!(5, undefined as any);
    await eventMutations.join().mutationFn!(
      { eventId: 7, quantity: 3 },
      undefined as any,
    );
    await eventMutations.leave().mutationFn!(6, undefined as any);
    expect(actions.addEvent).toHaveBeenCalledWith(null, data);
    expect(actions.editEvent).toHaveBeenCalledWith(null, data);
    expect(actions.deleteEvent).toHaveBeenCalledWith(4);
    // Un identifiant seul réserve une place ; l'objet précise la quantité.
    expect(actions.joinEvent).toHaveBeenCalledWith(5, 1);
    expect(actions.joinEvent).toHaveBeenCalledWith(7, 3);
    expect(actions.leaveEvent).toHaveBeenCalledWith(6);
  });
});
