"use client";
import Input from "@/components/ui/Input/input";
import React, { useState } from "react";
import style from "./style.module.scss";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SessionOpening from "@/components/ui/SessionOpening";
import { useNotification } from "@/components/Notification/NotificationProvider";
import LoginCodeForm from "./LoginCodeForm";
import { useLogin, useResendVerification } from "@/hooks/useAuthMutations";

const NOTICES = {
  sent: "Compte créé ! Nous vous avons envoyé un e-mail : cliquez sur le lien pour confirmer votre adresse, puis connectez-vous.",
  verified: "Adresse e-mail confirmée. Vous pouvez maintenant vous connecter.",
};

// Échec au retour de Google (paramètre « error » de l'adresse).
const ERRORS = {
  code_not_sent:
    "Le code de connexion n'a pas pu être envoyé par e-mail. Réessayez dans quelques minutes.",
  too_many_codes: "Trop de codes demandés. Réessayez dans une heure.",
  auth_failed: "La connexion avec Google n'a pas abouti. Réessayez.",
};

/**
 * @param {{ error?: string, redirectTo?: string, notice?: "sent" | "verified", challengeId?: string }} props
 *   redirectTo : page interne où revenir après connexion.
 *   challengeId : connexion Google d'un administrateur, code à saisir.
 *   notice : message affiché après l'inscription ou la confirmation d'e-mail.
 */
const Login = ({ redirectTo, notice, error, challengeId } = {}) => {
  // Présent : le mot de passe est bon, il reste le code reçu par e-mail.
  const [pendingChallenge, setPendingChallenge] = useState(challengeId || "");
  // Le lien vers l'inscription garde la page de retour (ex. brouillon).
  const registerHref = redirectTo
    ? `/auth/register?from=${encodeURIComponent(redirectTo)}${
        redirectTo === "/events/new" ? "&role=ORGANISATEUR" : ""
      }`
    : "/auth/register";
  const router = useRouter();
  // Connexion acceptée : le formulaire est remplacé par un écran d'attente.
  const [isOpening, setIsOpening] = useState(false);
  const loginMutation = useLogin();
  const resendMutation = useResendVerification();
  const { notify } = useNotification();
  // E-mail du compte non confirmé, pour proposer de renvoyer le lien.
  const [unverifiedEmail, setUnverifiedEmail] = useState("");

  const handleResend = () => {
    resendMutation.mutate(unverifiedEmail, {
      onSuccess: (result) =>
        notify(result.message, result.error ? "error" : "success"),
      onError: () => notify("Impossible de renvoyer l'e-mail.", "error"),
    });
  };

  const openSession = (url) => {
    setIsOpening(true);
    router.replace(url);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") || "").trim();
    loginMutation.mutate(formData, {
      onSuccess: (result) => {
        setUnverifiedEmail(
          result.error && result.reason === "EMAIL_NOT_VERIFIED" ? email : "",
        );
        notify(result.message, result.error ? "error" : "success");
        if (result.challengeId) {
          setPendingChallenge(result.challengeId);
          return;
        }
        // Après connexion, retour à la page demandée (ex. fiche événement).
        // Pas de rechargement complet : l'action a déjà mis à jour le menu et
        // le profil en enregistrant les cookies.
        if (!result.error && (redirectTo || result.redirect))
          openSession(redirectTo || result.redirect);
      },
      onError: () => notify("Impossible de vous connecter.", "error"),
    });
  };

  if (isOpening) return <SessionOpening />;

  if (pendingChallenge) {
    return (
      <div className={style.forminscription}>
        <div className={`${style.container} ${style.forminfo}`}>
          <LoginCodeForm
            challengeId={pendingChallenge}
            onSuccess={(url) => openSession(redirectTo || url)}
            onCancel={() => setPendingChallenge("")}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={style.forminscription}>
      <div className={`${style.container} ${style.forminfo}`}>
        {/* Header avec boutons Retour et S'inscrire */}
        <div className={style.formHeader}>
          <Link href="/" className={style.backButton}>
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
            Retour
          </Link>
          <Link href={registerHref} className={style.createAccountButton}>
            Créez votre compte
          </Link>
        </div>

        {/* Titre et sous-titre */}
        <div className={style.formact}>
          <h1>Bienvenue</h1>
          <p>
            Connectez-vous pour accéder à votre espace et gérer vos événements
          </p>
        </div>

        {/* Bouton Google */}
        <button
          type="button"
          className={style.googleButton}
          onClick={() => {
            window.location.href = "/auth/google";
          }}
        >
          <svg className={style.googleIcon} viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          Continuer avec Google
        </button>

        {/* Séparateur OU */}
        <div className={style.separator}>
          <div className={style.separatorLine}></div>
          <span className={style.separatorText}>OU</span>
          <div className={style.separatorLine}></div>
        </div>

        {error && Object.hasOwn(ERRORS, error) && (
          <p className={style.notice} role="alert">
            {ERRORS[error]}
          </p>
        )}

        {notice && NOTICES[notice] && !unverifiedEmail && (
          <p className={style.notice} role="status">
            {NOTICES[notice]}
          </p>
        )}

        {unverifiedEmail && (
          <div className={style.notice} role="alert">
            <p>
              Votre adresse e-mail n&apos;est pas encore confirmée. Cliquez sur
              le lien reçu par e-mail (pensez aux spams).
            </p>
            <button
              type="button"
              className={style.resendButton}
              onClick={handleResend}
              disabled={resendMutation.isPending}
            >
              {resendMutation.isPending
                ? "Envoi…"
                : "Renvoyer l'e-mail de confirmation"}
            </button>
          </div>
        )}

        <form className={style.form} onSubmit={handleSubmit}>
          {/* Email */}
          <div className={style.inputFull}>
            <Input name="email" label="Adresse mail" type="email" required />
          </div>

          {/* Mot de passe avec icône œil */}
          <div className={style.inputFull}>
            <Input
              name="password"
              label="Mot de passe"
              type="password"
              required
            />
          </div>

          <div className={style.forgotPassword}>
            <Link href="/auth/forgot-password">Mot de passe oublié ?</Link>
          </div>

          {/* Bouton de connexion */}
          <button
            type="submit"
            className={style.submitButton}
            disabled={loginMutation.isPending}
          >
            {loginMutation.isPending ? "Connexion..." : "Se connecter"}
          </button>

          <p className={style.registerLink}>
            Vous n&apos;avez pas de compte ?{" "}
            <Link href={registerHref}>Inscrivez-vous</Link>
          </p>
        </form>
      </div>
    </div>
  );
};

export default Login;
