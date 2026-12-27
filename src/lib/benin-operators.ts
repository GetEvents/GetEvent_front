export type BeninOperator = "mtn" | "moov" | "celtiis";

export const OPERATORS: {
  id: BeninOperator;
  label: string;
  logo: string;
  color: string;
}[] = [
  { id: "mtn", label: "MTN", logo: "/operators/mtn.webp", color: "#ffcb05" },
  { id: "moov", label: "Moov", logo: "/operators/moov.webp", color: "#0066b3" },
  {
    id: "celtiis",
    label: "Celtiis",
    logo: "/operators/celtiis.webp",
    color: "#1d3a72",
  },
];

// Préfixes attribués par l'ARCEP Bénin (deux chiffres après « 01 »).
const PREFIXES: Record<BeninOperator, string> = {
  mtn: "42 46 50 51 52 53 54 56 57 59 61 62 66 67 69 90 91 96 97",
  moov: "45 55 58 60 63 64 65 68 94 95 98 99",
  celtiis: "20 21 22 23 24 28 29 40 41 43 44 47 48 49 92 93",
};

/**
 * Réseau d'origine d'un numéro béninois (01XXXXXXXX), ou null si inconnu.
 * Simple indication, à ne pas utiliser pour refuser un paiement : un numéro
 * peut changer d'opérateur, et être lié à la fois à MTN MoMo, Moov Money et
 * Celtiis Cash.
 */
export function getNumberOperator(digits: string): BeninOperator | null {
  const prefix = /^01(\d{2})/.exec(digits)?.[1];
  if (!prefix) return null;
  const match = Object.entries(PREFIXES).find(([, list]) =>
    list.split(" ").includes(prefix),
  );
  return match ? (match[0] as BeninOperator) : null;
}

/** Chiffres du numéro, sans indicatif 229, 10 au plus. */
export const phoneDigits = (value: unknown): string => {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("00229")) digits = digits.slice(5);
  else if (digits.startsWith("229") && digits.length > 10)
    digits = digits.slice(3);
  return digits.slice(0, 10);
};

/** « 0190000000 » → « 01 90 00 00 00 ». */
export const formatPhone = (value: unknown): string =>
  phoneDigits(value).replace(/(\d{2})(?=\d)/g, "$1 ");
