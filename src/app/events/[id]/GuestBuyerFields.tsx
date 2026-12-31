import Link from "next/link";
import type { GuestBuyer } from "@/lib/guest-order";
import styles from "./style.module.scss";

interface GuestBuyerFieldsProps {
  eventId: number;
  value: GuestBuyer;
  // eslint-disable-next-line no-unused-vars
  onChange: (value: GuestBuyer) => void;
  /** L'adresse saisie a déjà un compte : il faut se connecter. */
  accountExists: boolean;
  disabled?: boolean;
}

const FIELDS = [
  { name: "prenom", label: "Prénom", type: "text", autoComplete: "given-name" },
  { name: "nom", label: "Nom", type: "text", autoComplete: "family-name" },
  { name: "email", label: "E-mail", type: "email", autoComplete: "email" },
] as const;

/** Coordonnées demandées pour réserver sans compte. */
export default function GuestBuyerFields({
  eventId,
  value,
  onChange,
  accountExists,
  disabled = false,
}: GuestBuyerFieldsProps) {
  const loginHref = `/auth/login?from=${encodeURIComponent(`/events/${eventId}`)}`;
  return (
    <div className={styles.nominativeBox}>
      <p className={styles.nominativeLabel}>Vos coordonnées</p>
      {FIELDS.map(({ name, label, type, autoComplete }) => (
        <input
          key={name}
          id={`guest-${name}`}
          type={type}
          className={styles.nominativeInput}
          value={value[name]}
          onChange={(e) => onChange({ ...value, [name]: e.target.value })}
          placeholder={label}
          aria-label={label}
          autoComplete={autoComplete}
          maxLength={name === "email" ? 120 : 50}
          disabled={disabled}
          required
        />
      ))}
      {accountExists ? (
        <p className={styles.guestNotice} role="alert">
          Un compte existe déjà avec cette adresse.{" "}
          <Link href={loginHref}>Connectez-vous pour réserver</Link>
        </p>
      ) : (
        <p className={styles.guestHint}>
          Vos billets sont envoyés à cette adresse.{" "}
          <Link href={loginHref}>J&apos;ai déjà un compte</Link>
        </p>
      )}
    </div>
  );
}
