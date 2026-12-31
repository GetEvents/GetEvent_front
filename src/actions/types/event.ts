import type { User } from "./auth";
import type { PaymentProvider } from "./payement";

export type TicketStatus = "VALID" | "USED" | "CANCELLED";

export interface EventTicket {
  id: number;
  userId: number;
  eventId: number;
  qrCode: string;
  status: TicketStatus;
  createdAt: string;
  transactionId?: string | null;
  user?: User;
  /** Numéro lisible du billet (ex. GE-7K2M-9QX4). */
  number?: string | null;
  holderName?: string | null;
  ticketTypeId?: number | null;
  ticketType?: { id: number; name: string } | null;
  transaction?: {
    orderNumber?: string | null;
    providerTransactionId?: number | string | null;
    amount?: number | null;
    currency?: string | null;
    provider?: string | null;
    createdAt?: string | null;
  } | null;
  /** Lien signé de l'e-billet PDF. */
  pdfUrl?: string;
}

/** Type de billet public (Standard, VIP…) avec places restantes. */
export interface TicketTypeOption {
  id: number;
  name: string;
  description?: string | null;
  price: number;
  maxPerOrder: number;
  salesEndAt?: string | null;
  /** Date de création : sert de date de mise en vente (SEO). */
  createdAt?: string | null;
  quantity: number;
  remaining: number;
}

/** Type de billet côté organisateur (inclut les inactifs et les ventes). */
export interface ManagedTicketType {
  id: number;
  eventId: number;
  name: string;
  description?: string | null;
  price: number;
  /** Prix de l'organisateur, si les participants paient la commission. */
  basePrice?: number | null;
  quantity: number;
  maxPerOrder: number;
  sortOrder: number;
  isActive: boolean;
  salesEndAt?: string | null;
  sold: number;
}

/** Choix faits dans la fenêtre d'achat. */
export interface TicketOrder {
  items?: Array<{ ticketTypeId: number; quantity: number }>;
  attendees?: Array<{ name: string }>;
  /** Total affiché (le serveur recalcule le montant). */
  total?: number;
  /** Conditions générales acceptées dans la fenêtre d'achat. */
  acceptTerms?: boolean;
}

export interface EventMessage {
  id: number;
  text: string;
  createdAt: string;
  senderId: number;
  eventId: number;
  sender?: User;
}

/** Étape du programme / déroulé horaire d'un événement. */
export interface EventProgramItem {
  time?: string;
  title: string;
  description?: string;
}

export interface Event {
  id: number;
  title: string;
  description: string;
  image: string;
  /** Images supplémentaires de la galerie (jusqu'à 4). */
  gallery?: string[];
  /** Programme horaire structuré. */
  program?: EventProgramItem[] | null;
  /** Date de publication : sert de date de mise en vente (SEO). */
  createdAt?: string | null;
  startDate?: string | null;
  startTime?: string | null;
  endDate?: string | null;
  endTime?: string | null;
  location: string;
  /** Événement en ligne : pas de lieu physique. */
  isOnline?: boolean;
  /** Lien de connexion : présent seulement pour les inscrits et l'organisateur. */
  onlineUrl?: string | null;
  category?: string | null;
  capacity: number;
  organisateurId: number;
  /** Prix affiché et payé en ligne, commission comprise si elle s'ajoute. */
  paymentPrice?: number | null;
  /** Prix de l'organisateur sans la commission, si les participants la paient. */
  basePrice?: number | null;
  feePaidByBuyer?: boolean;
  currency: string;
  priceId?: string | null;
  priceProvider?: PaymentProvider | null;
  paymentRequired: boolean;
  organisateur?: User;
  /** Billets nominatifs : nom de chaque participant demandé à l'achat. */
  nominative?: boolean;
  practicalInfo?: string | null;
  refundPolicy?: string | null;
  /** Date d'annulation par l'organisateur, sinon null. */
  cancelledAt?: string | null;
  /** Date de masquage, sinon null : absent du site et des ventes. */
  hiddenAt?: string | null;
  /** Masqué par un administrateur : l'organisateur ne peut pas le réafficher. */
  hiddenByAdmin?: boolean;
  ticketTypes?: TicketTypeOption[];
  /** Liste publique : prix le plus bas et présence de types de billets. */
  minPrice?: number;
  hasTicketTypes?: boolean;
  soldCount?: number;
  tickets?: EventTicket[];
  messages?: EventMessage[];
}

export interface EventFilters {
  page?: number;
  search?: string;
  location?: string;
  category?: string;
  filter?: "recent" | "oldest" | "popular" | "price-asc" | "price-desc";
}

/** Événement dans la liste réservée aux administrateurs. */
export type AdminEvent = Pick<
  Event,
  | "id"
  | "title"
  | "startDate"
  | "endDate"
  | "cancelledAt"
  | "hiddenAt"
  | "hiddenByAdmin"
> & {
  organisateur?: { nom: string; prenom: string; email: string };
  /** Présente : ventes retirables dès la fin, sans attendre 24 h. */
  payoutException?: {
    createdAt: string;
    createdBy: { nom: string; prenom: string } | null;
  } | null;
};

export interface EventActionState {
  error: boolean;
  message: string;
  redirect?: string;
}
