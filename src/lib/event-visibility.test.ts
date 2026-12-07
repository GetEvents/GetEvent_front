import { describe, expect, it } from "vitest";
import { isEventExpired, isEventListable } from "./event-display";

// 17 déc. 2026, 14 h (heure locale).
const NOW = new Date(2026, 11, 17, 14, 0).getTime();

const event = (
  startDate: string,
  startTime: string,
  endDate: string,
  endTime: string,
) => ({ startDate, startTime, endDate, endTime });

describe("isEventListable", () => {
  it("garde un événement à venir", () => {
    expect(
      isEventListable(event("2026-12-20", "18:00", "2026-12-22", "23:00"), NOW),
    ).toBe(true);
  });

  it("garde un événement d'une journée déjà commencé", () => {
    expect(
      isEventListable(event("2026-12-17", "12:30", "2026-12-17", "15:30"), NOW),
    ).toBe(true);
  });

  it("retire un événement de plusieurs jours déjà commencé", () => {
    expect(
      isEventListable(event("2026-12-15", "10:00", "2026-12-19", "18:00"), NOW),
    ).toBe(false);
  });

  it("retire un événement terminé", () => {
    const ended = event("2026-12-16", "10:00", "2026-12-16", "12:00");
    expect(isEventExpired(ended, NOW)).toBe(true);
    expect(isEventListable(ended, NOW)).toBe(false);
  });
});

describe("isEventExpired sans date de fin", () => {
  it("termine l'événement à la fin de son jour de début", () => {
    const sameDay = { startDate: "2026-12-17", startTime: "09:00" };
    const yesterday = { startDate: "2026-12-16", startTime: "20:00" };
    expect(isEventExpired(sameDay, NOW)).toBe(false);
    expect(isEventExpired(yesterday, NOW)).toBe(true);
  });
});
