"use client";

import {
  keepPreviousData,
  mutationOptions,
  queryOptions,
  useMutation,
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
      mutationFn: ({ eventId, hidden }: { eventId: number; hidden: boolean }) =>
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

/** Masquer ou réafficher un événement. */
export function useEventVisibility() {
  const invalidateEvents = useEventMutationCache();
  return useMutation({
    ...eventMutations.visibility(),
    onSuccess: (result) => {
      if (!result.error) invalidateEvents();
    },
  });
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
