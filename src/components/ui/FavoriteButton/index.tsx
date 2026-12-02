"use client";

import { usePathname, useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { Heart } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getFavoriteIds, toggleFavorite } from "@/actions/billetterie";
import { useAuth } from "@/hooks/useAuth";
import { useNotification } from "@/components/Notification/NotificationProvider";
import styles from "./style.module.scss";

export const favoritesKey = ["favorites", "ids"] as const;

/** Favoris de l'utilisateur connecté (liste d'identifiants partagée). */
export function useFavoriteIds() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: favoritesKey,
    queryFn: getFavoriteIds,
    enabled: isAuthenticated,
    staleTime: 60 * 1000,
  });
}

/**
 * Bouton « favori » (cœur). Visiteur non connecté : renvoyé vers la
 * connexion puis ramené sur la page. Ne déclenche pas le lien parent.
 */
export default function FavoriteButton({
  eventId,
  eventTitle,
  variant = "overlay",
}: {
  eventId: number;
  eventTitle: string;
  /** overlay : rond blanc sur une image ; inline : bouton avec libellé ; dark : pastille sombre. */
  variant?: "overlay" | "inline" | "dark";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const { notify } = useNotification() as {
    // eslint-disable-next-line no-unused-vars
    notify: (message: string, type?: "success" | "error" | "info") => void;
  };
  const { data: ids } = useFavoriteIds();
  const active = Boolean(ids?.includes(eventId));

  const mutation = useMutation({
    mutationFn: (add: boolean) => toggleFavorite(eventId, add),
    onMutate: async (add) => {
      await queryClient.cancelQueries({ queryKey: favoritesKey });
      const previous = queryClient.getQueryData<number[] | null>(favoritesKey);
      queryClient.setQueryData<number[]>(favoritesKey, (current) => {
        const list = current || [];
        return add ? [...list, eventId] : list.filter((id) => id !== eventId);
      });
      return { previous };
    },
    onSuccess: (result, add, context) => {
      if (!result.ok) {
        queryClient.setQueryData(favoritesKey, context?.previous ?? null);
        notify(result.message || "Action impossible.", "error");
        return;
      }
      queryClient.setQueryData(favoritesKey, result.data ?? []);
      queryClient.invalidateQueries({ queryKey: ["favorites", "events"] });
      notify(
        add ? "Ajouté à vos favoris." : "Retiré de vos favoris.",
        add ? "success" : "info",
      );
    },
    onError: (_error, _add, context) => {
      queryClient.setQueryData(favoritesKey, context?.previous ?? null);
      notify("Action impossible, réessayez.", "error");
    },
  });

  const onClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isAuthenticated) {
      router.push(`/auth/login?from=${encodeURIComponent(pathname || "/")}`);
      return;
    }
    mutation.mutate(!active);
  };

  const label = active
    ? `Retirer « ${eventTitle} » des favoris`
    : `Ajouter « ${eventTitle} » aux favoris`;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={mutation.isPending}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`${styles.button} ${styles[variant]} ${active ? styles.active : ""}`}
    >
      <Heart aria-hidden="true" />
      {variant === "inline" && (
        <span>{active ? "Dans vos favoris" : "Ajouter aux favoris"}</span>
      )}
      {variant === "dark" && <span>{active ? "Favori" : "Favori"}</span>}
    </button>
  );
}
