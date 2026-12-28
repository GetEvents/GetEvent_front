"use client";

import React, { Suspense } from "react";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { finishGoogleLogin } from "@/actions/auth/authActions";
import ButtonComponent from "@/components/ui/button/button";
import SessionOpening from "@/components/ui/SessionOpening";
import { hasPendingEventDraft } from "@/lib/event-draft";
import { hardRedirect } from "@/lib/hard-redirect";
import styles from "./style.module.scss";

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  // Le traitement ne doit tourner qu'une fois. Enregistrer les cookies
  // (action serveur) rafraîchit la page côté serveur, ce qui change
  // searchParams et relançait l'effet : chaque relance interrompait
  // l'enregistrement précédent, et la page restait sur « Chargement… ».
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const handleCallback = async () => {
      try {
        const code = searchParams.get("code");
        const error = searchParams.get("error");

        // Vérifier les erreurs de redirection
        if (error) {
          setError(
            error === "access_denied"
              ? "Accès refusé à l'authentification"
              : "Erreur d'authentification",
          );
          setIsLoading(false);
          return;
        }

        if (!code) {
          setError("Lien de connexion incomplet");
          setIsLoading(false);
          return;
        }

        // Enregistrer les jetons, puis recharger entièrement la page : le
        // layout serveur relit les cookies et charge le profil lui-même.
        // Brouillon d'événement en attente : retour au formulaire.
        const result = await finishGoogleLogin(code);
        if (result.error) {
          setError(result.message || "Connexion Google impossible");
          setIsLoading(false);
          return;
        }
        hardRedirect(hasPendingEventDraft() ? "/events/new" : "/events");
      } catch {
        setError("Une erreur est survenue lors du traitement du callback");
        setIsLoading(false);
      }
    };

    handleCallback();
  }, [searchParams]);

  if (isLoading) {
    return <SessionOpening />;
  }

  if (error) {
    return (
      <main className={styles.callbackPage}>
        <section className={styles.errorCard}>
          <h1 className={styles.errorTitle}>Erreur d&apos;authentification</h1>
          <p className={styles.errorMessage}>{error}</p>
          <ButtonComponent
            type="button"
            disabled={false}
            label="Retour à la connexion"
            onClick={() => router.push("/auth/login")}
            className={styles.loginButton}
          />
        </section>
      </main>
    );
  }

  return null;
}

export default function CallbackPage() {
  return (
    <Suspense fallback={<SessionOpening />}>
      <CallbackContent />
    </Suspense>
  );
}
