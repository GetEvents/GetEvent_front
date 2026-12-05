import { Check, Circle } from "lucide-react";
import { PASSWORD_RULES } from "@/lib/password";
import styles from "./style.module.scss";

type Props = {
  /** Mot de passe en cours de saisie. */
  password: string;
  /** Confirmation : ajoute la ligne « Les deux mots de passe sont identiques ». */
  confirmation?: string;
  /** id de la liste, à relier au champ avec aria-describedby. */
  id?: string;
};

/**
 * Conditions du mot de passe, cochées une à une pendant la saisie.
 */
export default function PasswordChecklist({
  password,
  confirmation,
  id,
}: Props) {
  const items: { key: string; label: string; met: boolean }[] =
    PASSWORD_RULES.map((rule) => ({
      key: rule.id,
      label: rule.label,
      met: rule.test(password),
    }));
  if (confirmation !== undefined) {
    items.push({
      key: "match",
      label: "Les deux mots de passe sont identiques",
      met: password.length > 0 && password === confirmation,
    });
  }

  return (
    <div className={styles.checklist}>
      <p className={styles.title} id={id ? `${id}-title` : undefined}>
        Votre mot de passe doit contenir :
      </p>
      <ul id={id} aria-labelledby={id ? `${id}-title` : undefined}>
        {items.map((item) => (
          <li
            key={item.key}
            className={item.met ? styles.met : styles.unmet}
            data-rule={item.key}
            data-met={item.met}
          >
            {item.met ? (
              <Check size={14} strokeWidth={3} aria-hidden="true" />
            ) : (
              <Circle size={14} aria-hidden="true" />
            )}
            <span>{item.label}</span>
            <span className={styles.srOnly}>
              {item.met ? " : condition remplie" : " : condition non remplie"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
