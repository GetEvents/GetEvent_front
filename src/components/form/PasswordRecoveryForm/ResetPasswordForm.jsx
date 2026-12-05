"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Input from "@/components/ui/Input/input";
import PasswordChecklist from "@/components/ui/PasswordChecklist";
import { getPasswordError } from "@/lib/password";
import { useResetPassword } from "@/hooks/useAuthMutations";
import styles from "./style.module.scss";

export default function ResetPasswordForm({ token }) {
  const mutation = useResetPassword();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [clientError, setClientError] = useState("");
  const state = clientError
    ? { error: true, message: clientError }
    : mutation.data;

  const handleSubmit = (event) => {
    event.preventDefault();
    const passwordError = getPasswordError(password);
    if (passwordError) {
      setClientError(passwordError);
      document.getElementById("password")?.focus();
      return;
    }
    if (password !== confirmation) {
      setClientError("Les mots de passe ne correspondent pas.");
      document.getElementById("passwordConfirmation")?.focus();
      return;
    }
    setClientError("");
    mutation.mutate(new FormData(event.currentTarget));
  };

  // Redirection vers la connexion après un changement réussi.
  const result = mutation.data;
  useEffect(() => {
    if (!result?.error && result?.redirect) {
      const timeout = window.setTimeout(() => {
        window.location.href = result.redirect;
      }, 1500);

      return () => window.clearTimeout(timeout);
    }
  }, [result]);

  return (
    <div className={styles.container}>
      <Link href="/auth/login" className={styles.backLink}>
        ← Retour à la connexion
      </Link>

      <div className={styles.header}>
        <h1>Nouveau mot de passe</h1>
        <p>Choisissez un nouveau mot de passe pour votre compte.</p>
      </div>

      <form onSubmit={handleSubmit} className={styles.form}>
        <input type="hidden" name="token" value={token} />

        <Input
          name="password"
          label="Nouveau mot de passe"
          type="password"
          autoComplete="new-password"
          minLength={8}
          value={password}
          handleChange={(event) => setPassword(event.target.value)}
          aria-describedby="reset-password-rules"
          required
        />
        <Input
          name="passwordConfirmation"
          label="Confirmer le mot de passe"
          type="password"
          autoComplete="new-password"
          minLength={8}
          value={confirmation}
          handleChange={(event) => setConfirmation(event.target.value)}
          required
        />
        <PasswordChecklist
          id="reset-password-rules"
          password={password}
          confirmation={confirmation}
        />

        {state?.message && (
          <p
            className={`${styles.message} ${
              state.error ? styles.error : styles.success
            }`}
            role="status"
          >
            {state.message}
          </p>
        )}

        <button
          type="submit"
          className={styles.submitButton}
          disabled={mutation.isPending || !token}
        >
          {mutation.isPending ? "Modification..." : "Modifier le mot de passe"}
        </button>
      </form>
    </div>
  );
}
