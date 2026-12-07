"use client";

import React, { Suspense } from "react";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { getUser, setTokenInCookie } from "@/actions/auth/authActions";
import ButtonComponent from "@/components/ui/button/button";
import Loading from "@/components/ui/Loading";
import { useAuth } from "@/hooks/useAuth";
import { hasPendingEventDraft } from "@/lib/event-draft";
import styles from "./style.module.scss";

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuth();
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const handleCallback = async () => {
      try {
        const token = searchParams.get("token");
        const refreshToken = searchParams.get("refreshToken");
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

        // Vérifier la présence du token
        if (!token || !refreshToken) {
          setError("Jetons d'authentification manquants");
          setIsLoading(false);
          return;
        }

        // Valider le token (format simple JWT check)
        if (
          token.split(".").length !== 3 ||
          refreshToken.split(".").length !== 3
        ) {
          setError("Jetons invalides");
          setIsLoading(false);
          return;
        }

        // Sauvegarder le token puis hydrater le profil utilisateur avant redirection
        await setTokenInCookie(token, refreshToken);
        const profileResponse = await getUser();
        if (profileResponse?.user) {
          setUser(profileResponse.user);
        }

        // Rechargement propre pour vider le cache routeur et synchroniser le layout serveur
        // Brouillon d'événement en attente : retour au formulaire.
        window.location.replace(
          hasPendingEventDraft() ? "/events/new" : "/events",
        );
      } catch {
        setError("Une erreur est survenue lors du traitement du callback");
        setIsLoading(false);
      }
    };

    handleCallback();
  }, [searchParams, setUser]);

  if (isLoading) {
    return <Loading />;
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
    <Suspense fallback={<Loading />}>
      <CallbackContent />
    </Suspense>
  );
}
