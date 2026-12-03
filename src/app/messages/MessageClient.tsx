"use client";

import {
  type FormEvent,
  type KeyboardEvent,
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import {
  BadgeCheck,
  CheckCheck,
  Lock,
  RotateCcw,
  SendHorizontal,
} from "lucide-react";
import type { EventMessage } from "@/actions/types/event";
import type { User } from "@/actions/types/auth";
import {
  getSocket,
  joinEvent,
  leaveEvent,
  onMessageReceived,
  onSocketError,
  onUserJoined,
  onUserStoppedTyping,
  onUserTyping,
  sendMessage,
  startTyping,
  stopTyping,
  type SendMessageAck,
  type SocketMessage,
} from "@/socket";
import styles from "./style.module.scss";

type ChatSender = Pick<User, "id" | "nom" | "prenom" | "photo">;

type ChatMessage = {
  id: number | string;
  text: string;
  senderId?: number;
  sender?: Partial<ChatSender>;
  createdAt: string;
  self?: boolean;
  isSystem?: boolean;
  /** Identifiant temporaire du navigateur (message envoyé depuis ici). */
  clientId?: string;
  /** pending : affiché tout de suite, en attente du serveur ; failed : échec. */
  status?: "pending" | "failed";
};

type TypingUser = {
  userId: string;
  userName: string;
};

type MessageActivity = {
  id: number | string;
  text: string;
  senderId: number;
  createdAt: string;
  sender?: Partial<ChatSender>;
};

type MessageClientProps = {
  eventId: number;
  token: string;
  currentUserId: number;
  currentUser?: Partial<ChatSender>;
  organizerId: number;
  /** Accès vérifié côté serveur (organisateur, admin ou billet valide). */
  canChat: boolean;
  initialMessages: Array<
    Pick<EventMessage, "text" | "createdAt" | "senderId"> & {
      id: number | string;
      sender?: Partial<ChatSender>;
    }
  >;
  /** Callback optionnel pour synchroniser la liste des conversations. */
  // eslint-disable-next-line no-unused-vars
  onMessageActivity?: (eventId: number, message: MessageActivity) => void;
};

const mapInitialMessages = (
  initialMessages: MessageClientProps["initialMessages"],
  currentUserId: number,
): ChatMessage[] =>
  [...initialMessages]
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    )
    .map((message) => ({
      id: message.id,
      text: message.text,
      senderId: message.senderId,
      sender: message.sender,
      self: String(message.senderId) === String(currentUserId),
      createdAt: message.createdAt,
    }));

const newClientId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const getDayKey = (isoDate: string): string => {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

const formatDayLabel = (isoDate: string): string => {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffDays === 0) return "Aujourd'hui";
  if (diffDays === 1) return "Hier";
  return date.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
};

const formatTime = (date: string) => {
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return "";

  return parsedDate.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getSenderDisplayName = (sender?: Partial<ChatSender>): string =>
  [sender?.prenom, sender?.nom].filter(Boolean).join(" ") || "Participant";

const getSenderInitials = (sender?: Partial<ChatSender>): string => {
  const first = sender?.prenom?.trim().charAt(0) || "";
  const last = sender?.nom?.trim().charAt(0) || "";
  return (first + last).toUpperCase() || "P";
};

export default function MessageClient({
  eventId,
  token,
  currentUserId,
  currentUser,
  organizerId,
  canChat,
  initialMessages,
  onMessageActivity,
}: MessageClientProps) {
  const [message, setMessage] = useState("");
  const [socketError, setSocketError] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    mapInitialMessages(initialMessages, currentUserId),
  );
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const chatRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const announcedJoinedUsersRef = useRef<Set<string>>(new Set());
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  // Connexion (réutilisée si déjà ouverte, ex. pour les notifications).
  useEffect(() => {
    getSocket(token);
  }, [token]);

  useEffect(() => {
    if (!canChat) return;

    joinEvent(eventId);

    return () => {
      if (isTypingRef.current && typeof stopTyping === "function") {
        stopTyping(eventId);
        isTypingRef.current = false;
      }
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      leaveEvent(eventId);
    };
  }, [canChat, eventId]);

  // Message confirmé par le serveur : remplace sa version provisoire (même
  // clientId) ou s'ajoute, sans doublon.
  const upsertServerMessage = useCallback(
    (received: SocketMessage) => {
      const senderPrenom = received.senderName?.trim().split(/\s+/)[0] || "";
      const senderNom =
        received.senderName?.trim().split(/\s+/).slice(1).join(" ") || "";

      const confirmed: ChatMessage = {
        id: received.id,
        text: received.text,
        senderId: received.senderId,
        self: String(received.senderId) === String(currentUserId),
        sender: {
          id: received.senderId,
          prenom: senderPrenom,
          nom: senderNom,
          photo: received.senderPhoto,
        },
        createdAt: received.createdAt,
      };

      setMessages((currentMessages) => {
        if (
          received.clientId &&
          currentMessages.some((item) => item.clientId === received.clientId)
        ) {
          return currentMessages
            .filter(
              (item) =>
                item.clientId === received.clientId ||
                String(item.id) !== String(received.id),
            )
            .map((item) =>
              item.clientId === received.clientId
                ? { ...confirmed, clientId: received.clientId }
                : item,
            );
        }

        if (
          currentMessages.some(
            (item) => String(item.id) === String(received.id),
          )
        ) {
          return currentMessages;
        }

        return [...currentMessages, confirmed];
      });

      onMessageActivity?.(eventId, {
        id: received.id,
        text: received.text,
        senderId: received.senderId,
        createdAt: received.createdAt,
        sender: {
          id: received.senderId,
          prenom: senderPrenom,
          nom: senderNom,
          photo: received.senderPhoto ?? null,
        },
      });
    },
    [currentUserId, eventId, onMessageActivity],
  );

  useEffect(() => {
    if (!canChat) return;

    const unsubscribeMessage = onMessageReceived((receivedMessage) => {
      if (String(receivedMessage.eventId) !== String(eventId)) return;
      setTypingUsers((prev) =>
        prev.filter((u) => u.userId !== String(receivedMessage.senderId)),
      );
      upsertServerMessage(receivedMessage);
    });

    const unsubscribeUserJoined = onUserJoined((data) => {
      const joinedUserId = String(data.userId);
      const joinMessage = `${data.userName} a rejoint la conversation`;

      if (
        joinedUserId === String(currentUserId) ||
        announcedJoinedUsersRef.current.has(joinedUserId)
      ) {
        return;
      }

      announcedJoinedUsersRef.current.add(joinedUserId);

      setMessages((currentMessages) => {
        const joinAlreadyDisplayed = currentMessages.some(
          (currentMessage) =>
            currentMessage.isSystem && currentMessage.text === joinMessage,
        );

        if (joinAlreadyDisplayed) return currentMessages;

        return [
          ...currentMessages,
          {
            id: `join-${joinedUserId}`,
            text: joinMessage,
            isSystem: true,
            createdAt: data.timestamp,
          },
        ];
      });
    });

    const unsubscribeTyping =
      typeof onUserTyping === "function"
        ? onUserTyping((data) => {
            const uid = String(data.userId);
            if (uid === String(currentUserId)) return;
            setTypingUsers((prev) =>
              prev.some((u) => u.userId === uid)
                ? prev
                : [
                    ...prev,
                    { userId: uid, userName: data.userName || "Quelqu'un" },
                  ],
            );
          })
        : () => {};

    const unsubscribeStoppedTyping =
      typeof onUserStoppedTyping === "function"
        ? onUserStoppedTyping((data) => {
            const uid = String(data.userId);
            setTypingUsers((prev) => prev.filter((u) => u.userId !== uid));
          })
        : () => {};

    return () => {
      unsubscribeMessage();
      unsubscribeUserJoined();
      unsubscribeTyping();
      unsubscribeStoppedTyping();
    };
  }, [canChat, currentUserId, eventId, upsertServerMessage]);

  useEffect(() => {
    return onSocketError((error) => {
      setSocketError(error.message || "Une erreur est survenue.");
    });
  }, []);

  // Défile en bas à chaque nouveau message ou indicateur de saisie.
  const lastMessageState = `${messages.length}:${messages.at(-1)?.status ?? ""}:${typingUsers.length}`;
  useEffect(() => {
    const chat = chatRef.current;
    if (!chat) return;
    chat.scrollTo({ top: chat.scrollHeight, behavior: "smooth" });
  }, [lastMessageState, socketError]);

  const stopTypingNow = useCallback(() => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (isTypingRef.current && typeof stopTyping === "function") {
      stopTyping(eventId);
      isTypingRef.current = false;
    }
  }, [eventId]);

  const handleInputChange = (value: string) => {
    setMessage(value);

    // Ajustement automatique de la hauteur du textarea (1 à 5 lignes)
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
    }

    if (!canChat) return;

    if (value.trim()) {
      if (!isTypingRef.current && typeof startTyping === "function") {
        startTyping(eventId);
        isTypingRef.current = true;
      }
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        stopTypingNow();
      }, 2500);
    } else {
      stopTypingNow();
    }
  };

  // Envoi d'un message déjà affiché (nouveau ou renvoi après échec).
  const deliver = useCallback(
    (clientId: string, text: string) => {
      const handleAck = (response: SendMessageAck) => {
        if (response.ok) {
          upsertServerMessage(response.message);
          return;
        }
        setMessages((currentMessages) =>
          currentMessages.map((item) =>
            item.clientId === clientId ? { ...item, status: "failed" } : item,
          ),
        );
        setSocketError(response.error);
      };

      const sent = sendMessage({
        eventId,
        text,
        clientId,
        onAck: handleAck,
      });
      if (!sent) handleAck({ ok: false, error: "Message invalide." });
    },
    [eventId, upsertServerMessage],
  );

  const handleSendMessage = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();

      const content = message.trim();
      if (!content || !canChat) return;

      stopTypingNow();

      const clientId = newClientId();
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: `local-${clientId}`,
          clientId,
          text: content,
          senderId: currentUserId,
          sender: currentUser,
          self: true,
          createdAt: new Date().toISOString(),
          status: "pending",
        },
      ]);
      setMessage("");
      setSocketError("");
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
      deliver(clientId, content);
    },
    [canChat, currentUser, currentUserId, deliver, message, stopTypingNow],
  );

  // Entrée envoie le message (ordinateur et mobile) ; Maj+Entrée ajoute une
  // ligne. Pas d'envoi pendant une composition (accents, saisie prédictive).
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      formRef.current?.requestSubmit();
    }
  };

  const handleRetry = (failedMessage: ChatMessage) => {
    if (!failedMessage.clientId) return;
    setSocketError("");
    setMessages((currentMessages) =>
      currentMessages.map((item) =>
        item.clientId === failedMessage.clientId
          ? { ...item, status: "pending" }
          : item,
      ),
    );
    deliver(failedMessage.clientId, failedMessage.text);
  };

  const typingSummary =
    typingUsers.length === 1
      ? `${typingUsers[0].userName} est en train d'écrire…`
      : typingUsers.length > 1
        ? `${typingUsers.length} personnes écrivent…`
        : "";

  return (
    <section className={styles.container} aria-label="Conversation">
      <div ref={chatRef} className={styles.chatBox} aria-live="polite">
        <p className={styles.chatNotice}>
          <Lock size={12} aria-hidden="true" />
          <span>
            Chat réservé aux détenteurs de billets et à l&apos;organisateur.
            Restez bienveillants.
          </span>
        </p>

        {canChat && messages.length === 0 && (
          <div className={styles.noMessages}>
            <p>Aucun message pour le moment.</p>
            <span>Lancez la discussion avec les participants !</span>
          </div>
        )}

        {canChat &&
          messages.map((chatMessage, index) => {
            const prevMessage = index > 0 ? messages[index - 1] : null;
            const currentDayKey = getDayKey(chatMessage.createdAt);
            const prevDayKey = prevMessage
              ? getDayKey(prevMessage.createdAt)
              : "";
            const showDateSep =
              Boolean(currentDayKey) && currentDayKey !== prevDayKey;

            const currentSenderKey = String(
              chatMessage.sender?.id ?? chatMessage.senderId ?? "",
            );
            const prevSenderKey = prevMessage
              ? String(prevMessage.sender?.id ?? prevMessage.senderId ?? "")
              : "";
            const isGrouped =
              !showDateSep &&
              !chatMessage.isSystem &&
              !prevMessage?.isSystem &&
              Boolean(currentSenderKey) &&
              currentSenderKey === prevSenderKey;

            const isOrganizer =
              !chatMessage.isSystem &&
              String(chatMessage.sender?.id || chatMessage.senderId) ===
                String(organizerId);

            return (
              <Fragment key={chatMessage.clientId || chatMessage.id}>
                {showDateSep && (
                  <div className={styles.daySeparator} role="separator">
                    <span className={styles.dayLine} />
                    <span className={styles.dayLabel}>
                      {formatDayLabel(chatMessage.createdAt)}
                    </span>
                    <span className={styles.dayLine} />
                  </div>
                )}

                {chatMessage.isSystem ? (
                  <article className={styles.systemMessage}>
                    <p className={styles.text}>{chatMessage.text}</p>
                  </article>
                ) : chatMessage.self ? (
                  <article
                    className={`${styles.messageRow} ${styles.rowSelf} ${
                      isGrouped ? styles.grouped : ""
                    } ${chatMessage.status === "pending" ? styles.pending : ""} ${
                      chatMessage.status === "failed" ? styles.failed : ""
                    }`}
                  >
                    <div className={styles.bubbleWrap}>
                      <div className={`${styles.bubble} ${styles.myBubble}`}>
                        <p className={styles.text}>{chatMessage.text}</p>
                      </div>
                      {chatMessage.status === "failed" ? (
                        <button
                          type="button"
                          className={styles.retryButton}
                          onClick={() => handleRetry(chatMessage)}
                        >
                          <RotateCcw size={13} aria-hidden="true" />
                          Non envoyé · Réessayer
                        </button>
                      ) : (
                        <div className={styles.metaRowSelf}>
                          <time
                            className={styles.date}
                            dateTime={chatMessage.createdAt}
                          >
                            {chatMessage.status === "pending"
                              ? "Envoi…"
                              : formatTime(chatMessage.createdAt)}
                          </time>
                          {chatMessage.status !== "pending" && (
                            <CheckCheck
                              size={13}
                              className={styles.sentCheck}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                ) : (
                  <article
                    className={`${styles.messageRow} ${styles.rowOther} ${
                      isGrouped ? styles.grouped : ""
                    }`}
                  >
                    <div className={styles.avatarSlot}>
                      {!isGrouped &&
                        (chatMessage.sender?.photo ? (
                          <Image
                            src={chatMessage.sender.photo}
                            alt=""
                            width={32}
                            height={32}
                            className={styles.avatarImg}
                          />
                        ) : (
                          <span
                            className={`${styles.avatarFallback} ${
                              isOrganizer ? styles.avatarOrganizer : ""
                            }`}
                          >
                            {getSenderInitials(chatMessage.sender)}
                          </span>
                        ))}
                    </div>

                    <div className={styles.bubbleWrap}>
                      {!isGrouped && (
                        <div className={styles.senderInfo}>
                          <span className={styles.senderName}>
                            {getSenderDisplayName(chatMessage.sender)}
                          </span>
                          {isOrganizer && (
                            <span className={styles.creatorBadge}>
                              <BadgeCheck size={12} aria-hidden="true" />
                              Organisateur
                            </span>
                          )}
                        </div>
                      )}

                      <div
                        className={`${styles.bubble} ${
                          isOrganizer
                            ? styles.organizerBubble
                            : styles.otherBubble
                        }`}
                      >
                        <p className={styles.text}>{chatMessage.text}</p>
                      </div>

                      <time
                        className={styles.date}
                        dateTime={chatMessage.createdAt}
                      >
                        {formatTime(chatMessage.createdAt)}
                      </time>
                    </div>
                  </article>
                )}
              </Fragment>
            );
          })}

        {typingUsers.length > 0 && (
          <div className={styles.typingRow} aria-label={typingSummary}>
            <div className={styles.typingBubble}>
              <span className={styles.typingDot} />
              <span className={styles.typingDot} />
              <span className={styles.typingDot} />
            </div>
            <span className={styles.typingLabel}>{typingSummary}</span>
          </div>
        )}
      </div>

      <div className={styles.inputBox}>
        {socketError && (
          <p className={styles.errorMessage} role="alert">
            {socketError}
          </p>
        )}
        {canChat ? (
          <form
            ref={formRef}
            onSubmit={handleSendMessage}
            className={styles.composerForm}
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={message}
              onChange={(event) => handleInputChange(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Écrire un message…"
              aria-label="Votre message"
              enterKeyHint="send"
              autoComplete="off"
              maxLength={2000}
              className={styles.composerTextarea}
            />
            {message.length > 1600 && (
              <span className={styles.characterCount} aria-live="polite">
                {message.length}/2000
              </span>
            )}
            <button
              type="submit"
              disabled={!message.trim()}
              aria-label="Envoyer le message"
              title="Envoyer"
              className={styles.sendButton}
            >
              <SendHorizontal size={18} aria-hidden="true" />
            </button>
          </form>
        ) : (
          <p className={styles.accessMessage}>
            Vous devez détenir un billet pour cet événement afin de participer à
            la discussion.
          </p>
        )}
      </div>
    </section>
  );
}
