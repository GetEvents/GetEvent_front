"use client";

import React from "react";
import Input from "@/components/ui/Input/input";
import { useNotification } from "@/components/Notification/NotificationProvider";
import { useVerifyLoginCode } from "@/hooks/useAuthMutations";
import style from "./style.module.scss";

/** Deuxième étape de connexion d'un administrateur : code reçu par e-mail. */
export default function LoginCodeForm({ challengeId, onSuccess, onCancel }) {
  const codeMutation = useVerifyLoginCode();
  const { notify } = useNotification();

  const handleSubmit = (event) => {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") || "");
    codeMutation.mutate(
      { challengeId, code },
      {
        onSuccess: (result) => {
          notify(result.message, result.error ? "error" : "success");
          if (!result.error) onSuccess(result.redirect);
        },
        onError: () => notify("Impossible de vérifier le code.", "error"),
      },
    );
  };

  return (
    <form className={style.form} onSubmit={handleSubmit}>
      <div className={style.formact}>
        <h1>Code de connexion</h1>
        <p>
          Nous avons envoyé un code à 6 chiffres à votre adresse e-mail. Il est
          valable 10 minutes. Pensez à regarder dans les spams.
        </p>
      </div>
      <div className={style.inputFull}>
        <Input
          name="code"
          label="Code à 6 chiffres"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          autoFocus
          required
        />
      </div>
      <button
        type="submit"
        className={style.submitButton}
        disabled={codeMutation.isPending}
      >
        {codeMutation.isPending ? "Vérification..." : "Valider"}
      </button>
      <button type="button" className={style.cancelButton} onClick={onCancel}>
        Revenir à la connexion
      </button>
    </form>
  );
}
