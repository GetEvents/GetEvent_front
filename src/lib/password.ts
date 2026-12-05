/**
 * Règles d'un mot de passe, identiques à celles du back
 * (GetEvent_back/src/utils/password.js) : les deux doivent rester alignées.
 */
export type PasswordRule = {
  id: "length" | "uppercase" | "digit" | "special";
  /** Libellé affiché dans la liste des conditions. */
  label: string;
  /** Morceau de phrase utilisé dans un message d'erreur. */
  requirement: string;
  // eslint-disable-next-line no-unused-vars -- nom du paramètre dans un type
  test: (password: string) => boolean;
};

export const PASSWORD_RULES: PasswordRule[] = [
  {
    id: "length",
    label: "Au moins 8 caractères",
    requirement: "au moins 8 caractères",
    test: (password) => password.length >= 8,
  },
  {
    id: "uppercase",
    label: "Une lettre majuscule",
    requirement: "une lettre majuscule",
    test: (password) => /\p{Lu}/u.test(password),
  },
  {
    id: "digit",
    label: "Un chiffre",
    requirement: "un chiffre",
    test: (password) => /\p{Nd}/u.test(password),
  },
  {
    id: "special",
    label: "Un caractère spécial (! ? @ # …)",
    requirement: "un caractère spécial (! ? @ # …)",
    test: (password) => /[^\p{L}\p{N}\s]/u.test(password),
  },
];

export const isPasswordValid = (password: string) =>
  PASSWORD_RULES.every((rule) => rule.test(password));

/** Message d'erreur si une règle n'est pas remplie, sinon null. */
export function getPasswordError(password: string): string | null {
  const missing = PASSWORD_RULES.filter((rule) => !rule.test(password));
  if (!missing.length) return null;
  return `Le mot de passe doit contenir ${missing
    .map((rule) => rule.requirement)
    .join(", ")}.`;
}
