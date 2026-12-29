"use client";

import {
  keepPreviousData,
  mutationOptions,
  queryOptions,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  addEvent,
  cancelEvent,
  deleteEvent,
  editEvent,
  getAllEvent,
  getEventById,
  getEventByUser,
  joinEvent,
  leaveEvent,
  setEventVisibility,
} from "@/actions/event";
import type { Event, EventFilters, TicketOrder } from "@/actions/types/event";
import { participantKeys } from "@/hooks/useParticipants";

export const eventKeys = {
  all: ["events"] as const,
  lists: () => [...eventKeys.all, "list"] as const,
  list: (filters: EventFilters = {}) =>
    [...eventKeys.lists(), filters] as const,
  details: () => [...eventKeys.all, "detail"] as const,
  detail: (eventId: number) => [...eventKeys.details(), eventId] as const,
  mine: () => [...eventKeys.all, "mine"] as const,
};

export async function fetchEvents(
  filters: EventFilters = {},
): Promise<Event[]> {
  const response = await getAllEvent(filters);
  if (response.error) throw new Error(response.error);
  return response.events;
}

export const eventQueries = {
  list: (filters: EventFilters = {}) =>
    queryOptions({
      queryKey: eventKeys.list(filters),
      queryFn: () => fetchEvents(filters),
      placeholderData: keepPreviousData,
      staleTime: 60 * 1000,
    }),

  detail: (eventId: number) =>
    queryOptions({
      queryKey: eventKeys.detail(eventId),
      queryFn: () => getEventById(eventId),
      enabled: Number.isInteger(eventId) && eventId > 0,
    }),

  mine: () =>
    queryOptions({
      queryKey: eventKeys.mine(),
      queryFn: getEventByUser,
    }),
};

const VISIBILITY_KEY = ["event-visibility"] as const;

export type VisibilityChange = {
  eventId: number;
  hidden: boolean;
  /** Un administrateur agit sur l'événement d'un autre organisateur. */
  byAdmin?: boolean;
};

type VisibilityState = Pick<Event, "hiddenAt" | "hiddenByAdmin">;

/** Change l'affichage d'un événement dans une liste en cache, sans la recharger. */
export function patchVisibility(
  data: unknown,
  eventId: number,
  state: VisibilityState,
): unknown {
  if (Array.isArray(data)) {
    return data.map((event) =>
      event?.id === eventId ? { ...event, ...state } : event,
    );
  }
  const list = (data as { events?: unknown } | undefined)?.events;
  return Array.isArray(list)
    ? { ...(data as object), events: patchVisibility(list, eventId, state) }
    : data;
}

/** État actuel de l'événement dans les listes en cache. */
function findVisibility(
  caches: unknown[],
  eventId: number,
): VisibilityState | undefined {
  for (const data of caches) {
    const list = Array.isArray(data)
      ? data
      : (data as { events?: Event[] } | undefined)?.events;
    const event = Array.isArray(list)
      ? list.find((item: Event) => item?.id === eventId)
      : undefined;
    if (event) {
      return { hiddenAt: event.hiddenAt, hiddenByAdmin: event.hiddenByAdmin };
    }
  }
  return undefined;
}

export const eventMutations = {
  create: () =>
    mutationOptions({
      mutationFn: (formData: FormData) => addEvent(null, formData),
    }),
  update: () =>
    mutationOptions({
      mutationFn: (formData: FormData) => editEvent(null, formData),
    }),
  delete: () =>
    mutationOptions({
      mutationFn: (eventId: number) => deleteEvent(eventId),
    }),
  cancel: () =>
    mutationOptions({
      mutationFn: (eventId: number) => cancelEvent(eventId),
    }),
  visibility: () =>
    mutationOptions({
      mutationKey: VISIBILITY_KEY,
      mutationFn: ({ eventId, hidden }: VisibilityChange) =>
        setEventVisibility(eventId, hidden),
    }),
  join: () =>
    mutationOptions({
      mutationFn: (
        param:
          | number
          | {
              eventId: number;
              quantity?: number;
              order?: Pick<TicketOrder, "items" | "attendees" | "acceptTerms">;
            },
      ) => {
        if (typeof param === "number") return joinEvent(param, 1);
        // Choix de billets transmis seulement s'il y en a (types, noms).
        return param.order
          ? joinEvent(param.eventId, param.quantity ?? 1, param.order)
          : joinEvent(param.eventId, param.quantity ?? 1);
      },
    }),
  leave: () =>
    mutationOptions({
      mutationFn: (ticketId: number) => leaveEvent(ticketId),
    }),
};

export function useEvents(filters: EventFilters = {}) {
  return useQuery(eventQueries.list(filters));
}

export function useEvent(eventId: number) {
  return useQuery(eventQueries.detail(eventId));
}

export function useMyEvents() {
  return useQuery(eventQueries.mine());
}

function useEventMutationCache() {
  const queryClient = useQueryClient();

  return () => {
    void queryClient.invalidateQueries({ queryKey: eventKeys.all });
  };
}

export function useCreateEvent() {
  const invalidateEvents = useEventMutationCache();
  return useMutation({
    ...eventMutations.create(),
    onSuccess: (result) => {
      if (!result.error) invalidateEvents();
    },
  });
}

export function useUpdateEvent() {
  const invalidateEvents = useEventMutationCache();
  return useMutation({
    ...eventMutations.update(),
    onSuccess: (result) => {
      if (!result.error) invalidateEvents();
    },
  });
}

export function useDeleteEvent() {
  const invalidateEvents = useEventMutationCache();
  return useMutation({
    ...eventMutations.delete(),
    onSuccess: (result) => {
      if (!result.error) invalidateEvents();
    },
  });
}

export function useCancelEvent() {
  const invalidateEvents = useEventMutationCache();
  return useMutation({
    ...eventMutations.cancel(),
    onSuccess: (result) => {
      if (!result.error) invalidateEvents();
    },
  });
}

/**
 * Masquer ou réafficher un événement. Les listes changent dès le clic, puis
 * reviennent en arrière si le serveur refuse.
 */
export function useEventVisibility() {
  const queryClient = useQueryClient();
  const invalidateEvents = useEventMutationCache();
  const patchLists = (eventId: number, state: VisibilityState) =>
    queryClient.setQueriesData({ queryKey: eventKeys.all }, (data: unknown) =>
      patchVisibility(data, eventId, state),
    );

  const mutation = useMutation({
    ...eventMutations.visibility(),
    onMutate: async ({ eventId, hidden, byAdmin = false }) => {
      // Une lecture déjà en route ramènerait l'ancien état.
      await queryClient.cancelQueries({ queryKey: eventKeys.all });
      const previous = findVisibility(
        queryClient
          .getQueriesData({ queryKey: eventKeys.all })
          .map(([, data]) => data),
        eventId,
      );
      patchLists(eventId, {
        hiddenAt: hidden ? new Date().toISOString() : null,
        hiddenByAdmin: hidden && byAdmin,
      });
      return { previous };
    },
    onSuccess: (result, { eventId }, context) => {
      if (result.error && context.previous) {
        patchLists(eventId, context.previous);
      }
    },
    onError: (_error, { eventId }, context) => {
      if (context?.previous) patchLists(eventId, context.previous);
    },
    onSettled: () => {
      // Relire après le dernier clic seulement, pour ne pas écraser les autres.
      if (queryClient.isMutating({ mutationKey: VISIBILITY_KEY }) === 1) {
        invalidateEvents();
      }
    },
  });

  /** Événements dont le changement est en cours d'enregistrement. */
  const pendingIds = useMutationState({
    filters: { mutationKey: VISIBILITY_KEY, status: "pending" },
    select: ({ state }) => (state.variables as VisibilityChange).eventId,
  });

  return { ...mutation, pendingIds };
}

export function useJoinEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    ...eventMutations.join(),
    onSuccess: (result) => {
      if (result.error) return;
      void queryClient.invalidateQueries({ queryKey: eventKeys.all });
      void queryClient.invalidateQueries({ queryKey: participantKeys.all });
    },
  });
}

export function useLeaveEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    ...eventMutations.leave(),
    onSuccess: (result) => {
      if (result.error) return;
      void queryClient.invalidateQueries({ queryKey: eventKeys.all });
      void queryClient.invalidateQueries({ queryKey: participantKeys.all });
      // Une désinscription payante crée une demande de remboursement.
      void queryClient.invalidateQueries({ queryKey: ["payments", "refunds"] });
    },
  });
}
