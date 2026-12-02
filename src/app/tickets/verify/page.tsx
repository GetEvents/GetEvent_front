"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Search, ShieldCheck, XCircle } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { verifyTicketCode, type VerifyResult } from "@/actions/billetterie";
import style from "../style.module.scss";
import verify from "./verify.module.scss";

const formatDate = (value?: string | null) => {
  if (!value) return "Date à confirmer";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date à confirmer";
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
};

const statusClass: Record<string, string> = {
  VALID: verify.valid,
  USED: verify.used,
  CANCELLED: verify.cancelled,
};

/** Vérification publique d'un billet ou d'une commande (sans données personnelles). */
export default function VerifyTicketPage() {
  const [code, setCode] = useState("");
  const mutation = useMutation({
    mutationFn: (value: string) => verifyTicketCode(value),
  });
  const result: VerifyResult | undefined = mutation.data?.ok
    ? mutation.data.data
    : undefined;
  const error =
    mutation.data && !mutation.data.ok ? mutation.data.message : null;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (code.trim()) mutation.mutate(code.trim());
  };

  return (
    <main className={`${style.parent_container} ${verify.page}`}>
      <header className={style.header_section}>
        <div className={style.header_content}>
          <div className={style.header_text}>
            <h1 className={style.main_title}>Vérifier un billet</h1>
            <p className={style.description}>
              Saisissez un numéro de commande (GE-AAMMJJ-XXXXXX) ou de billet
              (GE-XXXX-XXXX) pour vérifier son statut.
            </p>
          </div>
        </div>
      </header>

      <section className={style.content_section}>
        <form className={verify.form} onSubmit={onSubmit} role="search">
          <label htmlFor="verify-code" className={verify.label}>
            Numéro de commande ou de billet
          </label>
          <div className={verify.row}>
            <input
              id="verify-code"
              className={verify.input}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="GE-7K2M-9QX4"
              autoComplete="off"
              spellCheck={false}
              maxLength={24}
            />
            <button
              type="submit"
              className={verify.submit}
              disabled={mutation.isPending || !code.trim()}
            >
              <Search aria-hidden="true" />
              {mutation.isPending ? "Vérification…" : "Vérifier"}
            </button>
          </div>
        </form>

        <div aria-live="polite">
          {error && (
            <div className={`${verify.result} ${verify.resultError}`}>
              <XCircle aria-hidden="true" />
              <p>{error}</p>
            </div>
          )}

          {result && (
            <div className={verify.result}>
              <div className={verify.resultHeader}>
                <ShieldCheck aria-hidden="true" />
                <div>
                  <p className={verify.resultKind}>
                    {result.kind === "order" ? "Commande" : "Billet"}{" "}
                    {result.code}
                  </p>
                  <h2 className={verify.resultTitle}>{result.event?.title}</h2>
                  <p className={verify.resultMeta}>
                    {formatDate(result.event?.startDate)}
                    {result.event?.startTime
                      ? ` · ${result.event.startTime.replace(":", "h")}`
                      : ""}
                  </p>
                </div>
              </div>
              {result.paymentStatus && result.paymentStatus !== "SUCCESS" && (
                <p className={verify.warning}>
                  Paiement{" "}
                  {result.paymentStatus === "PENDING"
                    ? "en attente"
                    : "non abouti"}{" "}
                  : aucun billet valide n&apos;est associé à cette commande pour
                  le moment.
                </p>
              )}
              {result.tickets.length > 0 && (
                <ul className={verify.tickets}>
                  {result.tickets.map((ticket, index) => (
                    <li key={ticket.number || index} className={verify.ticket}>
                      <span>
                        <strong>
                          {ticket.number || `Billet ${index + 1}`}
                        </strong>
                        {ticket.type ? ` · ${ticket.type}` : ""}
                      </span>
                      <span
                        className={`${verify.status} ${statusClass[ticket.status] || ""}`}
                      >
                        {ticket.status === "VALID" && (
                          <CheckCircle2 aria-hidden="true" />
                        )}
                        {ticket.statusLabel || ticket.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
