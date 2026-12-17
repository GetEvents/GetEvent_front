import { redirect } from "next/navigation";
import { getTokenFromCookie } from "@/actions/auth/authActions";
import { getEventByUser } from "@/actions/event";
import { getAllParticipantByUser } from "@/actions/participant";
import { getMutedChatEventIds } from "@/actions/message";
import { getCurrentUser, getEventDetails } from "@/lib/server-data";
import MessagesWorkspace, { type ConversationItem } from "./MessagesWorkspace";

type MessagePageProps = {
  searchParams: Promise<{
    eventId?: string | string[];
    c?: string | string[];
  }>;
};

const MAX_CONVERSATIONS = 20;

export default async function MessagePage({ searchParams }: MessagePageProps) {
  const params = await searchParams;
  const rawId = params.eventId ?? params.c;
  const eventIdValue = Array.isArray(rawId) ? rawId[0] : rawId;
  const parsedEventId = Number(eventIdValue);
  const requestedEventId =
    Number.isInteger(parsedEventId) && parsedEventId > 0 ? parsedEventId : null;

  const [userResponse, token] = await Promise.all([
    getCurrentUser(),
    getTokenFromCookie(),
  ]);

  if (!userResponse?.user || !token) {
    const redirectTarget = requestedEventId
      ? `/messages?eventId=${requestedEventId}`
      : "/messages";
    redirect(`/auth/login?from=${encodeURIComponent(redirectTarget)}`);
  }

  const user = userResponse.user;
  const isOrganizerOrAdmin =
    user.role === "ORGANISATEUR" || user.role === "ADMIN";

  // Charge en parallèle les participations et les événements organisés.
  const [participationsRes, createdEvents, mutedEventIds] = await Promise.all([
    getAllParticipantByUser().catch(() => null),
    isOrganizerOrAdmin ? getEventByUser().catch(() => []) : Promise.resolve([]),
    getMutedChatEventIds().catch(() => []),
  ]);

  const candidateIds = new Set<number>();
  if (requestedEventId) {
    candidateIds.add(requestedEventId);
  }

  const tickets = Array.isArray(participationsRes?.participant)
    ? participationsRes.participant
    : [];
  for (const ticket of tickets) {
    if (ticket.status?.toUpperCase() === "CANCELLED") continue;
    const id = Number(ticket.event?.id ?? ticket.eventId);
    if (Number.isInteger(id) && id > 0) {
      candidateIds.add(id);
    }
  }

  for (const created of createdEvents) {
    const id = Number(created.id);
    if (Number.isInteger(id) && id > 0) {
      candidateIds.add(id);
    }
  }

  const eventIds = Array.from(candidateIds).slice(0, MAX_CONVERSATIONS);

  const detailedEvents = await Promise.all(
    eventIds.map((id) => getEventDetails(id).catch(() => null)),
  );

  const conversations: ConversationItem[] = [];
  for (const event of detailedEvents) {
    if (!event) continue;

    const activeTickets = (event.tickets || []).filter(
      (t) => t.status?.toUpperCase() !== "CANCELLED",
    );
    const hasTicket = activeTickets.some(
      (t) => String(t.userId) === String(user.id),
    );
    const canChat =
      user.role === "ADMIN" ||
      String(user.id) === String(event.organisateurId) ||
      hasTicket;

    // On inclut l'événement si l'utilisateur peut y discuter ou s'il l'a demandé explicitement.
    if (!canChat && event.id !== requestedEventId) continue;

    const organizerName =
      [event.organisateur?.prenom, event.organisateur?.nom]
        .filter(Boolean)
        .join(" ") || "Organisateur";

    const uniqueMembers = new Set<string>();
    if (event.organisateurId) uniqueMembers.add(String(event.organisateurId));
    for (const t of activeTickets) {
      if (t.userId) uniqueMembers.add(String(t.userId));
    }

    conversations.push({
      id: event.id,
      title: event.title,
      image: event.image,
      category: event.category,
      organizerId: event.organisateurId,
      organizerName,
      memberCount: Math.max(
        uniqueMembers.size,
        event.soldCount ?? activeTickets.length,
      ),
      canChat,
      messages: [...(event.messages || [])].sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      ),
    });
  }

  return (
    <MessagesWorkspace
      conversations={conversations}
      initialEventId={requestedEventId}
      initialMutedIds={mutedEventIds}
      token={token}
      currentUser={{
        id: user.id,
        prenom: user.prenom,
        nom: user.nom,
        photo: user.photo,
      }}
    />
  );
}
