"use client";

import { useState, type FormEvent } from "react";
import { Star } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  getReviewEligibility,
  submitReview,
  type PublicReview,
  type ReviewSummary,
} from "@/actions/billetterie";
import { useAuth } from "@/hooks/useAuth";
import { useNotification } from "@/components/Notification/NotificationProvider";
import styles from "./EventReviews.module.scss";

const formatReviewDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
};

function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className={styles.stars} aria-label={`${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          width={size}
          height={size}
          aria-hidden="true"
          className={n <= Math.round(value) ? styles.starOn : styles.starOff}
        />
      ))}
    </span>
  );
}

/** Avis publiés d'un événement + formulaire pour les participants. */
export default function EventReviews({
  eventId,
  reviews,
  summary,
  isExpired,
}: {
  eventId: number;
  reviews: PublicReview[];
  summary: ReviewSummary | null;
  isExpired: boolean;
}) {
  const { isAuthenticated } = useAuth();
  const { notify } = useNotification() as {
    // eslint-disable-next-line no-unused-vars
    notify: (message: string, type?: "success" | "error" | "info") => void;
  };
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(false);

  const eligibility = useQuery({
    queryKey: ["reviews", "eligibility", eventId],
    queryFn: () => getReviewEligibility(eventId),
    enabled: isAuthenticated && isExpired,
  });

  const mutation = useMutation({
    mutationFn: () => submitReview({ eventId, rating, comment }),
    onSuccess: (result) => {
      notify(result.message || "", result.ok ? "success" : "error");
      if (result.ok) setSent(true);
    },
    onError: () => notify("Impossible d'envoyer votre avis.", "error"),
  });

  const canReview = Boolean(eligibility.data?.canReview) && !sent;
  const commentValid = comment.trim().length >= 10;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!rating) return notify("Choisissez une note.", "info");
    if (!commentValid)
      return notify("Votre avis doit faire au moins 10 caractères.", "info");
    mutation.mutate();
  };

  return (
    <div className={styles.wrapper}>
      {summary && summary.count > 0 ? (
        <div className={styles.summary}>
          <span className={styles.average}>
            {summary.average.toLocaleString("fr-FR")}
          </span>
          <div>
            <Stars value={summary.average} size={18} />
            <p className={styles.count}>
              {summary.count} avis vérifié{summary.count > 1 ? "s" : ""}
            </p>
          </div>
        </div>
      ) : (
        <p className={styles.empty}>
          {isExpired
            ? "Aucun avis pour le moment."
            : "Les participants pourront laisser un avis après l'événement."}
        </p>
      )}

      {reviews.length > 0 && (
        <ul className={styles.list}>
          {reviews.map((review) => (
            <li key={review.id} className={styles.item}>
              <div className={styles.itemHeader}>
                <span className={styles.author}>{review.authorName}</span>
                <Stars value={review.rating} />
              </div>
              <p className={styles.comment}>{review.comment}</p>
              <p className={styles.date}>
                {formatReviewDate(review.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}

      {sent && (
        <p className={styles.thanks}>
          Merci ! Votre avis sera publié après modération.
        </p>
      )}

      {canReview && (
        <form className={styles.form} onSubmit={onSubmit}>
          <p className={styles.formTitle}>Vous y étiez ? Donnez votre avis</p>
          <div
            className={styles.ratingPicker}
            role="radiogroup"
            aria-label="Votre note"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} étoile${n > 1 ? "s" : ""}`}
                className={styles.ratingBtn}
                onClick={() => setRating(n)}
              >
                <Star
                  aria-hidden="true"
                  className={n <= rating ? styles.starOn : styles.starOff}
                />
              </button>
            ))}
          </div>
          <label htmlFor={`review-${eventId}`} className={styles.srOnly}>
            Votre avis
          </label>
          <textarea
            id={`review-${eventId}`}
            className={styles.textarea}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Ambiance, organisation, accueil… (10 caractères minimum)"
            maxLength={1000}
            rows={4}
          />
          <button
            type="submit"
            className={styles.submit}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Envoi…" : "Publier mon avis"}
          </button>
        </form>
      )}
    </div>
  );
}
