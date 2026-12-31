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
    <div className={styles.fields}>
      {FIELDS.map(({ name, label, type, autoComplete }) => (
        <label
          key={name}
          className={name === "email" ? styles.wide : undefined}
        >
          <span>
            {label}
            <span className={styles.required} aria-hidden="true">
              {" "}
              *
            </span>
          </span>
          <input
            id={`guest-${name}`}
            type={type}
            value={value[name]}
            onChange={(e) => onChange({ ...value, [name]: e.target.value })}
            autoComplete={autoComplete}
            maxLength={name === "email" ? 120 : 50}
            disabled={disabled}
            required
          />
        </label>
      ))}
      {accountExists ? (
        <p
          className={`${styles.note} ${styles.wide} ${styles.alert}`}
          role="alert"
        >
          Un compte existe déjà avec cette adresse.{" "}
          <Link href={loginHref}>Connectez-vous pour réserver</Link>
        </p>
      ) : (
        <p className={`${styles.note} ${styles.wide}`}>
          Vos billets sont envoyés à cette adresse.{" "}
          <Link href={loginHref}>J&apos;ai déjà un compte</Link>
        </p>
      )}
    </div>
  );
}
