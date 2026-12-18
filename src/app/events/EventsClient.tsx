"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BENIN_CITIES } from "@/lib/cities";
import Image from "next/image";
import Link from "next/link";
import {
  Bell,
  Briefcase,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Drama,
  Flame,
  GraduationCap,
  MapPin,
  Music,
  Plus,
  Search,
  SearchX,
  SlidersHorizontal,
  Ticket,
  Trophy,
  Users,
  UtensilsCrossed,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import EventCard from "@/components/ui/EventCart";
import UrgencyIcon from "@/components/ui/UrgencyIcon";
import {
  formatEventPrice,
  getDateBlock,
  getEventStart,
  isEventExpired,
  isEventListable,
  getEventUrgency,
  isAlmostFull,
  isFreeEvent,
  isThisWeekend,
  isTonight,
} from "@/lib/event-display";
import { getEventLocationLabel } from "@/lib/event-location";
import NotificationModal from "@/components/NotificationModal/NotificationModal";
import { fetchGetNotifications } from "@/actions/notification";
import { NEW_NOTIFICATION_EVENT } from "@/components/Notification/notification-events";
import type { Event, EventFilters } from "@/actions/types/event";
import type { Notification } from "@/actions/types/notification";
import { useAuth } from "@/hooks/useAuth";
import { useEvents } from "@/hooks/useEvents";
import { useTicketsByUser } from "@/hooks/useParticipants";
import { initMapAuto } from "@/utils/autocomplet";
import { useGoogleMaps } from "@/hooks/useGoogleMaps";
import { getCategoryLabel } from "@/lib/categories";
import DarkBrowserChrome from "@/components/ui/DarkBrowserChrome";
import style from "./style.module.scss";

const EVENTS_PER_PAGE = 6;
const FEATURED_COUNT = 6;
const SEARCH_DELAY_MS = 400;

// Catégories : pilules qui défilent à l'horizontale (icônes SVG).
const categories: { id: string; label: string; Icon: LucideIcon }[] = [
  { id: "all", label: "Tendances", Icon: Flame },
  { id: "music", label: "Musique", Icon: Music },
  { id: "sport", label: "Sports", Icon: Trophy },
  { id: "tech", label: "Tech & Conf", Icon: Cpu },
  { id: "art", label: "Culture", Icon: Drama },
  { id: "food", label: "Gastronomie", Icon: UtensilsCrossed },
  { id: "social", label: "Social", Icon: Users },
  { id: "business", label: "Business", Icon: Briefcase },
  { id: "education", label: "Éducation", Icon: GraduationCap },
];

// Villes du sélecteur (Bénin) : "" = toutes les villes.
const cities = ["", ...BENIN_CITIES];

type WhenFilter = "all" | "weekend" | "tonight";

const whenOptions: { id: WhenFilter; label: string }[] = [
  { id: "all", label: "Toutes dates" },
  { id: "weekend", label: "Ce week-end" },
  { id: "tonight", label: "Ce soir" },
];

const sortOptions: {
  id: NonNullable<EventFilters["filter"]>;
  label: string;
}[] = [
  { id: "recent", label: "Plus récent" },
  { id: "oldest", label: "Plus ancien" },
  { id: "popular", label: "Plus populaire" },
  { id: "price-asc", label: "Prix croissant" },
  { id: "price-desc", label: "Prix décroissant" },
];

interface SearchOptions {
  category?: string;
  filter?: EventFilters["filter"];
  location?: string;
}

interface Feedback {
  error: boolean;
  message: string;
}

const resolveCategoryId = (val: string): string => {
  const normalized = val.toLowerCase().trim();
  if (
    normalized === "music" ||
    normalized.includes("concert") ||
    normalized.includes("soiree") ||
    normalized.includes("soirée") ||
    normalized.includes("musique")
  ) {
    return "music";
  }
  if (
    normalized === "sport" ||
    normalized.includes("sport") ||
    normalized.includes("match")
  ) {
    return "sport";
  }
  if (
    normalized === "tech" ||
    normalized.includes("conf") ||
    normalized.includes("tech") ||
    normalized.includes("atelier") ||
    normalized.includes("ia")
  ) {
    return "tech";
  }
  if (
    normalized === "art" ||
    normalized.includes("art") ||
    normalized.includes("theatre") ||
    normalized.includes("théâtre") ||
    normalized.includes("spectacle") ||
    normalized.includes("culture") ||
    normalized.includes("exposition") ||
    normalized.includes("cinéma") ||
    normalized.includes("cinema")
  ) {
    return "art";
  }
  if (
    normalized === "education" ||
    normalized.includes("formation") ||
    normalized.includes("seminaire") ||
    normalized.includes("séminaire")
  ) {
    return "education";
  }
  if (
    normalized === "social" ||
    normalized.includes("networking") ||
    normalized.includes("reunion") ||
    normalized.includes("réunion")
  ) {
    return "social";
  }
  if (
    normalized === "business" ||
    normalized.includes("business") ||
    normalized.includes("entrepreneur")
  ) {
    return "business";
  }
  if (
    normalized === "food" ||
    normalized.includes("food") ||
    normalized.includes("gastronomie")
  ) {
    return "food";
  }
  if (categories.some((c) => c.id === normalized)) {
    return normalized;
  }
  return "all";
};

const HERO_BACKDROP_IMAGE = "/events-hero-fallback.jpg";

function EventsContent() {
  const { user, isAuthenticated } = useAuth();
  const searchParams = useSearchParams();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationCount, setNotificationCount] = useState(0);
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);

  const [initialParams] = useState(() => {
    let sp: URLSearchParams | null = null;
    try {
      if (searchParams) sp = searchParams as unknown as URLSearchParams;
    } catch {
      // Ignoré en environnement de test
    }
    if (!sp && typeof window !== "undefined") {
      sp = new URLSearchParams(window.location.search);
    }
    const catParam = sp?.get("category") || "";
    const whenParam = sp?.get("when") || "";
    const freeParam = sp?.get("free") || "";
    const filterParam = sp?.get("filter") || sp?.get("sort") || "";
    const cityParam = sp?.get("location") || sp?.get("city") || "";
    const qParam = sp?.get("q") || sp?.get("search") || "";

    const resolvedCategory = catParam ? resolveCategoryId(catParam) : "all";
    const resolvedWhen: WhenFilter =
      whenParam === "weekend" || whenParam === "tonight" ? whenParam : "all";
    const resolvedFree = freeParam === "true" || freeParam === "1";
    const resolvedFilter: EventFilters["filter"] =
      filterParam &&
      ["recent", "oldest", "popular", "price-asc", "price-desc"].includes(
        filterParam,
      )
        ? (filterParam as EventFilters["filter"])
        : "recent";

    return {
      category: resolvedCategory,
      when: resolvedWhen,
      free: resolvedFree,
      filter: resolvedFilter,
      location: cityParam,
      search: qParam,
    };
  });

  const [searchQuery, setSearchQuery] = useState(initialParams.search);
  const [activeFilter, setActiveFilter] = useState(initialParams.category);
  const [timelineFilter, setTimelineFilter] = useState<
    "upcoming" | "past" | "participating"
  >("upcoming");
  const [sortFilter, setSortFilter] = useState<EventFilters["filter"]>(
    initialParams.filter,
  );
  const [location, setLocation] = useState(initialParams.location);
  const [whenFilter, setWhenFilter] = useState<WhenFilter>(initialParams.when);
  const [freeOnly, setFreeOnly] = useState(initialParams.free);
  const [limitedOnly, setLimitedOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showCities, setShowCities] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [showNotifications, setShowNotifications] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [queryParams, setQueryParams] = useState<EventFilters>({
    page: 1,
    category: initialParams.category,
    filter: initialParams.filter,
    location: initialParams.location,
    search: initialParams.search,
  });

  const [prevParamsString, setPrevParamsString] = useState(
    () => searchParams?.toString() ?? "",
  );
  const currentParamsString = searchParams?.toString() ?? "";

  if (prevParamsString !== currentParamsString) {
    setPrevParamsString(currentParamsString);
    let sp: URLSearchParams | null = null;
    try {
      if (searchParams) sp = searchParams as unknown as URLSearchParams;
    } catch {
      // Ignoré en environnement de test
    }
    if (!sp && typeof window !== "undefined") {
      sp = new URLSearchParams(window.location.search);
    }
    const catParam = sp?.get("category");
    const whenParam = sp?.get("when");
    const freeParam = sp?.get("free");
    const filterParam = sp?.get("filter") || sp?.get("sort");
    const cityParam = sp?.get("location") || sp?.get("city");
    const qParam = sp?.get("q") || sp?.get("search");

    if (catParam) {
      const resolved = resolveCategoryId(catParam);
      setActiveFilter(resolved);
      setQueryParams((prev) => ({ ...prev, category: resolved }));
    }
    if (whenParam === "weekend" || whenParam === "tonight") {
      setWhenFilter(whenParam);
    }
    if (freeParam === "true" || freeParam === "1") {
      setFreeOnly(true);
    }
    if (
      filterParam &&
      ["recent", "oldest", "popular", "price-asc", "price-desc"].includes(
        filterParam,
      )
    ) {
      const sort = filterParam as EventFilters["filter"];
      setSortFilter(sort);
      setQueryParams((prev) => ({ ...prev, filter: sort }));
    }
    if (cityParam) {
      setLocation(cityParam);
      setQueryParams((prev) => ({ ...prev, location: cityParam }));
    }
    if (qParam) {
      setSearchQuery(qParam);
      setQueryParams((prev) => ({ ...prev, search: qParam }));
    }
  }

  const featuredRailRef = useRef<HTMLDivElement>(null);

  const scrollFeatured = (direction: "left" | "right") => {
    if (!featuredRailRef.current) return;
    const card = featuredRailRef.current
      .firstElementChild as HTMLElement | null;
    const scrollOffset =
      (card?.offsetWidth ? card.offsetWidth + 20 : 380) *
      (direction === "left" ? -1 : 1);
    featuredRailRef.current.scrollBy({
      left: scrollOffset,
      behavior: "smooth",
    });
  };

  const { data: queryEvents = [], isLoading } = useEvents(queryParams);

  const eventList = queryEvents;

  // Un échec de chargement de la liste (hors connexion…) n'affiche pas de
  // bandeau d'erreur.
  const effectiveFeedback = feedback;

  // Google Maps (~260 Ko, pour l'autocomplétion du lieu) n'est chargé
  // qu'une fois la liste affichée, pour ne pas la ralentir.
  const eventsReady = !isLoading;
  const googleMapsReady = useGoogleMaps(["places", "marker"], {
    enabled: eventsReady,
  });

  // L'utilisateur vient déjà du layout (AuthProvider) : pas de nouvel appel.
  // Les notifications attendent la liste des événements, car Next.js
  // exécute les actions serveur l'une après l'autre : elles passeraient
  // sinon avant l'affichage des événements.
  const userId = user?.id;
  useEffect(() => {
    if (!userId || !eventsReady) return undefined;
    let active = true;

    void fetchGetNotifications(20, 0).then((notificationResponse) => {
      if (!active) return;
      setNotifications(notificationResponse.notifications);
      setNotificationCount(
        notificationResponse.notifications.filter(
          (notification) => !notification.isRead,
        ).length,
      );
      setNotificationsLoaded(true);
    });

    return () => {
      active = false;
    };
  }, [userId, eventsReady]);

  // Notification reçue en temps réel (voir RealtimeNotifications) : ajoutée
  // en tête de liste et comptée comme non lue, sans recharger la page.
  useEffect(() => {
    const handleNew = (event: globalThis.Event) => {
      const notification = (event as CustomEvent<Notification>).detail;
      if (!notification?.id) return;
      setNotifications((current) =>
        current.some((item) => item.id === notification.id)
          ? current
          : [notification, ...current],
      );
      if (!notification.isRead) setNotificationCount((count) => count + 1);
    };
    window.addEventListener(NEW_NOTIFICATION_EVENT, handleNew);
    return () => window.removeEventListener(NEW_NOTIFICATION_EVENT, handleNew);
  }, []);

  // Pastille de l'icône de l'app installée = notifications non lues, tenue
  // à jour dans l'application (une push n'est plus envoyée quand l'app est
  // ouverte, elle ne peut donc plus mettre la pastille à jour).
  useEffect(() => {
    if (!notificationsLoaded || !("setAppBadge" in navigator)) return;
    const update =
      notificationCount > 0
        ? navigator.setAppBadge(notificationCount)
        : navigator.clearAppBadge();
    void update.catch(() => {});
  }, [notificationCount, notificationsLoaded]);

  // Squelette seulement s'il n'y a encore aucune donnée : pendant un
  // rafraîchissement en arrière-plan, la liste en cache reste affichée.
  const loading = isLoading;

  useEffect(() => {
    if (!googleMapsReady) return;

    return initMapAuto<{ location: string }>(
      (update) => {
        setLocation((currentLocation) => {
          const currentForm = { location: currentLocation };
          const nextForm =
            typeof update === "function" ? update(currentForm) : update;
          return nextForm.location;
        });
      },
      { variant: "search" },
    );
  }, [googleMapsReady]);

  // Recherche en direct : la requête part quand la saisie se calme.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQueryParams((current) =>
        (current.search || "") === searchQuery
          ? current
          : { ...current, page: 1, search: searchQuery },
      );
      setCurrentPage(1);
    }, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Échap ferme les tiroirs et le menu des villes.
  useEffect(() => {
    if (!showFilters && !showCities) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setShowFilters(false);
      setShowCities(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showFilters, showCities]);

  const searchEvents = (options: SearchOptions = {}) => {
    setFeedback(null);
    setCurrentPage(1);
    setQueryParams({
      page: 1,
      search: searchQuery,
      category: options.category ?? activeFilter,
      filter: options.filter ?? sortFilter,
      location: options.location ?? location,
    });
  };

  const chooseCity = (city: string) => {
    setShowCities(false);
    setLocation(city);
    searchEvents({ location: city });
  };

  const resetFilters = () => {
    setActiveFilter("all");
    setWhenFilter("all");
    setFreeOnly(false);
    setLimitedOnly(false);
    setSortFilter("recent");
    setLocation("");
    searchEvents({ category: "all", filter: "recent", location: "" });
  };

  const [currentTime] = useState(Date.now);

  // Billets de l'utilisateur : après la liste, pour la même raison.
  const userTicketsQuery = useTicketsByUser(
    user?.id,
    Boolean(user?.id) && isAuthenticated && eventsReady,
  );

  const registeredEventIds = useMemo(() => {
    if (!isAuthenticated || !user?.id) return new Set<number>();
    const tickets = userTicketsQuery.data || [];
    const ids = new Set<number>();
    for (const t of tickets) {
      if (t.status !== "CANCELLED" && t.event?.id) {
        ids.add(Number(t.event.id));
      }
    }
    return ids;
  }, [isAuthenticated, user, userTicketsQuery.data]);

  const upcomingEvents = useMemo(() => {
    return eventList.filter((event) => {
      // Terminé, ou déjà commencé sur plusieurs jours : retiré.
      if (!isEventListable(event, currentTime)) return false;
      if (!isAuthenticated || !user?.id) return true;
      if (registeredEventIds.has(Number(event.id))) return false;
      if (Array.isArray(event.tickets)) {
        const isRegistered = event.tickets.some(
          (t) =>
            t.status !== "CANCELLED" &&
            Number(t.userId || (t.user as { id?: number })?.id) ===
              Number(user.id),
        );
        if (isRegistered) return false;
      }
      return true;
    });
  }, [eventList, currentTime, registeredEventIds, isAuthenticated, user]);

  // « À la une » : les prochains événements, du plus proche au plus lointain.
  const featuredEvents = useMemo(() => {
    const startOf = (event: Event) =>
      getEventStart(event)?.getTime() ?? Number.POSITIVE_INFINITY;
    return [...upcomingEvents]
      .sort((a, b) => startOf(a) - startOf(b))
      .slice(0, FEATURED_COUNT);
  }, [upcomingEvents]);

  const pastEvents = useMemo(
    () => eventList.filter((event) => isEventExpired(event, currentTime)),
    [eventList, currentTime],
  );

  const participatingEvents = useMemo(() => {
    if (!isAuthenticated || !user?.id) return [];
    const tickets = userTicketsQuery.data || [];
    const map = new Map<number, Event>();
    for (const t of tickets) {
      if (t.status === "CANCELLED") continue;
      const ev = t.event;
      if (ev && ev.id && !map.has(ev.id)) {
        const fullEvent = eventList.find((e) => e.id === ev.id) || ev;
        map.set(ev.id, fullEvent as Event);
      }
    }
    return Array.from(map.values());
  }, [isAuthenticated, user, userTicketsQuery.data, eventList]);

  const displayedParticipatingEvents = useMemo(() => {
    let list = participatingEvents;
    if (activeFilter && activeFilter !== "all") {
      list = list.filter((e) => e.category === activeFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (e) =>
          e.title?.toLowerCase().includes(q) ||
          e.location?.toLowerCase().includes(q) ||
          e.description?.toLowerCase().includes(q),
      );
    }
    return list;
  }, [participatingEvents, activeFilter, searchQuery]);

  const timelineEvents =
    timelineFilter === "past"
      ? pastEvents
      : timelineFilter === "participating"
        ? displayedParticipatingEvents
        : upcomingEvents;

  // Filtres du tiroir (date, gratuit, places limitées, catégorie, ville, tri), appliqués à la liste.
  const displayedEvents = useMemo(() => {
    const filtered = timelineEvents.filter((event) => {
      if (activeFilter && activeFilter !== "all") {
        const cat = (event.category || "").toLowerCase();
        const title = (event.title || "").toLowerCase();
        const desc = (event.description || "").toLowerCase();

        if (activeFilter === "music") {
          const isMusic =
            cat === "music" ||
            cat === "musique" ||
            cat === "concert" ||
            title.includes("concert") ||
            title.includes("musique") ||
            title.includes("soirée") ||
            title.includes("soiree") ||
            title.includes("dj") ||
            desc.includes("concert") ||
            desc.includes("musique");
          if (!isMusic) return false;
        } else if (activeFilter === "sport") {
          const isSport =
            cat === "sport" ||
            title.includes("sport") ||
            title.includes("match") ||
            title.includes("tournoi");
          if (!isSport) return false;
        } else if (activeFilter === "tech") {
          const isTech =
            cat === "tech" ||
            title.includes("tech") ||
            title.includes("ia") ||
            title.includes("conf") ||
            title.includes("innovation") ||
            title.includes("atelier");
          if (!isTech) return false;
        } else if (activeFilter === "art") {
          const isArt =
            cat === "art" ||
            title.includes("cinéma") ||
            title.includes("cinema") ||
            title.includes("theatre") ||
            title.includes("culture") ||
            title.includes("film");
          if (!isArt) return false;
        } else if (activeFilter === "education") {
          const isEdu =
            cat === "education" ||
            title.includes("formation") ||
            title.includes("atelier") ||
            title.includes("cours");
          if (!isEdu) return false;
        } else if (activeFilter === "business") {
          const isBiz =
            cat === "business" ||
            title.includes("entrepreneur") ||
            title.includes("business") ||
            title.includes("forum");
          if (!isBiz) return false;
        } else if (activeFilter === "social") {
          const isSocial =
            cat === "social" ||
            title.includes("networking") ||
            title.includes("rencontre");
          if (!isSocial) return false;
        } else if (cat !== activeFilter) {
          return false;
        }
      }
      if (whenFilter === "tonight" && !isTonight(event, currentTime)) {
        return false;
      }
      if (whenFilter === "weekend" && !isThisWeekend(event, currentTime)) {
        return false;
      }
      if (freeOnly && !isFreeEvent(event)) return false;
      if (limitedOnly && !isAlmostFull(event)) return false;
      if (location && event.location) {
        if (!event.location.toLowerCase().includes(location.toLowerCase())) {
          return false;
        }
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortFilter === "price-asc") {
        const pA = isFreeEvent(a) ? 0 : Number(a.paymentPrice || 0);
        const pB = isFreeEvent(b) ? 0 : Number(b.paymentPrice || 0);
        if (pA !== pB) return pA - pB;
        return (Number(a.id) || 0) - (Number(b.id) || 0);
      }
      if (sortFilter === "price-desc") {
        const pA = isFreeEvent(a) ? 0 : Number(a.paymentPrice || 0);
        const pB = isFreeEvent(b) ? 0 : Number(b.paymentPrice || 0);
        if (pA !== pB) return pB - pA;
        return (Number(a.id) || 0) - (Number(b.id) || 0);
      }
      if (sortFilter === "popular") {
        const tA = Array.isArray(a.tickets) ? a.tickets.length : 0;
        const tB = Array.isArray(b.tickets) ? b.tickets.length : 0;
        if (tA !== tB) return tB - tA;
        return (Number(b.id) || 0) - (Number(a.id) || 0);
      }

      const getEventTime = (ev: Event) => {
        const start = getEventStart(ev);
        if (start && !Number.isNaN(start.getTime())) {
          return start.getTime();
        }
        if (ev.startDate) {
          const d = new Date(ev.startDate).getTime();
          if (!Number.isNaN(d)) return d;
        }
        return 0;
      };

      const tA = getEventTime(a);
      const tB = getEventTime(b);
      const idA = Number(a.id) || 0;
      const idB = Number(b.id) || 0;

      if (sortFilter === "oldest") {
        if (timelineFilter === "past") {
          // Événements passés : le plus ancien en premier (débuté le plus loin dans le passé)
          if (tA !== tB) return tA - tB;
          return idA - idB;
        }
        // Événements à venir : « Plus ancien » classe les dates les plus lointaines
        // et les événements créés le plus tôt en premier
        if (tA !== tB) return tB - tA;
        return idA - idB;
      }

      // Par défaut (« Plus récent ») :
      if (timelineFilter === "past") {
        // Événements passés : terminé le plus récemment en premier
        if (tA !== tB) return tB - tA;
        return idB - idA;
      }
      // Événements à venir : du plus proche chronologiquement au plus lointain
      if (tA !== tB) return tA - tB;
      return idB - idA;
    });
  }, [
    timelineEvents,
    timelineFilter,
    activeFilter,
    whenFilter,
    freeOnly,
    limitedOnly,
    location,
    sortFilter,
    currentTime,
  ]);

  const hasActiveFilters =
    activeFilter !== "all" ||
    whenFilter !== "all" ||
    freeOnly ||
    limitedOnly ||
    sortFilter !== "recent" ||
    Boolean(location);

  const totalPages = Math.max(
    1,
    Math.ceil(displayedEvents.length / EVENTS_PER_PAGE),
  );
  const visibleEvents = useMemo(() => {
    const start = (currentPage - 1) * EVENTS_PER_PAGE;
    return displayedEvents.slice(start, start + EVENTS_PER_PAGE);
  }, [currentPage, displayedEvents]);

  const handlePageChange = (pageNumber: number) => {
    const nextPage = Math.min(Math.max(pageNumber, 1), totalPages);
    setCurrentPage(nextPage);
    document
      .querySelector(`.${style.eventsSection}`)
      ?.scrollIntoView({ behavior: "smooth" });
  };

  const selectTimeline = (value: typeof timelineFilter) => {
    setTimelineFilter(value);
    setCurrentPage(1);
  };

  const timelineTabs = [
    { id: "upcoming" as const, label: "À venir", count: upcomingEvents.length },
    { id: "past" as const, label: "Passés", count: pastEvents.length },
    ...(isAuthenticated || user
      ? [
          {
            id: "participating" as const,
            label: "Inscrits",
            count: participatingEvents.length,
          },
        ]
      : []),
  ];

  const listHeading =
    timelineFilter === "participating"
      ? "Mes participations"
      : timelineFilter === "past"
        ? "Événements passés"
        : "Événements à venir";

  const cityLabel = location || "Toutes les villes";

  return (
    <>
      <main
        className={`${style.eventsPage} ${
          !isAuthenticated ? style.withPublicNavbar : ""
        } ${isAuthenticated ? style.withMobileSidebar : ""}`}
      >
        <DarkBrowserChrome />
        {/* ---- Haut de page immersif ---------------------------------- */}
        {/* Photo de fond : derrière tout le haut de la page. */}
        <div className={style.heroBackdrop} aria-hidden="true">
          <Image
            src={HERO_BACKDROP_IMAGE}
            alt=""
            fill
            priority
            sizes="100vw"
            className={style.heroImage}
          />
          <div className={style.heroBeamLeft} />
          <div className={style.heroBeamRight} />
          <div className={style.heroStagePulse} />
          <div className={style.heroBokeh} />
          <div className={style.heroShade} />
        </div>
        <div className={style.hero}>
          <div className={style.container}>
            <header className={style.heroHeader}>
              <div className={style.cityPicker}>
                <button
                  type="button"
                  className={style.cityButton}
                  aria-haspopup="listbox"
                  aria-expanded={showCities}
                  onClick={() => setShowCities((open) => !open)}
                >
                  <MapPin size={14} aria-hidden="true" />
                  <span>{cityLabel}</span>
                  <ChevronDown
                    size={12}
                    aria-hidden="true"
                    className={showCities ? style.chevronOpen : ""}
                  />
                </button>
                {showCities && (
                  <>
                    <button
                      type="button"
                      className={style.cityBackdrop}
                      aria-label="Fermer la liste des villes"
                      onClick={() => setShowCities(false)}
                    />
                    <ul
                      className={style.cityMenu}
                      role="listbox"
                      aria-label="Ville"
                    >
                      {cities.map((city) => {
                        const selected = location === city;
                        return (
                          <li key={city || "all"}>
                            <button
                              type="button"
                              role="option"
                              aria-selected={selected}
                              className={`${style.cityOption} ${
                                selected ? style.selected : ""
                              }`}
                              onClick={() => chooseCity(city)}
                            >
                              <MapPin size={13} aria-hidden="true" />
                              <span>{city || "Toutes les villes"}</span>
                              {selected && (
                                <Check
                                  size={14}
                                  aria-hidden="true"
                                  className={style.cityCheck}
                                />
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </div>

              <div className={style.headerActions}>
                {isAuthenticated &&
                  (user?.role === "ORGANISATEUR" || user?.role === "ADMIN") && (
                    <Link
                      href="/events/new"
                      className={style.createEventBtn}
                      aria-label="Créer un événement"
                      title="Créer un événement"
                    >
                      <Plus size={15} strokeWidth={2.6} aria-hidden="true" />
                      <span className={style.createEventLabel}>Créer</span>
                    </Link>
                  )}
                {isAuthenticated && (
                  <button
                    type="button"
                    className={style.roundButton}
                    onClick={() => setShowNotifications(true)}
                    aria-label="Ouvrir les notifications"
                  >
                    <Bell size={16} aria-hidden="true" />
                    {notificationCount > 0 && (
                      <span className={style.notificationCount}>
                        {notificationCount}
                      </span>
                    )}
                  </button>
                )}
                <Link
                  href={isAuthenticated ? "/tickets" : "/auth/login"}
                  className={`${style.roundButton} ${style.ticketsButton}`}
                  aria-label="Mes billets"
                  title="Mes billets"
                >
                  <Ticket size={16} aria-hidden="true" />
                  {participatingEvents.length > 0 && (
                    <span className={style.ticketDot} aria-hidden="true" />
                  )}
                </Link>
              </div>
            </header>

            <section className={style.heroIntro}>
              <h1 className={style.heroTitle}>
                Vivez vos meilleures{" "}
                <span className={style.heroGradient}>
                  soirées &amp; sorties
                </span>
              </h1>

              <div className={style.searchBar}>
                <Search
                  size={14}
                  aria-hidden="true"
                  className={style.searchIcon}
                />
                <input
                  type="search"
                  placeholder="Rechercher un concert, DJ, match..."
                  aria-label="Rechercher un événement"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") searchEvents();
                  }}
                />
                <button
                  type="button"
                  className={style.filterButton}
                  aria-label="Filtres"
                  aria-haspopup="dialog"
                  onClick={() => setShowFilters(true)}
                >
                  <SlidersHorizontal size={13} aria-hidden="true" />
                  {hasActiveFilters && (
                    <span className={style.filterDot} aria-hidden="true" />
                  )}
                </button>
              </div>
            </section>
          </div>
        </div>

        {/* ---- Catégories --------------------------------------------- */}
        <div className={style.container}>
          <div
            className={style.categoryTabs}
            role="group"
            aria-label="Catégories"
          >
            {categories.map(({ id, label, Icon }) => (
              <button
                type="button"
                key={id}
                className={`${style.categoryPill} ${
                  activeFilter === id ? style.active : ""
                }`}
                aria-pressed={activeFilter === id}
                onClick={() => {
                  setActiveFilter(id);
                  searchEvents({ category: id });
                }}
              >
                <Icon size={14} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* ---- À la une ------------------------------------------------ */}
        {/* Pendant le chargement, des cartes vides réservent la place de la
            sélection : la liste en dessous ne saute pas quand elle arrive. */}
        {(featuredEvents.length > 0 || loading) && (
          <section
            className={`${style.container} ${style.featured}`}
            aria-labelledby="featured-title"
            aria-busy={loading && featuredEvents.length === 0}
          >
            <div className={style.sectionHead}>
              <div className={style.featuredTitleRow}>
                <h2 id="featured-title" className={style.featuredTitle}>
                  À la une
                </h2>
                <span className={style.mutedTag}>
                  Sélection {location || "GetEvent"}
                </span>
              </div>

              <div className={style.railNavButtons}>
                <button
                  type="button"
                  className={style.railNavBtn}
                  onClick={() => scrollFeatured("left")}
                  aria-label="Événements précédents"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={style.railNavBtn}
                  onClick={() => scrollFeatured("right")}
                  aria-label="Événements suivants"
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div ref={featuredRailRef} className={style.featuredRail}>
              {featuredEvents.length === 0 &&
                [0, 1, 2].map((key) => (
                  <div
                    key={key}
                    className={`${style.featuredCard} ${style.featuredSkeleton}`}
                    aria-hidden="true"
                  />
                ))}
              {featuredEvents.map((event, index) => {
                const dateBlock = getDateBlock(event);
                const urgency = getEventUrgency(event, currentTime);
                return (
                  <Link
                    key={event.id}
                    href={`/events/${event.id}`}
                    className={style.featuredCard}
                  >
                    {event.image && (
                      <Image
                        src={event.image}
                        alt=""
                        fill
                        sizes="(max-width: 768px) 275px, 320px"
                        loading={index < 2 ? "eager" : "lazy"}
                        className={style.featuredImage}
                      />
                    )}
                    <div className={style.featuredShade} aria-hidden="true" />

                    <div className={style.featuredTop}>
                      {dateBlock && (
                        <span className={style.dateGlass}>
                          {dateBlock.weekday} {dateBlock.day} {dateBlock.month}
                        </span>
                      )}
                      <span className={style.featuredCategory}>
                        {getCategoryLabel(event.category)}
                      </span>
                      {urgency && (
                        <span className={style.urgencyPill}>
                          <UrgencyIcon tone={urgency.tone} />
                          {urgency.label}
                        </span>
                      )}
                    </div>

                    <div className={style.featuredBottom}>
                      <h3 className={style.featuredName}>{event.title}</h3>
                      <div className={style.featuredMeta}>
                        <p className={style.featuredVenue}>
                          {event.isOnline ? (
                            <Video size={12} aria-hidden="true" />
                          ) : (
                            <MapPin size={12} aria-hidden="true" />
                          )}
                          <span>{getEventLocationLabel(event)}</span>
                        </p>
                        <span className={style.pricePill}>
                          {formatEventPrice(event)}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* ---- Liste des événements ------------------------------------ */}
        <section className={`${style.container} ${style.eventsSection}`}>
          <div className={style.sectionHead}>
            <h2 className={style.listHeading}>{listHeading}</h2>
            <span className={style.mutedTag}>
              {loading
                ? "Chargement..."
                : `${displayedEvents.length} sortie${
                    displayedEvents.length > 1 ? "s" : ""
                  }`}
            </span>
          </div>

          <div
            className={style.segmented}
            role="tablist"
            aria-label="Période"
            style={{
              gridTemplateColumns: `repeat(${timelineTabs.length}, 1fr)`,
            }}
          >
            {timelineTabs.map((tab) => {
              const active = timelineFilter === tab.id;
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  key={tab.id}
                  className={`${style.segment} ${active ? style.active : ""}`}
                  onClick={() => selectTimeline(tab.id)}
                >
                  <span>{tab.label}</span>
                  <span className={style.segmentCount}>{tab.count}</span>
                </button>
              );
            })}
          </div>

          <EventCard
            message={effectiveFeedback}
            eventList={visibleEvents}
            loading={loading}
            current_user={user}
            state={effectiveFeedback}
            show={Boolean(effectiveFeedback)}
            handleClose={() => setFeedback(null)}
            emptyMessage={
              timelineFilter === "participating" ? (
                <>
                  Vous n&apos;êtes inscrit à aucun événement pour le moment.
                  <br />
                  Explorez les événements à venir et réservez vos places !
                </>
              ) : hasActiveFilters || searchQuery || activeFilter !== "all" ? (
                <>
                  <SearchX
                    size={32}
                    aria-hidden="true"
                    className={style.emptyIcon}
                  />
                  <strong>Aucune sortie trouvée</strong>
                  <br />
                  Essayez de réinitialiser vos filtres ou de changer de
                  catégorie.
                </>
              ) : undefined
            }
          />

          {displayedEvents.length > EVENTS_PER_PAGE && (
            <nav className={style.pagination} aria-label="Pagination">
              <button
                type="button"
                className={style.pageButton}
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                aria-label="Page précédente"
              >
                ‹
              </button>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                (page) => (
                  <button
                    type="button"
                    key={page}
                    className={`${style.pageButton} ${
                      page === currentPage ? style.active : ""
                    }`}
                    aria-current={page === currentPage ? "page" : undefined}
                    onClick={() => handlePageChange(page)}
                  >
                    {page}
                  </button>
                ),
              )}
              <button
                type="button"
                className={style.pageButton}
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                aria-label="Page suivante"
              >
                ›
              </button>
            </nav>
          )}
        </section>

        {/* ---- Tiroir des filtres (toujours monté : le champ « Où ? » est
             remplacé par l'autocomplétion Google au chargement) -------- */}
        <div
          className={`${style.sheetOverlay} ${showFilters ? style.open : ""}`}
          aria-hidden={!showFilters}
          inert={!showFilters}
        >
          <button
            type="button"
            className={style.sheetBackdrop}
            aria-label="Fermer les filtres"
            tabIndex={-1}
            onClick={() => setShowFilters(false)}
          />
          <div
            className={style.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="filters-title"
          >
            <div className={style.sheetHandle} aria-hidden="true" />
            <div className={style.sheetHeader}>
              <h3 id="filters-title" className={style.sheetTitle}>
                Affiner les sorties
              </h3>
              <button
                type="button"
                className={style.sheetClose}
                aria-label="Fermer"
                onClick={() => setShowFilters(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className={style.sheetGroup}>
              <p className={style.sheetLabel}>Quand ?</p>
              <div className={style.whenGrid}>
                {whenOptions.map((option) => (
                  <button
                    type="button"
                    key={option.id}
                    className={`${style.choicePill} ${
                      whenFilter === option.id ? style.active : ""
                    }`}
                    aria-pressed={whenFilter === option.id}
                    onClick={() => setWhenFilter(option.id)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={style.sheetGroup}>
              <p className={style.sheetLabel}>Tarif</p>
              <div className={style.toggleGrid}>
                <button
                  type="button"
                  className={style.toggle}
                  aria-pressed={freeOnly}
                  onClick={() => setFreeOnly((value) => !value)}
                >
                  <span>Entrée gratuite uniquement</span>
                  <span className={style.checkBox} aria-hidden="true">
                    {freeOnly && <Check size={12} strokeWidth={3} />}
                  </span>
                </button>
                <button
                  type="button"
                  className={style.toggle}
                  aria-pressed={limitedOnly}
                  onClick={() => setLimitedOnly((value) => !value)}
                >
                  <span className={style.toggleLabel}>
                    <Flame
                      size={14}
                      aria-hidden="true"
                      className={style.amber}
                    />
                    Places limitées
                  </span>
                  <span className={style.checkBox} aria-hidden="true">
                    {limitedOnly && <Check size={12} strokeWidth={3} />}
                  </span>
                </button>
              </div>
            </div>

            <div className={style.sheetGroup}>
              <label className={style.sheetLabel} htmlFor="pac_input">
                Où ?
              </label>
              <div className={style.locationField}>
                <MapPin size={15} aria-hidden="true" />
                <input
                  type="text"
                  id="pac_input"
                  placeholder="Ville, salle ou adresse"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                />
              </div>
              <div id="pac_card" className={style.mapContainer}>
                <div id="maps" />
                <div id="infowindow-content">
                  <span id="place-name" />
                  <span id="place-address" />
                </div>
              </div>
            </div>

            <div className={style.sheetGroup}>
              <label className={style.sheetLabel} htmlFor="event-sort">
                Trier par
              </label>
              <div className={style.selectField}>
                <select
                  id="event-sort"
                  value={sortFilter}
                  onChange={(event) => {
                    setSortFilter(event.target.value as EventFilters["filter"]);
                    setCurrentPage(1);
                  }}
                >
                  {sortOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} aria-hidden="true" />
              </div>
            </div>

            <div className={style.sheetActions}>
              <button
                type="button"
                className={style.resetButton}
                onClick={resetFilters}
              >
                Réinitialiser
              </button>
              <button
                type="button"
                className={style.applyButton}
                onClick={() => {
                  setShowFilters(false);
                  searchEvents();
                }}
              >
                Voir les événements
              </button>
            </div>
          </div>
        </div>
      </main>

      <NotificationModal
        isOpen={showNotifications}
        onClose={() => setShowNotifications(false)}
        notifications={notifications}
        setNotifications={setNotifications}
        setNotificationCount={setNotificationCount}
      />
    </>
  );
}

export default function EventsClient() {
  return (
    <Suspense fallback={null}>
      <EventsContent />
    </Suspense>
  );
}
