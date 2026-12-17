"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  BellOff,
  CalendarDays,
  Compass,
  Info,
  MessageCircle,
  Search,
} from "lucide-react";
import type { User } from "@/actions/types/auth";
import { useNotification } from "@/components/Notification/NotificationProvider";
import {
  type ConnectionStatus,
  getSocket,
  onConnectionStatusChange,
  onChatMessage,
  onMessageReceived,
} from "@/socket";
import { useVisualViewportHeight } from "@/hooks/useVisualViewportHeight";
import { setChatMuted } from "@/actions/message";
import MessageClient from "./MessageClient";
import styles from "./style.module.scss";

export type ConversationMessage = {
  id: number | string;
  text: string;
  createdAt: string;
  senderId: number;
  sender?: Partial<Pick<User, "id" | "nom" | "prenom" | "photo">>;
};

export type ConversationItem = {
  id: number;
  title: string;
  image?: string | null;
  category?: string | null;
  organizerId: number;
  organizerName: string;
  memberCount: number;
  canChat: boolean;
  messages: ConversationMessage[];
};

type MessagesWorkspaceProps = {
  conversations: ConversationItem[];
  initialEventId: number | null;
  /** Discussions dont les notifications push sont coupées (côté serveur). */
  initialMutedIds?: number[];
  token: string;
  currentUser: Pick<User, "id" | "nom" | "prenom" | "photo">;
};

const PREFS_EVENT = "ge-chat-prefs-change";

const subscribePrefs = (callback: () => void) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(PREFS_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(PREFS_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
};

const readStorageString = (key: string, fallback: string): string => {
  if (typeof window === "undefined") return fallback;
  try {
    return window.localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
};

const writeStorageJson = (key: string, value: unknown) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(PREFS_EVENT));
  } catch {
    // Stockage local indisponible (navigation privée stricte).
  }
};

const formatPreviewTime = (isoDate?: string): string => {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffDays === 0) {
    return date.toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  if (diffDays === 1) return "Hier";
  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });
};

const getLastTimestamp = (conv: ConversationItem): number => {
  const last = conv.messages[conv.messages.length - 1];
  if (!last?.createdAt) return 0;
  const time = new Date(last.createdAt).getTime();
  return Number.isNaN(time) ? 0 : time;
};

export default function MessagesWorkspace({
  conversations: initialConversations,
  initialEventId,
  initialMutedIds = [],
  token,
  currentUser,
}: MessagesWorkspaceProps) {
  const { notify } = useNotification() as {
    // eslint-disable-next-line no-unused-vars
    notify: (msg: string, type?: string) => void;
  };
  // Hauteur visible (clavier compris) : le fil ne laisse pas de vide entre
  // le champ de saisie et le clavier sur iPhone.
  useVisualViewportHeight();
  const [conversations, setConversations] =
    useState<ConversationItem[]>(initialConversations);
  const conversationsRef = useRef(conversations);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("connecting");

  // Sur bureau, on sélectionne automatiquement la première conversation si aucun
  // eventId n'est passé ; sur mobile, on reste d'abord sur la liste.
  const [activeId, setActiveId] = useState<number | null>(() => {
    if (
      initialEventId &&
      initialConversations.some((c) => c.id === initialEventId)
    ) {
      return initialEventId;
    }
    return initialConversations[0]?.id ?? null;
  });
  const [mobileShowThread, setMobileShowThread] = useState<boolean>(() =>
    Boolean(
      initialEventId &&
      initialConversations.some((c) => c.id === initialEventId),
    ),
  );

  const readStorageKey = `ge_chat_last_read_${currentUser.id}`;

  const readMapRaw = useSyncExternalStore(
    subscribePrefs,
    () => readStorageString(readStorageKey, "{}"),
    () => "{}",
  );

  const readMap = useMemo<Record<string, number>>(() => {
    try {
      return JSON.parse(readMapRaw) as Record<string, number>;
    } catch {
      return {};
    }
  }, [readMapRaw]);

  // Sourdine enregistrée côté serveur : le backend n'envoie plus de push
  // pour les nouveaux messages de ces discussions, sur tous les appareils.
  const [mutedIds, setMutedIds] = useState<number[]>(initialMutedIds);
  const [mutePending, setMutePending] = useState(false);

  const markConversationRead = useCallback(
    (eventId: number) => {
      const currentRaw = readStorageString(readStorageKey, "{}");
      let map: Record<string, number> = {};
      try {
        map = JSON.parse(currentRaw) as Record<string, number>;
      } catch {
        map = {};
      }
      // Au moins la date du dernier message reçu : l'horloge du téléphone peut
      // retarder sur celle du serveur, qui date les messages.
      const latest = conversationsRef.current
        .find((c) => c.id === eventId)
        ?.messages.reduce((max, m) => {
          const ts = new Date(m.createdAt).getTime();
          return Number.isNaN(ts) ? max : Math.max(max, ts);
        }, 0);
      map[String(eventId)] = Math.max(Date.now(), latest ?? 0);
      writeStorageJson(readStorageKey, map);
    },
    [readStorageKey],
  );

  // Marque la conversation ouverte comme lue au chargement et au changement.
  useEffect(() => {
    if (activeId) {
      markConversationRead(activeId);
    }
  }, [activeId, markConversationRead]);

  // Connexion Socket.IO + statut temps réel.
  useEffect(() => {
    getSocket(token);
    const unsubscribeStatus = onConnectionStatusChange((status) => {
      setConnectionStatus(status);
    });
    return () => {
      unsubscribeStatus();
    };
  }, [token]);

  // Synchronise la liste lorsqu'un message arrive (depuis MessageClient ou un autre fil).
  const appendMessageToConversation = useCallback(
    (eventId: number, newMessage: ConversationMessage) => {
      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== eventId) return conv;
          if (
            conv.messages.some((m) => String(m.id) === String(newMessage.id))
          ) {
            return conv;
          }
          return {
            ...conv,
            messages: [...conv.messages, newMessage],
          };
        }),
      );
      if (eventId === activeId) {
        markConversationRead(eventId);
      }
    },
    [activeId, markConversationRead],
  );

  useEffect(() => {
    // Conversation ouverte (salon) et autres conversations (canal personnel) :
    // un même message peut arriver par les deux, le doublon est ignoré.
    const handleReceived = (
      received: Parameters<Parameters<typeof onMessageReceived>[0]>[0],
    ) => {
      const senderPrenom = received.senderName?.trim().split(/\s+/)[0] || "";
      const senderNom =
        received.senderName?.trim().split(/\s+/).slice(1).join(" ") || "";

      appendMessageToConversation(Number(received.eventId), {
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
    };
    const unsubscribeRoom = onMessageReceived(handleReceived);
    const unsubscribeAll = onChatMessage(handleReceived);

    return () => {
      unsubscribeRoom();
      unsubscribeAll();
    };
  }, [appendMessageToConversation]);

  // Sur mobile, masque la barre flottante du bas quand un fil est ouvert pour
  // ne pas recouvrir le champ d'écriture.
  useEffect(() => {
    const syncBodyClass = () => {
      const isMobile = window.innerWidth <= 768;
      if (isMobile && mobileShowThread && activeId) {
        document.body.classList.add("hide-sidebar");
      } else {
        document.body.classList.remove("hide-sidebar");
      }
    };
    syncBodyClass();
    window.addEventListener("resize", syncBodyClass);
    return () => {
      window.removeEventListener("resize", syncBodyClass);
      document.body.classList.remove("hide-sidebar");
    };
  }, [mobileShowThread, activeId]);

  const getUnreadCount = useCallback(
    (conv: ConversationItem): number => {
      if (conv.id === activeId && mobileShowThread) return 0;
      // Conversation jamais ouverte : tous les messages des autres sont non
      // lus (avant, elle comptait 0 et l'onglet « Non lues » restait vide).
      const lastRead = readMap[String(conv.id)] ?? 0;
      return conv.messages.filter((m) => {
        if (String(m.senderId) === String(currentUser.id)) return false;
        const ts = new Date(m.createdAt).getTime();
        return !Number.isNaN(ts) && ts > lastRead;
      }).length;
    },
    [activeId, currentUser.id, mobileShowThread, readMap],
  );

  const totalUnreadConversations = useMemo(
    () => conversations.filter((c) => getUnreadCount(c) > 0).length,
    [conversations, getUnreadCount],
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...conversations]
      .filter((conv) => {
        if (filter === "unread" && getUnreadCount(conv) === 0) return false;
        if (!q) return true;
        return (
          conv.title.toLowerCase().includes(q) ||
          conv.organizerName.toLowerCase().includes(q) ||
          (conv.category || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => getLastTimestamp(b) - getLastTimestamp(a));
  }, [conversations, filter, getUnreadCount, searchQuery]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [activeId, conversations],
  );

  const isActiveMuted = activeConversation
    ? mutedIds.includes(activeConversation.id)
    : false;

  const handleSelectConversation = (eventId: number) => {
    setActiveId(eventId);
    setMobileShowThread(true);
    markConversationRead(eventId);

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("eventId", String(eventId));
      window.history.replaceState(null, "", url.toString());
    }
  };

  const handleBackToList = () => {
    setMobileShowThread(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("eventId");
      window.history.replaceState(null, "", url.toString());
    }
  };

  const handleToggleMute = async () => {
    if (!activeConversation || mutePending) return;
    const id = activeConversation.id;
    const muting = !mutedIds.includes(id);
    const previous = mutedIds;
    setMutedIds(
      muting ? [...mutedIds, id] : mutedIds.filter((item) => item !== id),
    );
    setMutePending(true);
    const result = await setChatMuted(id, muting).catch(() => ({
      success: false,
    }));
    setMutePending(false);
    if (!result.success) {
      setMutedIds(previous);
      notify("Impossible de modifier les notifications. Réessayez.", "error");
      return;
    }
    notify(
      muting
        ? "Notifications coupées pour cette conversation."
        : "Notifications réactivées pour cette conversation.",
      "info",
    );
  };

  const statusMeta =
    connectionStatus === "connected"
      ? { label: "En ligne", className: styles.statusOnline }
      : connectionStatus === "connecting"
        ? { label: "Connexion…", className: styles.statusConnecting }
        : { label: "Hors ligne", className: styles.statusOffline };

  return (
    <main className={styles.workspacePage}>
      <h1 className={styles.srOnly}>Messages</h1>

      <div
        className={`${styles.shell} ${
          mobileShowThread && activeConversation ? styles.mobileThreadOpen : ""
        }`}
      >
        {/* ---- COLONNE GAUCHE : LISTE DES CONVERSATIONS ---- */}
        <section className={styles.listPane} aria-labelledby="messages-list">
          <div className={styles.listHeader}>
            <div className={styles.listTitleRow}>
              <h2 id="messages-list" className={styles.listTitle}>
                Messages
              </h2>
              <span className={`${styles.statusBadge} ${statusMeta.className}`}>
                <span className={styles.statusDot} aria-hidden="true" />
                {statusMeta.label}
              </span>
            </div>

            <label className={styles.searchBox}>
              <Search size={15} aria-hidden="true" />
              <span className={styles.srOnly}>Rechercher une conversation</span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un événement…"
                className={styles.searchInput}
              />
            </label>

            <div
              className={styles.filterRow}
              role="group"
              aria-label="Filtrer les conversations"
            >
              <button
                type="button"
                className={`${styles.filterPill} ${
                  filter === "all" ? styles.filterActive : ""
                }`}
                aria-pressed={filter === "all"}
                onClick={() => setFilter("all")}
              >
                Toutes
                <span className={styles.filterBadge}>
                  {conversations.length}
                </span>
              </button>
              <button
                type="button"
                className={`${styles.filterPill} ${
                  filter === "unread" ? styles.filterActive : ""
                }`}
                aria-pressed={filter === "unread"}
                onClick={() => setFilter("unread")}
              >
                Non lues
                {totalUnreadConversations > 0 && (
                  <span className={styles.filterBadge}>
                    {totalUnreadConversations}
                  </span>
                )}
              </button>
            </div>
          </div>

          <ul className={styles.convList} role="list">
            {filteredConversations.length > 0 ? (
              filteredConversations.map((conv) => {
                const isSelected = conv.id === activeId;
                const unread = getUnreadCount(conv);
                const lastMsg = conv.messages[conv.messages.length - 1];
                const lastSenderIsMe =
                  lastMsg &&
                  String(lastMsg.senderId) === String(currentUser.id);
                const lastSenderIsOrg =
                  lastMsg &&
                  String(lastMsg.senderId) === String(conv.organizerId);
                const lastSenderFirstName =
                  lastMsg?.sender?.prenom ||
                  lastMsg?.sender?.nom ||
                  "Participant";

                return (
                  <li key={conv.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectConversation(conv.id)}
                      aria-current={isSelected ? "true" : undefined}
                      className={`${styles.convItem} ${
                        isSelected ? styles.convItemActive : ""
                      }`}
                    >
                      <span className={styles.convThumb}>
                        {conv.image ? (
                          <Image
                            src={conv.image}
                            alt=""
                            width={48}
                            height={48}
                            className={styles.convImg}
                          />
                        ) : (
                          <span className={styles.convImgFallback}>
                            <CalendarDays size={18} aria-hidden="true" />
                          </span>
                        )}
                      </span>

                      <span className={styles.convBody}>
                        <span className={styles.convTopRow}>
                          <span className={styles.convTitle}>{conv.title}</span>
                          {lastMsg && (
                            <span
                              className={`${styles.convTime} ${
                                unread > 0 ? styles.convTimeUnread : ""
                              }`}
                            >
                              {formatPreviewTime(lastMsg.createdAt)}
                            </span>
                          )}
                        </span>

                        <span className={styles.convBottomRow}>
                          <span
                            className={`${styles.convPreview} ${
                              unread > 0 ? styles.convPreviewUnread : ""
                            }`}
                          >
                            {lastMsg ? (
                              <>
                                {lastSenderIsMe ? (
                                  <span className={styles.previewPrefix}>
                                    Vous :{" "}
                                  </span>
                                ) : lastSenderIsOrg ? (
                                  <span className={styles.previewOrg}>
                                    {conv.organizerName} :{" "}
                                  </span>
                                ) : (
                                  <span className={styles.previewPrefix}>
                                    {lastSenderFirstName} :{" "}
                                  </span>
                                )}
                                {lastMsg.text}
                              </>
                            ) : (
                              <span className={styles.previewEmpty}>
                                Aucun message - lancez la discussion
                              </span>
                            )}
                          </span>

                          {unread > 0 && (
                            <span
                              className={styles.unreadPill}
                              aria-label={`${unread} non lus`}
                            >
                              {unread}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })
            ) : (
              <li className={styles.listEmpty}>
                <div className={styles.emptyIconCircle}>
                  <MessageCircle size={24} aria-hidden="true" />
                </div>
                <p className={styles.emptyHeading}>
                  {conversations.length === 0
                    ? "Aucune conversation"
                    : filter === "unread"
                      ? "Aucun message non lu"
                      : "Aucun résultat"}
                </p>
                <p className={styles.emptySubtext}>
                  {conversations.length === 0
                    ? "Inscrivez-vous à un événement pour accéder à son chat en direct."
                    : "Essayez un autre mot-clé ou affichez toutes les conversations."}
                </p>
                {conversations.length === 0 && (
                  <Link href="/events" className={styles.emptyCta}>
                    <Compass size={15} aria-hidden="true" />
                    <span>Découvrir les événements</span>
                  </Link>
                )}
              </li>
            )}
          </ul>
        </section>

        {/* ---- COLONNE DROITE : FIL DE DISCUSSION ---- */}
        <section
          className={styles.threadPane}
          aria-labelledby="active-thread-title"
        >
          {activeConversation ? (
            <>
              <header className={styles.threadHeader}>
                <button
                  type="button"
                  onClick={handleBackToList}
                  className={styles.backButton}
                  aria-label="Retour aux conversations"
                >
                  <ArrowLeft size={19} aria-hidden="true" />
                </button>

                <Link
                  href={`/events/${activeConversation.id}`}
                  className={styles.threadThumbLink}
                  aria-label={`Voir ${activeConversation.title}`}
                >
                  {activeConversation.image ? (
                    <Image
                      src={activeConversation.image}
                      alt=""
                      width={42}
                      height={42}
                      className={styles.threadImg}
                    />
                  ) : (
                    <span className={styles.threadImgFallback}>
                      <CalendarDays size={18} aria-hidden="true" />
                    </span>
                  )}
                </Link>

                <div className={styles.threadHeaderInfo}>
                  <h2 id="active-thread-title" className={styles.threadTitle}>
                    {activeConversation.title}
                  </h2>
                  <p className={styles.threadMeta}>
                    <span className={styles.metaDot} aria-hidden="true" />
                    <span>
                      {activeConversation.memberCount > 0
                        ? `${activeConversation.memberCount} participant${activeConversation.memberCount > 1 ? "s" : ""}`
                        : "Discussion d'événement"}
                      {activeConversation.category
                        ? ` · ${activeConversation.category}`
                        : ""}
                    </span>
                  </p>
                </div>

                <div className={styles.threadActions}>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    disabled={mutePending}
                    aria-pressed={isActiveMuted}
                    aria-label={
                      isActiveMuted
                        ? "Réactiver les notifications"
                        : "Couper les notifications"
                    }
                    title={
                      isActiveMuted
                        ? "Réactiver les notifications"
                        : "Couper les notifications"
                    }
                    className={`${styles.iconActionBtn} ${
                      isActiveMuted ? styles.iconActionMuted : ""
                    }`}
                  >
                    {isActiveMuted ? (
                      <BellOff size={18} aria-hidden="true" />
                    ) : (
                      <Bell size={18} aria-hidden="true" />
                    )}
                  </button>

                  <Link
                    href={`/events/${activeConversation.id}`}
                    aria-label="Voir la fiche de l'événement"
                    title="Voir l'événement"
                    className={styles.iconActionBtn}
                  >
                    <Info size={18} aria-hidden="true" />
                  </Link>
                </div>
              </header>

              <MessageClient
                key={activeConversation.id}
                eventId={activeConversation.id}
                token={token}
                currentUserId={currentUser.id}
                currentUser={currentUser}
                organizerId={activeConversation.organizerId}
                canChat={activeConversation.canChat}
                initialMessages={activeConversation.messages}
                onMessageActivity={appendMessageToConversation}
              />
            </>
          ) : (
            <div className={styles.threadPlaceholder}>
              <div className={styles.emptyIconCircle}>
                <MessageCircle size={28} aria-hidden="true" />
              </div>
              <h2 id="active-thread-title">
                Vos discussions d&apos;événements
              </h2>
              <p>
                Sélectionnez un événement dans la liste ou inscrivez-vous à une
                sortie pour échanger en direct avec l&apos;organisateur et les
                participants.
              </p>
              <Link href="/events" className={styles.emptyCta}>
                <Compass size={15} aria-hidden="true" />
                <span>Explorer les sorties</span>
              </Link>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
