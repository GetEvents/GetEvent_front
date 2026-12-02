// Règles du formulaire d'événement, partagées par le formulaire (validation
// à chaque étape, avant d'aller plus loin) et par l'action serveur (dernier
// contrôle avant l'envoi au backend). Mêmes règles que le backend.
import { isValidOnlineUrl } from "./event-location";

export type EventTicketTypeDraft = {
  name?: string;
  description?: string;
  price?: string | number;
  quantity?: string | number;
  maxPerOrder?: string | number;
};

export type EventFormValues = {
  title?: string;
  category?: string;
  description?: string;
  hasImage?: boolean;
  isFree?: boolean;
  paymentPrice?: string | number;
  hasCustomTicketTypes?: boolean;
  ticketTypes?: EventTicketTypeDraft[];
  startDate?: string;
  startTime?: string;
  endDate?: string;
  endTime?: string;
  isOnline?: boolean;
  location?: string;
  onlineUrl?: string;
  capacity?: string | number;
};

export type EventStep = 1 | 2;

type Options = {
  /** Création : affiche obligatoire et début dans le futur. */
  isCreation?: boolean;
  /** Horloge injectable (tests). */
  now?: Date;
};

const filled = (value?: string | number | null) =>
  String(value ?? "").trim() !== "";

/** Liste lisible : « le titre, la catégorie et l'affiche ». */
const joinLabels = (labels: string[]) =>
  labels.length === 1
    ? labels[0]
    : `${labels.slice(0, -1).join(", ")} et ${labels.at(-1)}`;

const missingMessage = (labels: string[]) =>
  labels.length ? `Complétez ${joinLabels(labels)}.` : null;

/** Étape 1 : informations générales et billetterie. */
function validateGeneral(values: EventFormValues, { isCreation }: Options) {
  const missing: string[] = [];
  if (!filled(values.title)) missing.push("le titre");
  if (!filled(values.category)) missing.push("la catégorie");
  if (!filled(values.description)) missing.push("la description");
  if (isCreation && !values.hasImage) missing.push("l'affiche");
  const missingError = missingMessage(missing);
  if (missingError) return missingError;

  if (!values.isFree) {
    if (values.hasCustomTicketTypes) {
      const types = Array.isArray(values.ticketTypes) ? values.ticketTypes : [];
      if (types.length === 0) {
        return "Ajoutez au moins un type de billet (ex. Standard, VIP).";
      }
      for (let i = 0; i < types.length; i += 1) {
        const t = types[i];
        const name = String(t?.name || "").trim();
        if (name.length < 2) {
          return `Renseignez un nom d'au moins 2 caractères pour le billet #${i + 1}.`;
        }
        const price = Number(t?.price);
        if (!Number.isFinite(price) || price < 0) {
          return `Indiquez un prix valide pour le billet « ${name} ».`;
        }
        const qty = Number(t?.quantity);
        if (!Number.isInteger(qty) || qty < 1) {
          return `Indiquez une quantité entière (minimum 1) pour le billet « ${name} ».`;
        }
      }
    } else {
      const price = Number(values.paymentPrice);
      if (!Number.isFinite(price) || price <= 0) {
        return "Indiquez un prix supérieur à zéro pour un événement payant.";
      }
    }
  }
  return null;
}

/** Étape 2 : dates, lieu ou lien, jauge. */
function validateLogistics(values: EventFormValues, options: Options) {
  const missing: string[] = [];
  if (!filled(values.startDate)) missing.push("la date de début");
  if (!filled(values.startTime)) missing.push("l'heure de début");
  if (!filled(values.endDate)) missing.push("la date de fin");
  if (!filled(values.endTime)) missing.push("l'heure de fin");
  if (values.isOnline) {
    if (!filled(values.onlineUrl)) missing.push("le lien de l'événement");
  } else if (!filled(values.location)) {
    missing.push("le lieu");
  }
  if (!filled(values.capacity)) missing.push("la capacité");
  const missingError = missingMessage(missing);
  if (missingError) return missingError;

  const start = new Date(`${values.startDate}T${values.startTime}`);
  const end = new Date(`${values.endDate}T${values.endTime}`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "La date ou l'heure est invalide.";
  }
  if (options.isCreation && start <= (options.now ?? new Date())) {
    return "La date de début doit être dans le futur.";
  }
  if (end <= start) {
    return "La fin de l'événement doit être après son début.";
  }

  if (values.isOnline && !isValidOnlineUrl(values.onlineUrl)) {
    return "Le lien de l'événement doit être une adresse web (https://…).";
  }

  const capacity = Number(values.capacity);
  if (!Number.isInteger(capacity) || capacity < 1) {
    return "La capacité doit être un nombre entier supérieur à zéro.";
  }
  if (
    !values.isFree &&
    values.hasCustomTicketTypes &&
    Array.isArray(values.ticketTypes)
  ) {
    const totalTypesQty = values.ticketTypes.reduce(
      (sum, t) => sum + (parseInt(String(t?.quantity ?? 0), 10) || 0),
      0,
    );
    if (totalTypesQty > capacity) {
      return `La somme des types de billets (${totalTypesQty}) dépasse la capacité totale (${capacity}).`;
    }
  }
  return null;
}

/** Erreur de l'étape (texte à afficher), ou null si tout est bon. */
export function validateEventStep(
  step: EventStep,
  values: EventFormValues,
  options: Options = {},
): string | null {
  return step === 1
    ? validateGeneral(values, options)
    : validateLogistics(values, options);
}

/** Première étape en erreur, pour y ramener l'organisateur. */
export function findInvalidEventStep(
  values: EventFormValues,
  options: Options = {},
): { step: EventStep; message: string } | null {
  for (const step of [1, 2] as const) {
    const message = validateEventStep(step, values, options);
    if (message) return { step, message };
  }
  return null;
}
