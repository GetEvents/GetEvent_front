"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type FormEvent } from "react";
import { completeSignup, logout } from "@/actions/auth/authActions";
import { useAuth } from "@/hooks/useAuth";
import { getAge } from "@/lib/age";
import { hardRedirect } from "@/lib/hard-redirect";
import { MIN_AGE } from "@/lib/legal";
import styles from "./style.module.scss";

/**
 * Google ne donne pas la date de naissance : un compte créé ainsi la complète,
 * et accepte les conditions, avant d'utiliser le site. Les pages juridiques et
 * le retour de connexion restent accessibles.
 */
export default function SignupCompletion() {
  const { user } = useAuth();
  const pathname = usePathname() || "/";
  const [birthDate, setBirthDate] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  if (
    !user ||
    user.role === "ADMIN" ||
    user.date_naissance ||
    pathname.startsWith("/legal") ||
    pathname.startsWith("/auth/callback")
  ) {
    return null;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const age = getAge(birthDate);
    if (age === null || age < 0) {
      setError("Indiquez une date de naissance valide.");
      return;
    }
    if (age < MIN_AGE) {
      setError(
        `GetEvent est réservé aux personnes âgées d'au moins ${MIN_AGE} ans.`,
      );
      return;
    }
    if (!accepted) {
      setError("Acceptez les conditions générales pour continuer.");
      return;
    }
    setError("");
    setPending(true);
    const result = await completeSignup(birthDate).catch(() => ({
      error: true,
      message: "Connexion impossible. Réessayez.",
    }));
    if (result.error) {
      setError(result.message);
      setPending(false);
      return;
    }
    // Rechargement complet : le profil à jour est relu côté serveur.
    hardRedirect(window.location.pathname + window.location.search);
  };

  const handleLogout = async () => {
    setPending(true);
    await logout().catch(() => {});
    hardRedirect("/auth/login");
  };

  return (
    <div className={styles.overlay}>
      <form
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="signup-completion-title"
        onSubmit={handleSubmit}
        noValidate
      >
        <h2 id="signup-completion-title">Terminez votre inscription</h2>
        <p>
          Il nous manque votre date de naissance. GetEvent est réservé aux
          personnes âgées d’au moins {MIN_AGE} ans.
        </p>
        <label className={styles.field}>
          Date de naissance
          <input
            type="date"
            name="date_naissance"
            autoComplete="bday"
            autoFocus
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
          />
        </label>
        <label className={styles.checkbox}>
          <input
            type="checkbox"
            name="acceptTerms"
            checked={accepted}
            onChange={(event) => setAccepted(event.target.checked)}
          />
          <span>
            J’accepte les{" "}
            <Link href="/legal/terms-of-use" target="_blank">
              conditions générales
            </Link>{" "}
            et j’ai lu la{" "}
            <Link href="/legal/privacy-policy" target="_blank">
              politique de confidentialité
            </Link>
            .
          </span>
        </label>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <button type="submit" className={styles.primary} disabled={pending}>
          {pending ? "Enregistrement…" : "Continuer"}
        </button>
        <button
          type="button"
          className={styles.secondary}
          onClick={handleLogout}
          disabled={pending}
        >
          Se déconnecter
        </button>
      </form>
    </div>
  );
}
