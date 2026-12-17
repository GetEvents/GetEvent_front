import React, { act } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import MessagesWorkspace from "./MessagesWorkspace";
import { click, render } from "@/tests/render";

// Dernier écouteur « chat:message » enregistré par la page.
const live = vi.hoisted(() => ({ onChat: null }));

vi.mock("next/image", () => ({ __esModule: true, default: () => null }));
vi.mock("next/link", () => ({
  __esModule: true,
  default: ({ children, href, ...props }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("./MessageClient", () => ({ __esModule: true, default: () => null }));
vi.mock("@/actions/message", () => ({ setChatMuted: vi.fn() }));
vi.mock("@/components/Notification/NotificationProvider", () => ({
  useNotification: () => ({ notify: vi.fn() }),
}));
vi.mock("@/hooks/useVisualViewportHeight", () => ({
  useVisualViewportHeight: () => {},
}));
vi.mock("@/socket", () => ({
  onChatMessage: vi.fn((callback) => {
    live.onChat = callback;
    return () => {};
  }),
  getSocket: vi.fn(() => () => {}),
  isSocketConnected: vi.fn(() => () => {}),
  getConnectionStatus: vi.fn(() => () => {}),
  onConnectionStatusChange: vi.fn(() => () => {}),
  joinEvent: vi.fn(() => () => {}),
  leaveEvent: vi.fn(() => () => {}),
  sendMessage: vi.fn(() => () => {}),
  editMessage: vi.fn(() => () => {}),
  deleteMessage: vi.fn(() => () => {}),
  startTyping: vi.fn(() => () => {}),
  stopTyping: vi.fn(() => () => {}),
  onMessageReceived: vi.fn(() => () => {}),
  onMessageSent: vi.fn(() => () => {}),
  onMessageEdited: vi.fn(() => () => {}),
  onMessageDeleted: vi.fn(() => () => {}),
  onUserJoined: vi.fn(() => () => {}),
  onUserLeft: vi.fn(() => () => {}),
  onUserTyping: vi.fn(() => () => {}),
  onUserStoppedTyping: vi.fn(() => () => {}),
  onSocketError: vi.fn(() => () => {}),
  subscribeNotifications: vi.fn(() => () => {}),
  unsubscribeNotifications: vi.fn(() => () => {}),
  onNotificationReceived: vi.fn(() => () => {}),
  onNotificationUpdated: vi.fn(() => () => {}),
  onNotificationDeleted: vi.fn(() => () => {}),
  markNotificationReadRealtime: vi.fn(() => () => {}),
  markAllNotificationsReadRealtime: vi.fn(() => () => {}),
  deleteNotificationRealtime: vi.fn(() => () => {}),
  updateSocketAuth: vi.fn(() => () => {}),
  reconnectSocket: vi.fn(() => () => {}),
  disconnectSocket: vi.fn(() => () => {}),
}));

const me = { id: 4, prenom: "Awa", nom: "Diallo" };
const msg = (id, senderId, createdAt) => ({
  id,
  text: `message ${id}`,
  senderId,
  createdAt,
});
const conversation = (id, title, messages) => ({
  id,
  title,
  organizerId: 9,
  organizerName: "Orga",
  memberCount: 3,
  canChat: true,
  messages,
});

const conversations = [
  conversation(1, "Concert ouvert", [msg(1, 9, "2026-12-10T10:00:00Z")]),
  conversation(2, "Festival jamais ouvert", [
    msg(2, 9, "2026-12-11T10:00:00Z"),
    msg(3, 4, "2026-12-11T11:00:00Z"),
  ]),
  conversation(3, "Soirée sans nouveau", [msg(4, 4, "2026-12-09T10:00:00Z")]),
];

describe("onglet « Non lues » de la messagerie", () => {
  let view;
  beforeEach(() => window.localStorage.clear());
  afterEach(async () => view?.unmount());

  test("une conversation jamais ouverte avec des messages des autres est non lue", async () => {
    view = await render(
      <MessagesWorkspace
        conversations={conversations}
        initialEventId={1}
        token="jeton"
        currentUser={me}
      />,
    );
    const unreadTab = [...view.container.querySelectorAll("button")].find((b) =>
      b.textContent.startsWith("Non lues"),
    );
    // Badge : 1 conversation non lue (la 2 ; la 1 est ouverte, la 3 n'a que
    // mes propres messages).
    expect(unreadTab.textContent).toBe("Non lues1");

    await click(unreadTab);
    const text = view.container.textContent;
    expect(text).toContain("Festival jamais ouvert");
    expect(text).not.toContain("Soirée sans nouveau");
  });

  test("un message reçu en direct dans une autre conversation la passe en non lue", async () => {
    view = await render(
      <MessagesWorkspace
        conversations={conversations}
        initialEventId={1}
        token="jeton"
        currentUser={me}
      />,
    );
    const unreadTab = () =>
      [...view.container.querySelectorAll("button")].find((b) =>
        b.textContent.startsWith("Non lues"),
      );
    expect(unreadTab().textContent).toBe("Non lues1");

    await act(async () => {
      live.onChat({
        id: 99,
        eventId: 3,
        text: "Nouveau !",
        senderId: 9,
        senderName: "Orga Test",
        createdAt: new Date().toISOString(),
      });
    });

    expect(unreadTab().textContent).toBe("Non lues2");
    expect(view.container.textContent).toContain("Nouveau !");
  });
});
