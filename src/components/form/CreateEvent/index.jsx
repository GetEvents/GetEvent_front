"use client";

import {
  useCardPayments,
  usePayoutTiming,
} from "@/context/SiteSettingsContext";
import style from "./style.module.scss";
import Button from "@/components/ui/button";
import Input from "@/components/ui/Input/input";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  Eye,
  Globe,
  Images,
  ImageUp,
  ListOrdered,
  MapPin,
  Plus,
  Trash2,
  TriangleAlert,
  UserCheck,
  X,
} from "lucide-react";
import { useCreateEvent, useEvent, useUpdateEvent } from "@/hooks/useEvents";
import { initMapAuto } from "@/utils/autocomplet";
import { useGoogleMaps } from "@/hooks/useGoogleMaps";
import { useRouter } from "next/navigation";
import { useNotification } from "@/components/Notification/NotificationProvider";
import { useAuth } from "@/hooks/useAuth";
import { canSellTickets } from "@/lib/payment-countries";
import { CATEGORY_LABELS, EVENT_CATEGORIES } from "@/lib/categories";
import { findInvalidEventStep } from "@/lib/event-form-validation";
import { PLATFORM_FEE_PERCENT, ticketPrice } from "@/lib/fees";
import FeePayerModal from "./FeePayerModal";
import {
  clearEventDraft,
  draftToImage,
  imageToDraft,
  loadEventDraft,
  saveEventDraft,
} from "@/lib/event-draft";

// Inscription en organisateur, puis retour au formulaire (brouillon repris).
const GUEST_PUBLISH_URL = "/auth/register?role=ORGANISATEUR&from=/events/new";

const MAX_GALLERY_PHOTOS = 4;

const DEFAULT_TICKET_TYPES = [
  {
    name: "Standard",
    description: "",
    price: "",
    quantity: "",
    maxPerOrder: 10,
  },
];

// Durée par défaut quand l'heure de fin n'est pas renseignée.
// Affiche : formats acceptés par le back, poids limité par l'envoi (5 Mo).
const POSTER_TYPES = ["image/jpeg", "image/png", "image/webp"];
const POSTER_ACCEPT = POSTER_TYPES.join(",");
const POSTER_MAX_BYTES = 5 * 1024 * 1024;

const DEFAULT_DURATION_HOURS = 3;

// Formulaire de création / modification d'événement sur un seul écran :
// l'essentiel en haut, les détails facultatifs repliés, et un aperçu en
// direct façon billet.
// guest : visiteur sans compte. Le formulaire est gardé en brouillon sur
// l'appareil ; le compte n'est demandé qu'au moment de publier.
const CreateEvent = ({ id, guest = false }) => {
  const cardPayments = useCardPayments();
  const payoutTiming = usePayoutTiming();
  const googleMapsReady = useGoogleMaps(["places", "marker"]);
  const createMutation = useCreateEvent();
  const updateMutation = useUpdateEvent();
  const mutation = id ? updateMutation : createMutation;
  const state = mutation.data;
  const pending = mutation.isPending;
  const eventQuery = useEvent(id ? Number(id) : 0);
  const router = useRouter();
  const { user } = useAuth();
  // Vente de billets réservée aux organisateurs des pays pris en charge
  // (le backend refuse aussi un événement payant hors de ces pays).
  const ticketSalesBlocked = !canSellTickets(user?.pays);

  // Détails facultatifs repliés à la création, ouverts en modification.
  const [showDetails, setShowDetails] = useState(Boolean(id));
  // Étape « Récapitulatif » : relecture avant la publication.
  const [reviewing, setReviewing] = useState(false);
  // Date et heure de fin : repliées tant qu'elles sont vides.
  const [showEnd, setShowEnd] = useState(false);
  // Fenêtre « Qui paie la commission ? ».
  const [askFeePayer, setAskFeePayer] = useState(false);
  const [eventImage, setEventImage] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
  const imagePreviewUrlRef = useRef(null);
  // Galerie photos supplémentaires (jusqu'à 4 : URLs déjà en base + nouveaux fichiers)
  const [existingGallery, setExistingGallery] = useState([]);
  const [galleryFiles, setGalleryFiles] = useState([]);
  const galleryFilesRef = useRef([]);
  // Types de billets (création d'un événement payant)
  const [ticketTypes, setTicketTypes] = useState(DEFAULT_TICKET_TYPES);
  // Programme / déroulé horaire facultatif
  const [program, setProgram] = useState([]);
  const [event, setEvent] = useState(null);
  const { notify } = useNotification();
  // Brouillon (création seulement) : repris au montage, enregistré au fil de
  // la saisie.
  const useDraft = !id;
  const [draftReady, setDraftReady] = useState(!useDraft);
  const [draftRestored, setDraftRestored] = useState(false);
  const draftImageRef = useRef(null);
  const skipDraftSaveRef = useRef(false);
  const [form, setForm] = useState({
    title: "",
    category: "",
    description: "",
    image: null,
    startDate: "",
    startTime: "",
    endDate: "",
    endTime: "",
    location: "",
    isOnline: false,
    onlineUrl: "",
    capacity: 0,
    isFree: true,
    paymentPrice: "",
    // Commission payée par les participants (sinon par l'organisateur).
    feePaidByBuyer: false,
    nominative: false,
    practicalInfo: "",
    refundPolicy: "",
  });
  const formatTime = (timeString) => {
    if (!timeString) return "00:00";

    // Cas ISO (ex: 2026-02-15T01:01:00.000Z)
    if (timeString.includes("T")) {
      const date = new Date(timeString);
      if (!Number.isNaN(date.getTime())) {
        const hours = String(date.getHours()).padStart(2, "0");
        const minutes = String(date.getMinutes()).padStart(2, "0");
        return `${hours}:${minutes}`; // HH:MM (heure locale)
      }
    }

    // Cas HH:MM ou HH:MM:SS
    const [hour = "00", minute = "00"] = timeString.split(":");
    return `${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`;
  };
  const handleEventImageChange = (file) => {
    if (imagePreviewUrlRef.current) {
      URL.revokeObjectURL(imagePreviewUrlRef.current);
    }

    const nextPreviewUrl = file ? URL.createObjectURL(file) : null;
    imagePreviewUrlRef.current = nextPreviewUrl;
    setEventImage(file || null);
    setImagePreviewUrl(nextPreviewUrl);
  };

  // Nouvelle affiche choisie : elle rejoint le brouillon.
  const handleEventImagePick = async (file) => {
    if (file && !POSTER_TYPES.includes(file.type)) {
      notify(
        "Affiche refusée : choisissez une image JPG, PNG ou WebP.",
        "error",
      );
      return;
    }
    if (file && file.size > POSTER_MAX_BYTES) {
      notify(
        "Affiche trop lourde : 5 Mo maximum. Réduisez-la puis réessayez.",
        "error",
      );
      return;
    }
    handleEventImageChange(file);
    if (id) return;
    draftImageRef.current = file ? await imageToDraft(file) : null;
    const result = persistDraft();
    if (result.imageDropped) {
      notify(
        "L'affiche est trop lourde pour le brouillon : vous la rajouterez avant de publier.",
        "info",
      );
    }
  };

  const handleGalleryAdd = (fileList) => {
    const incoming = Array.from(fileList || []).filter((f) =>
      f?.type?.startsWith("image/"),
    );
    if (!incoming.length) return;
    const remainingSlots =
      MAX_GALLERY_PHOTOS - existingGallery.length - galleryFiles.length;
    if (remainingSlots <= 0) {
      notify(
        `Maximum ${MAX_GALLERY_PHOTOS} photos supplémentaires dans la galerie.`,
        "info",
      );
      return;
    }
    const added = incoming.slice(0, remainingSlots).map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    const next = [...galleryFiles, ...added];
    galleryFilesRef.current = next;
    setGalleryFiles(next);
  };

  const handleRemoveExistingGallery = (url) => {
    setExistingGallery((prev) => prev.filter((item) => item !== url));
  };

  const handleRemoveNewGallery = (index) => {
    setGalleryFiles((prev) => {
      const target = prev[index];
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      const next = prev.filter((_, idx) => idx !== index);
      galleryFilesRef.current = next;
      return next;
    });
  };

  const updateTicketType = (index, field, value) => {
    setTicketTypes((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    );
  };

  const addTicketTypeRow = () => {
    if (ticketTypes.length >= 10) return;
    // Le bouton dit « Ajouter un billet VIP » tant qu'il n'y a qu'un billet :
    // la nouvelle ligne arrive donc déjà nommée « VIP ».
    setTicketTypes((prev) => [
      ...prev,
      {
        name: prev.length === 1 ? "VIP" : "",
        description: "",
        price: "",
        quantity: "",
        maxPerOrder: 10,
      },
    ]);
  };

  const removeTicketTypeRow = (index) => {
    setTicketTypes((prev) =>
      prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev,
    );
  };

  const addProgramRow = () => {
    if (program.length >= 20) return;
    setProgram((prev) => [...prev, { time: "", title: "", description: "" }]);
  };

  const updateProgramRow = (index, field, value) => {
    setProgram((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    );
  };

  const removeProgramRow = (index) => {
    setProgram((prev) => prev.filter((_, idx) => idx !== index));
  };

  useEffect(() => {
    return () => {
      if (imagePreviewUrlRef.current) {
        URL.revokeObjectURL(imagePreviewUrlRef.current);
      }
      for (const item of galleryFilesRef.current) {
        if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  // Reprise du brouillon enregistré sur l'appareil.
  useEffect(() => {
    if (!useDraft) return undefined;
    let cancelled = false;
    const draft = loadEventDraft();
    (async () => {
      if (draft) {
        if (draft.form) setForm((prev) => ({ ...prev, ...draft.form }));
        if (Array.isArray(draft.ticketTypes) && draft.ticketTypes.length) {
          setTicketTypes(draft.ticketTypes);
        }
        if (Array.isArray(draft.program)) setProgram(draft.program);
        if (
          draft.form?.nominative ||
          draft.form?.practicalInfo ||
          draft.form?.refundPolicy
        ) {
          setShowDetails(true);
        }
        if (draft.image) {
          const file = await draftToImage(draft.image);
          if (cancelled) return;
          if (file) {
            draftImageRef.current = draft.image;
            handleEventImageChange(file);
          }
        }
        setDraftRestored(true);
      }
      if (!cancelled) setDraftReady(true);
    })();
    return () => {
      cancelled = true;
    };
    // Une seule fois, au montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistDraft = (extra = {}) =>
    saveEventDraft({
      step: 1,
      form: { ...form, image: null },
      ticketTypes,
      program,
      image: draftImageRef.current,
      ...extra,
    });

  // Enregistrement au fil de la saisie (après la reprise, pour ne pas
  // écraser le brouillon par un formulaire vide).
  useEffect(() => {
    if (!useDraft || !draftReady || skipDraftSaveRef.current) return undefined;
    const timer = setTimeout(() => {
      persistDraft();
    }, 500);
    return () => clearTimeout(timer);
    // persistDraft lit les mêmes valeurs que ces dépendances.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useDraft, draftReady, form, ticketTypes, program]);

  const discardDraft = () => {
    skipDraftSaveRef.current = true;
    clearEventDraft();
    window.location.reload();
  };

  // Autocomplétion Google du lieu (le champ n'existe qu'en présentiel).
  useEffect(() => {
    if (!form.isOnline && googleMapsReady) return initMapAuto(setForm);
  }, [form.isOnline, googleMapsReady]);

  // Charger l'événement uniquement au montage du composant
  useEffect(() => {
    if (state?.message) {
      notify(state.message, state?.error ? "error" : "success");

      if (!state?.error && state.redirect) {
        if (!id) {
          skipDraftSaveRef.current = true;
          clearEventDraft();
        }
        window.location.href = state.redirect;
      }
    }
  }, [id, notify, state?.error, state?.message, state?.redirect]);

  // Date venant de l'API (ISO) → « aaaa-mm-jj » pour le champ date.
  // Une date déjà au bon format est gardée telle quelle : la reconvertir
  // casserait la saisie en cours (année incomplète « 0002 » → « 2-12-12 »,
  // valeur que le navigateur rejette en vidant le champ).
  function formatDate(dateString) {
    if (!dateString) return "";
    const isoDay = /^(\d{4}-\d{2}-\d{2})/.exec(dateString);
    if (isoDay) return isoDay[1];
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "";
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  // Charger les détails de l'événement en mode édition (une seule fois)
  useEffect(() => {
    if (id && eventQuery.data) {
      const eventData = eventQuery.data?.event ?? eventQuery.data;
      if (!eventData) return;

      // Hydrate the editable form once the asynchronous event query has resolved.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEvent(eventData);
      setForm({
        title: eventData.title ?? "",
        category: eventData.category ?? "",
        description: eventData.description ?? "",
        image: eventData.image ?? null,
        startDate: formatDate(eventData.startDate),
        startTime: formatTime(eventData.startTime || eventData.startDate),
        endDate: formatDate(eventData.endDate),
        endTime: formatTime(eventData.endTime || eventData.endDate),
        location: eventData.location ?? "",
        isOnline: Boolean(eventData.isOnline),
        onlineUrl: eventData.onlineUrl ?? "",
        capacity: eventData.capacity ?? 0,
        isFree: !eventData.paymentRequired,
        // Prix de l'organisateur : sans la commission si les participants la
        // paient.
        paymentPrice: eventData.basePrice ?? eventData.paymentPrice ?? "",
        feePaidByBuyer: Boolean(eventData.feePaidByBuyer),
        nominative: Boolean(eventData.nominative),
        practicalInfo: eventData.practicalInfo ?? "",
        refundPolicy: eventData.refundPolicy ?? "",
      });
      setImagePreviewUrl(eventData.image ?? null);
      setExistingGallery(
        Array.isArray(eventData.gallery) ? eventData.gallery : [],
      );
      setProgram(
        Array.isArray(eventData.program)
          ? eventData.program.map((step) => ({
              time: step?.time ?? "",
              title: step?.title ?? "",
              description: step?.description ?? "",
            }))
          : [],
      );
    }
  }, [eventQuery.data, id]);

  const endVisible = showEnd || Boolean(form.endDate || form.endTime);
  const clearEnd = () => {
    setForm((prev) => ({ ...prev, endDate: "", endTime: "" }));
    setShowEnd(false);
  };
  const isFreeEntry = ticketSalesBlocked || form.isFree;
  const setTicketMode = (free) =>
    setForm((prev) => ({ ...prev, isFree: free }));

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prevForm) => ({
      ...prevForm,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  // Une seule validation avant publication (mêmes règles que l'action
  // serveur) : l'essentiel est obligatoire, le reste est facultatif.
  const isCreation = !id;
  const activeCustomTypes = isCreation && !ticketSalesBlocked && !form.isFree;
  const customTypesTotalQty = ticketTypes.reduce(
    (sum, t) => sum + (parseInt(t.quantity, 10) || 0),
    0,
  );
  // Billets payants : la capacité est la somme des places de chaque billet.
  const effectiveCapacity = activeCustomTypes
    ? customTypesTotalQty
    : form.capacity;
  const cleanedProgram = program
    .map((p) => ({
      time: String(p.time || "").trim(),
      title: String(p.title || "").trim(),
      description: String(p.description || "").trim(),
    }))
    .filter((p) => p.title.length > 0);

  // Fin non renseignée : même jour, 3 h après le début.
  const withDefaultEnd = (values) => {
    if (values.endDate && values.endTime) return values;
    if (!values.startDate || !values.startTime) return values;
    const start = new Date(
      `${values.startDate}T${formatTime(values.startTime)}`,
    );
    if (Number.isNaN(start.getTime())) return values;
    const end = new Date(start.getTime() + DEFAULT_DURATION_HOURS * 3600000);
    const pad = (n) => String(n).padStart(2, "0");
    return {
      ...values,
      endDate:
        values.endDate ||
        `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`,
      endTime:
        values.endTime || `${pad(end.getHours())}:${pad(end.getMinutes())}`,
    };
  };

  const getFormValues = (values = form) => ({
    ...values,
    capacity: effectiveCapacity,
    hasImage: Boolean(eventImage || values.image || imagePreviewUrl),
    hasCustomTicketTypes: activeCustomTypes,
    ticketTypes: activeCustomTypes ? ticketTypes : undefined,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();

    const finalForm = withDefaultEnd(form);
    if (finalForm !== form) setForm(finalForm);

    const invalid = findInvalidEventStep(getFormValues(finalForm), {
      isCreation,
    });
    if (invalid) {
      notify(invalid.message, "error");
      return;
    }

    // Premier clic : récapitulatif à relire ; le second publie.
    if (!reviewing) {
      setReviewing(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    // Sans compte : le brouillon est gardé, puis inscription. Le formulaire
    // le reprend au retour, prêt à publier.
    if (guest) {
      skipDraftSaveRef.current = true;
      const result = persistDraft({
        form: { ...finalForm, image: null },
        pendingPublish: true,
      });
      if (!result.saved) {
        skipDraftSaveRef.current = false;
        notify(
          "Impossible de garder le brouillon sur cet appareil. Créez votre compte, puis remplissez le formulaire.",
          "error",
        );
        return;
      }
      if (galleryFiles.length) {
        notify(
          "Les photos de la galerie ne sont pas gardées : vous les rajouterez après l'inscription.",
          "info",
        );
      }
      window.location.assign(GUEST_PUBLISH_URL);
      return;
    }

    // Billets payants : l'organisateur choisit d'abord qui paie la commission.
    if (isCreation && paidTickets.length > 0) {
      setAskFeePayer(true);
      return;
    }

    await submitEvent(finalForm);
  };

  const handleFeePayer = (feePaidByBuyer) => {
    setAskFeePayer(false);
    const finalForm = withDefaultEnd({ ...form, feePaidByBuyer });
    setForm(finalForm);
    // En modification, le choix est enregistré avec le reste du formulaire.
    if (isCreation) submitEvent(finalForm);
  };

  const submitEvent = async (finalForm) => {
    // Si l'événement est payant, sauvegarder les données dans localStorage
    if (!finalForm.isFree && eventImage) {
      try {
        const reader = new FileReader();
        const imageBase64 = await new Promise((resolve) => {
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(eventImage);
        });

        const eventData = {
          title: finalForm.title,
          startDate: finalForm.startDate,
          startTime: finalForm.startTime,
          endDate: finalForm.endDate,
          endTime: finalForm.endTime,
          location: finalForm.isOnline ? "" : finalForm.location,
          capacity: effectiveCapacity,
          description: finalForm.description,
          category: finalForm.category,
          paymentPrice: finalForm.paymentPrice,
          photo: imageBase64,
          imageName: eventImage.name,
          imageType: eventImage.type,
        };
        localStorage.setItem("pending_event_data", JSON.stringify(eventData));
      } catch (error) {
        console.error("Erreur sauvegarde localStorage:", error);
      }
    }

    const formData = new FormData();
    formData.append("title", finalForm.title);
    formData.append("category", finalForm.category);
    formData.append("description", finalForm.description);
    formData.append("startDate", finalForm.startDate);
    formData.append("startTime", finalForm.startTime);
    formData.append("endDate", finalForm.endDate);
    formData.append("endTime", finalForm.endTime);
    formData.append("location", finalForm.isOnline ? "" : finalForm.location);
    formData.append("isOnline", finalForm.isOnline);
    if (finalForm.isOnline) {
      formData.append("onlineUrl", finalForm.onlineUrl.trim());
    }
    formData.append("capacity", effectiveCapacity);
    formData.append("isFree", finalForm.isFree);
    formData.append(
      "feePaidByBuyer",
      String(!finalForm.isFree && finalForm.feePaidByBuyer),
    );
    if (!finalForm.isFree) {
      if (activeCustomTypes) {
        const sanitizedTypes = ticketTypes.map((t) => ({
          name: String(t.name || "").trim(),
          description: String(t.description || "").trim(),
          price: Math.round(Number(t.price) || 0),
          quantity: parseInt(t.quantity, 10) || 1,
          maxPerOrder: parseInt(t.maxPerOrder, 10) || 5,
        }));
        const minPrice = Math.min(...sanitizedTypes.map((t) => t.price));
        formData.append("paymentPrice", String(minPrice));
        formData.append("ticketTypes", JSON.stringify(sanitizedTypes));
      } else {
        formData.append("paymentPrice", finalForm.paymentPrice);
      }
    }
    formData.append("nominative", finalForm.nominative);
    formData.append("practicalInfo", finalForm.practicalInfo.trim());
    formData.append("refundPolicy", finalForm.refundPolicy.trim());
    formData.append("program", JSON.stringify(cleanedProgram));
    if (id) {
      formData.append("existingGallery", JSON.stringify(existingGallery));
    }
    if (event?.id) formData.append("id", event.id);
    if (eventImage) formData.append("photo", eventImage);
    for (const item of galleryFiles) {
      if (item?.file) formData.append("gallery", item.file);
    }

    mutation.mutate(formData);
  };

  // Billets payants et prix de l'organisateur, pour choisir qui paie la
  // commission.
  const paidTickets = (
    isFreeEntry
      ? []
      : activeCustomTypes
        ? ticketTypes.map(({ name, price }) => ({ name, price }))
        : [{ name: "Entrée", price: form.paymentPrice }]
  ).filter(({ price }) => Number(price) > 0);

  const capacityNumber = Number(effectiveCapacity) || 0;
  const categoryLabel = CATEGORY_LABELS[form.category] || "";
  const validCustomPrices = ticketTypes
    .filter((t) => String(t.price).trim() !== "")
    .map((t) => Number(t.price))
    .filter((p) => Number.isFinite(p) && p >= 0);
  const priceLabel =
    ticketSalesBlocked || form.isFree
      ? "Gratuit"
      : activeCustomTypes && validCustomPrices.length > 0
        ? ticketTypes.length > 1
          ? `Dès ${Math.min(...validCustomPrices).toLocaleString("fr-FR")} F`
          : `${Math.min(...validCustomPrices).toLocaleString("fr-FR")} F`
        : "À définir";
  const allGalleryPreviews = [
    ...existingGallery,
    ...galleryFiles.map((item) => item.previewUrl),
  ];
  const previewDate = form.startDate
    ? new Date(`${form.startDate}T00:00`).toLocaleDateString("fr-FR", {
        weekday: "short",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";
  const detailsCount = [
    form.nominative,
    form.practicalInfo.trim(),
    form.refundPolicy.trim(),
  ].filter(Boolean).length;
  const backToForm = () => {
    setReviewing(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const displayDate = (value) => {
    if (!value) return "";
    const date = new Date(`${formatDate(value)}T00:00`);
    return Number.isNaN(date.getTime())
      ? ""
      : date.toLocaleDateString("fr-FR", {
          weekday: "short",
          day: "numeric",
          month: "long",
          year: "numeric",
        });
  };
  const submitLabel = pending
    ? "Enregistrement…"
    : id
      ? "Enregistrer"
      : guest
        ? "Publier"
        : "Publier";

  return (
    <div className={style.page}>
      {/* ---- En-tête sombre ---- */}
      <header className={style.hero}>
        <div className={style.heroTop}>
          <button
            type="button"
            className={style.backButton}
            onClick={() => router.back()}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Retour
          </button>
          <span className={style.heroChip}>
            {id ? "Modification" : "Nouvel événement"}
          </span>
        </div>

        <p className={style.heroKicker}>
          {guest ? "Sans compte" : "Espace organisateur"}
        </p>
        <h1 className={style.heroTitle}>
          {id ? "Modifier" : "Créer"}{" "}
          <span className={style.heroOutline}>
            {id ? "l'événement" : "un événement"}
          </span>
        </h1>
        <p className={style.heroSubtitle}>
          {guest
            ? "L'essentiel tient sur un écran. Votre brouillon reste sur cet appareil : le compte n'est demandé qu'au moment de publier."
            : "L'essentiel tient sur un écran. Le reste est facultatif et se complète quand vous voulez."}
        </p>
      </header>

      <div className={`${style.layout} ${reviewing ? style.layoutFull : ""}`}>
        {/* ---- Formulaire ---- */}
        <div className={style.formColumn}>
          <form className={style.form} onSubmit={handleSubmit} noValidate>
            <div className={style.stepHead}>
              <h2 className={style.stepTitle}>
                {reviewing ? "Récapitulatif" : "Votre événement"}
              </h2>
              <p className={style.stepText}>
                {reviewing
                  ? "Relisez avant de publier. Un détail à corriger ? Revenez au formulaire, rien n'est perdu."
                  : guest
                    ? "Aucun compte ni e-mail demandé pour remplir ce formulaire."
                    : "Les champs ci-dessous suffisent pour publier."}
              </p>
            </div>

            {!reviewing && useDraft && (guest || draftRestored) && (
              <div className={style.draftBar} role="status">
                <span>
                  {guest
                    ? "Brouillon enregistré sur cet appareil au fil de la saisie."
                    : "Votre brouillon a été repris. Vérifiez-le, puis publiez."}
                </span>
                {draftRestored && (
                  <button
                    type="button"
                    className={style.draftDiscard}
                    onClick={discardDraft}
                  >
                    Effacer le brouillon
                  </button>
                )}
              </div>
            )}

            {/* Champs gardés montés pendant le récapitulatif (lieu Google). */}
            <div
              className={`${style.formCards} ${reviewing ? style.isHidden : ""}`}
            >
              <section className={style.formCard}>
                <h3 className={style.formCardTitle}>
                  <span>1</span> L&apos;essentiel
                </h3>
                <Input
                  label="Titre de l'événement"
                  type="text"
                  name="title"
                  placeholder="Ex : Soirée Jazz & Soul de Cotonou"
                  required
                  maxLength={100}
                  value={form.title}
                  handleChange={handleInputChange}
                />

                <div>
                  <label htmlFor="description" className={style.fieldLabel}>
                    Description
                  </label>
                  <textarea
                    id="description"
                    name="description"
                    className={style.descriptionInput}
                    placeholder="Une ou deux phrases suffisent : artistes, ambiance, ce qu'il faut savoir avant de venir."
                    value={form.description}
                    onChange={handleInputChange}
                    maxLength={10000}
                    rows="4"
                  />
                </div>

                <div>
                  <span className={style.fieldLabel}>Affiche</span>
                  <label
                    htmlFor="imageInput"
                    className={`${style.uploadZone} ${eventImage ? style.uploadZoneFilled : ""}`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const file = e.dataTransfer.files[0];
                      if (file) handleEventImagePick(file);
                    }}
                  >
                    {eventImage ? (
                      <div className={style.uploadFile}>
                        {imagePreviewUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={imagePreviewUrl}
                            alt="Aperçu de l'image choisie"
                            className={style.uploadThumb}
                          />
                        )}
                        <div className={style.uploadInfo}>
                          <p className={style.fileName}>{eventImage.name}</p>
                          <p className={style.fileSize}>
                            {(eventImage.size / 1024).toFixed(0)} Ko
                          </p>
                          <button
                            type="button"
                            className={style.changeBtn}
                            onClick={(e) => {
                              // Évite le double déclenchement du label.
                              e.preventDefault();
                              document.getElementById("imageInput").click();
                            }}
                          >
                            Changer l&apos;image
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className={style.uploadPrompt}>
                        <span className={style.uploadIcon} aria-hidden="true">
                          <ImageUp size={26} />
                        </span>
                        <p className={style.uploadText}>
                          Glissez votre affiche ici ou touchez pour choisir
                        </p>
                        <p className={style.uploadSubtext}>
                          Format portrait ou carré conseillé, en JPG, PNG ou
                          WebP (5 Mo au plus).
                        </p>
                        <p className={style.uploadSubtext}>
                          Sans affiche, un visuel par défaut est utilisé.
                        </p>
                      </div>
                    )}
                    <input
                      id="imageInput"
                      type="file"
                      className={style.hiddenInput}
                      accept={POSTER_ACCEPT}
                      onChange={(e) => handleEventImagePick(e.target.files[0])}
                    />
                  </label>
                </div>

                <div>
                  <label htmlFor="category" className={style.fieldLabel}>
                    Catégorie
                  </label>
                  <select
                    id="category"
                    name="category"
                    className={style.selectInput}
                    value={form.category}
                    onChange={handleInputChange}
                    required
                  >
                    <option value="">Choisir</option>
                    {EVENT_CATEGORIES.map((category) => (
                      <option key={category.value} value={category.value}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                </div>
              </section>

              <section className={style.formCard}>
                <h3 className={style.formCardTitle}>
                  <span>2</span> Date et lieu
                </h3>
                <div className={style.pair}>
                  <Input
                    label="Date de début"
                    type="date"
                    name="startDate"
                    required
                    value={form.startDate}
                    handleChange={handleInputChange}
                  />
                  <Input
                    label="Heure de début"
                    type="time"
                    name="startTime"
                    required
                    value={form.startTime ? formatTime(form.startTime) : ""}
                    handleChange={handleInputChange}
                  />
                </div>

                {endVisible ? (
                  <div>
                    <div className={style.pair}>
                      <Input
                        label="Date de fin"
                        type="date"
                        name="endDate"
                        value={form.endDate}
                        handleChange={handleInputChange}
                      />
                      <Input
                        label="Heure de fin"
                        type="time"
                        name="endTime"
                        value={form.endTime ? formatTime(form.endTime) : ""}
                        handleChange={handleInputChange}
                      />
                    </div>
                    <p className={style.fieldHint}>
                      Laissez vide : l&apos;événement finit{" "}
                      {DEFAULT_DURATION_HOURS} h après le début.{" "}
                      <button
                        type="button"
                        className={style.textBtn}
                        onClick={clearEnd}
                      >
                        Retirer la fin
                      </button>
                    </p>
                  </div>
                ) : (
                  <div>
                    <button
                      type="button"
                      className={style.addInlineBtn}
                      onClick={() => setShowEnd(true)}
                    >
                      <Plus size={15} aria-hidden="true" />
                      Ajouter une date ou une heure de fin
                    </button>
                    <p className={style.fieldHint}>
                      Sinon, l&apos;événement finit {DEFAULT_DURATION_HOURS} h
                      après le début.
                    </p>
                  </div>
                )}

                <label className={style.inlineCheck}>
                  <input
                    type="checkbox"
                    name="isOnline"
                    checked={form.isOnline}
                    onChange={handleInputChange}
                  />
                  <Globe size={15} aria-hidden="true" />
                  Événement en ligne (visio ou diffusion)
                </label>

                {form.isOnline ? (
                  <div>
                    <Input
                      label="Lien de l'événement"
                      type="url"
                      name="onlineUrl"
                      placeholder="https://meet.google.com/abc-defg-hij"
                      required
                      value={form.onlineUrl}
                      handleChange={handleInputChange}
                    />
                    <p className={style.fieldHint}>
                      Visible uniquement par les participants inscrits.
                    </p>
                  </div>
                ) : (
                  <div>
                    <div className="pac_card" id="pac_card">
                      <Input
                        label="Lieu"
                        type="text"
                        name="location"
                        placeholder="Salle, quartier, ville"
                        id="pac_input"
                        required
                        value={form.location}
                        handleChange={handleInputChange}
                      />
                    </div>
                    <div id="maps" className="maps"></div>
                    <div id="infowindow-content" className={style.mapInfo}>
                      <span id="place-name" className="title"></span>
                      <br />
                      <span id="place-address"></span>
                    </div>
                  </div>
                )}
              </section>

              <section className={style.formCard}>
                <h3 className={style.formCardTitle}>
                  <span>3</span> {id ? "Places" : "Billetterie et places"}
                </h3>
                {!id && (
                  <div>
                    <div
                      className={style.segmented}
                      role="radiogroup"
                      aria-label="Type d'entrée"
                      aria-describedby={
                        ticketSalesBlocked ? "ticket-sales-blocked" : undefined
                      }
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={isFreeEntry}
                        className={
                          isFreeEntry ? style.segmentActive : undefined
                        }
                        onClick={() => setTicketMode(true)}
                      >
                        Gratuit
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={!isFreeEntry}
                        className={
                          !isFreeEntry ? style.segmentActive : undefined
                        }
                        onClick={() => setTicketMode(false)}
                        disabled={ticketSalesBlocked}
                      >
                        Payant
                      </button>
                    </div>
                    <p className={style.fieldHint}>
                      {isFreeEntry
                        ? "Entrée gratuite, billet QR offert."
                        : `Billets payants via Mobile Money${cardPayments ? " ou carte" : ""}.`}
                    </p>
                  </div>
                )}

                {!id && ticketSalesBlocked && (
                  <div
                    id="ticket-sales-blocked"
                    className={style.salesCountryWarning}
                    role="note"
                  >
                    <TriangleAlert aria-hidden="true" />
                    <p>
                      La vente de billets n&apos;est disponible que pour les
                      organisateurs basés au Bénin. Vous pouvez créer un
                      événement gratuit.
                    </p>
                  </div>
                )}

                {activeCustomTypes ? (
                  <div>
                    <div className={style.ticketTypesCompact}>
                      <div className={style.ticketHeadRow} aria-hidden="true">
                        <span>Billet</span>
                        <span>Prix (F)</span>
                        <span>Places</span>
                        <span />
                      </div>

                      <div className={style.ticketRowsList}>
                        {ticketTypes.map((t, index) => (
                          <div key={index} className={style.ticketInlineRow}>
                            <input
                              type="text"
                              className={style.ticketInlineInput}
                              placeholder="Standard, VIP…"
                              aria-label="Nom du billet"
                              value={t.name}
                              maxLength={60}
                              onChange={(e) =>
                                updateTicketType(index, "name", e.target.value)
                              }
                            />
                            <input
                              type="number"
                              min="0"
                              step="100"
                              inputMode="numeric"
                              className={style.ticketInlineInput}
                              placeholder="2000"
                              aria-label="Prix en F CFA"
                              value={t.price}
                              onChange={(e) =>
                                updateTicketType(index, "price", e.target.value)
                              }
                            />
                            <input
                              type="number"
                              min="1"
                              step="1"
                              inputMode="numeric"
                              className={style.ticketInlineInput}
                              placeholder="100"
                              aria-label="Nombre de places"
                              value={t.quantity}
                              onChange={(e) =>
                                updateTicketType(
                                  index,
                                  "quantity",
                                  e.target.value,
                                )
                              }
                            />
                            <button
                              type="button"
                              className={style.ticketTrashBtn}
                              title="Retirer ce billet"
                              aria-label="Retirer ce billet"
                              disabled={ticketTypes.length <= 1}
                              onClick={() => removeTicketTypeRow(index)}
                            >
                              <Trash2 size={16} aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>

                      {ticketTypes.length < 10 && (
                        <button
                          type="button"
                          className={style.addInlineBtn}
                          onClick={addTicketTypeRow}
                        >
                          <Plus size={15} aria-hidden="true" />
                          {ticketTypes.length === 1
                            ? "Ajouter un billet VIP"
                            : "Ajouter un billet"}
                        </button>
                      )}
                    </div>
                    <p className={style.capacityTotal}>
                      Total :{" "}
                      <strong>
                        {customTypesTotalQty > 0
                          ? `${customTypesTotalQty.toLocaleString("fr-FR")} places`
                          : "-"}
                      </strong>{" "}
                      (somme des billets)
                    </p>
                  </div>
                ) : (
                  <Input
                    label="Places"
                    type="number"
                    name="capacity"
                    min="1"
                    inputMode="numeric"
                    placeholder="Ex : 300"
                    required
                    value={form.capacity || ""}
                    handleChange={handleInputChange}
                  />
                )}
              </section>

              <section className={style.formCard}>
                <h3 className={style.formCardTitle}>
                  <span>4</span> Pour aller plus loin
                </h3>
                {/* Galerie photos supplémentaires (jusqu'à 4) */}
                <div className={style.gallerySection}>
                  <div className={style.labelRow}>
                    <span className={style.fieldLabel}>
                      <Images size={14} aria-hidden="true" /> Galerie photos (
                      {allGalleryPreviews.length}/{MAX_GALLERY_PHOTOS})
                    </span>
                  </div>

                  <div className={style.galleryGrid}>
                    {existingGallery.map((url) => (
                      <div key={url} className={style.galleryItem}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt="Photo de galerie"
                          className={style.galleryThumb}
                        />
                        <button
                          type="button"
                          className={style.galleryRemoveBtn}
                          onClick={() => handleRemoveExistingGallery(url)}
                          aria-label="Retirer cette photo de la galerie"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}

                    {galleryFiles.map((item, idx) => (
                      <div key={item.previewUrl} className={style.galleryItem}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.previewUrl}
                          alt={`Photo ajoutée ${idx + 1}`}
                          className={style.galleryThumb}
                        />
                        <button
                          type="button"
                          className={style.galleryRemoveBtn}
                          onClick={() => handleRemoveNewGallery(idx)}
                          aria-label="Retirer cette photo"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}

                    {allGalleryPreviews.length < MAX_GALLERY_PHOTOS && (
                      <label className={style.galleryAddTile}>
                        <Plus size={20} aria-hidden="true" />
                        <span>Ajouter</span>
                        <input
                          type="file"
                          className={style.hiddenInput}
                          accept="image/*"
                          multiple
                          onChange={(e) => {
                            handleGalleryAdd(e.target.files);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>

                <div>
                  <span className={style.fieldLabel}>
                    <ListOrdered size={14} aria-hidden="true" /> Programme
                  </span>
                  <div className={style.programEditor}>
                    {program.length === 0 ? (
                      <p className={style.programEmpty}>
                        Les moments clés (ouverture des portes, artistes,
                        conférences…) s&apos;affichent dans un onglet Programme
                        sur la fiche.
                      </p>
                    ) : (
                      <div className={style.programList}>
                        {program.map((step, index) => (
                          <div key={index} className={style.programRow}>
                            <div className={style.programRowGrid}>
                              <label className={style.miniField}>
                                <span>
                                  <Clock size={12} aria-hidden="true" /> Heure
                                </span>
                                <input
                                  type="time"
                                  value={step.time}
                                  onChange={(e) =>
                                    updateProgramRow(
                                      index,
                                      "time",
                                      e.target.value,
                                    )
                                  }
                                />
                              </label>
                              <label className={style.miniField}>
                                <span>Titre de l&apos;étape</span>
                                <input
                                  type="text"
                                  value={step.title}
                                  onChange={(e) =>
                                    updateProgramRow(
                                      index,
                                      "title",
                                      e.target.value,
                                    )
                                  }
                                  placeholder="Ex. Ouverture des portes"
                                  maxLength={120}
                                />
                              </label>
                              <label
                                className={`${style.miniField} ${style.miniFieldFull}`}
                              >
                                <span>Détail (facultatif)</span>
                                <input
                                  type="text"
                                  value={step.description}
                                  onChange={(e) =>
                                    updateProgramRow(
                                      index,
                                      "description",
                                      e.target.value,
                                    )
                                  }
                                  placeholder="Accueil, contrôle QR code et installation"
                                  maxLength={300}
                                />
                              </label>
                            </div>
                            <button
                              type="button"
                              className={style.removeIconBtn}
                              onClick={() => removeProgramRow(index)}
                              aria-label={`Supprimer l'étape ${index + 1}`}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {program.length < 20 && (
                      <button
                        type="button"
                        className={style.addRowBtn}
                        onClick={addProgramRow}
                      >
                        <Plus size={15} aria-hidden="true" />
                        Ajouter une étape au programme
                      </button>
                    )}
                  </div>
                </div>

                {/* ---- Détails facultatifs, repliés ---- */}
                <div className={style.more}>
                  <button
                    type="button"
                    className={style.moreToggle}
                    aria-expanded={showDetails}
                    aria-controls="event-details"
                    onClick={() => setShowDetails((open) => !open)}
                  >
                    <span>
                      <strong>Ajouter des détails</strong>
                      <small>
                        Facultatif : billets nominatifs, infos pratiques,
                        remboursement
                        {detailsCount > 0 &&
                          ` (${detailsCount} renseigné${detailsCount > 1 ? "s" : ""})`}
                      </small>
                    </span>
                    <ChevronDown
                      size={18}
                      aria-hidden="true"
                      className={showDetails ? style.moreIconOpen : undefined}
                    />
                  </button>

                  {showDetails && (
                    <div id="event-details" className={style.moreBody}>
                      <div className={style.optionRow}>
                        <div className={style.optionText}>
                          <h3 className={style.optionTitle}>
                            <UserCheck size={16} aria-hidden="true" />
                            Billets nominatifs
                          </h3>
                          <p className={style.optionHint}>
                            {form.nominative
                              ? "Le nom de chaque participant est demandé à l'achat."
                              : "Les billets ne portent pas de nom."}
                          </p>
                        </div>
                        <div className={style.switch}>
                          <input
                            type="checkbox"
                            id="nominative"
                            name="nominative"
                            checked={form.nominative}
                            onChange={handleInputChange}
                            className={style.switchInput}
                          />
                          <label
                            htmlFor="nominative"
                            className={style.switchLabel}
                          >
                            <span className={style.switchText}>
                              {form.nominative ? "Oui" : "Non"}
                            </span>
                            <span
                              className={style.switchTrack}
                              aria-hidden="true"
                            />
                          </label>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="practicalInfo"
                          className={style.fieldLabel}
                        >
                          Infos pratiques
                        </label>
                        <textarea
                          id="practicalInfo"
                          name="practicalInfo"
                          className={style.descriptionInput}
                          placeholder="Ouverture des portes, accès, parking, restauration, pièce d'identité…"
                          value={form.practicalInfo}
                          onChange={handleInputChange}
                          maxLength={4000}
                          rows="3"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="refundPolicy"
                          className={style.fieldLabel}
                        >
                          Conditions et remboursement
                        </label>
                        <textarea
                          id="refundPolicy"
                          name="refundPolicy"
                          className={style.descriptionInput}
                          placeholder="Ex. : passé le délai légal de 15 jours ouvrables, billets non remboursables."
                          value={form.refundPolicy}
                          onChange={handleInputChange}
                          maxLength={2000}
                          rows="3"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>

            {reviewing && (
              <div className={`${style.stepBody} ${style.formCard}`}>
                <div className={style.recapGrid}>
                  <section className={style.recapPanel}>
                    <h3 className={style.recapPanelTitle}>L&apos;événement</h3>
                    {imagePreviewUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imagePreviewUrl}
                        alt="Affiche de l'événement"
                        className={style.recapImage}
                      />
                    )}
                    {allGalleryPreviews.length > 0 && (
                      <div className={style.recapGalleryRow}>
                        {allGalleryPreviews.map((url, idx) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={url}
                            src={url}
                            alt={`Galerie ${idx + 1}`}
                            className={style.recapGalleryThumb}
                          />
                        ))}
                      </div>
                    )}
                    <dl className={style.recapList}>
                      <div className={style.recapListFull}>
                        <dt>Titre</dt>
                        <dd>{form.title}</dd>
                      </div>
                      <div>
                        <dt>Catégorie</dt>
                        <dd>{categoryLabel || "Non choisie"}</dd>
                      </div>
                      <div>
                        <dt>Places</dt>
                        <dd>
                          {capacityNumber > 0
                            ? `${capacityNumber.toLocaleString("fr-FR")} places`
                            : "Non renseigné"}
                        </dd>
                      </div>
                      <div className={style.recapListFull}>
                        <dt>Description</dt>
                        <dd className={style.recapDescription}>
                          {form.description.trim() || "Aucune description"}
                        </dd>
                      </div>
                      {!imagePreviewUrl && (
                        <div className={style.recapListFull}>
                          <dt>Affiche</dt>
                          <dd>Visuel par défaut</dd>
                        </div>
                      )}
                    </dl>
                  </section>

                  <section className={style.recapPanel}>
                    <h3 className={style.recapPanelTitle}>Date et lieu</h3>
                    <dl className={style.recapList}>
                      <div>
                        <dt>Début</dt>
                        <dd>
                          {displayDate(form.startDate)}
                          {form.startTime
                            ? ` à ${formatTime(form.startTime)}`
                            : ""}
                        </dd>
                      </div>
                      <div>
                        <dt>Fin</dt>
                        <dd>
                          {displayDate(form.endDate)}
                          {form.endTime ? ` à ${formatTime(form.endTime)}` : ""}
                        </dd>
                      </div>
                      {form.isOnline ? (
                        <div className={style.recapListFull}>
                          <dt>
                            <Globe size={13} aria-hidden="true" /> En ligne
                          </dt>
                          <dd className={style.recapLink}>{form.onlineUrl}</dd>
                        </div>
                      ) : (
                        <div className={style.recapListFull}>
                          <dt>
                            <MapPin size={13} aria-hidden="true" /> Lieu
                          </dt>
                          <dd>{form.location}</dd>
                        </div>
                      )}
                    </dl>
                  </section>

                  <section className={style.recapPanel}>
                    <h3 className={style.recapPanelTitle}>Billetterie</h3>
                    <dl className={style.recapList}>
                      <div className={style.recapListFull}>
                        <dt>Billets</dt>
                        {activeCustomTypes ? (
                          <dd className={style.recapTypesWrap}>
                            <ul className={style.recapTypesList}>
                              {ticketTypes.map((type, index) => {
                                const price = Number(type.price) || 0;
                                return (
                                  <li key={index}>
                                    <strong>{type.name}</strong>
                                    <span>
                                      {price > 0
                                        ? `${price.toLocaleString("fr-FR")} F`
                                        : "Gratuit"}{" "}
                                      · {type.quantity} places
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          </dd>
                        ) : (
                          <dd className={style.recapPrice}>{priceLabel}</dd>
                        )}
                      </div>
                      {paidTickets.length > 0 && (
                        <div className={style.recapListFull}>
                          <dt>Commission</dt>
                          <dd>
                            {PLATFORM_FEE_PERCENT} % par billet vendu
                            {isCreation
                              ? ". Vous choisirez en publiant qui la paie : vous ou les participants."
                              : form.feePaidByBuyer
                                ? `, payée par les participants. Prix affiché : ${ticketPrice(form.paymentPrice, true).shown.toLocaleString("fr-FR")} F.`
                                : ", à votre charge."}
                            {!isCreation && (
                              <>
                                {" "}
                                <button
                                  type="button"
                                  className={style.recapChange}
                                  onClick={() => setAskFeePayer(true)}
                                >
                                  Changer
                                </button>
                              </>
                            )}{" "}
                            Vos ventes sont retirables en Mobile Money{" "}
                            {payoutTiming} de l&apos;événement.
                          </dd>
                        </div>
                      )}
                      <div className={style.recapListFull}>
                        <dt>Billets nominatifs</dt>
                        <dd>
                          {form.nominative
                            ? "Oui, nom demandé pour chaque participant"
                            : "Non"}
                        </dd>
                      </div>
                    </dl>
                  </section>

                  {(cleanedProgram.length > 0 ||
                    form.practicalInfo.trim() ||
                    form.refundPolicy.trim()) && (
                    <section
                      className={`${style.recapPanel} ${style.recapPanelWide}`}
                    >
                      <h3 className={style.recapPanelTitle}>
                        Programme et informations
                      </h3>
                      <dl className={style.recapList}>
                        {cleanedProgram.length > 0 && (
                          <div className={style.recapListFull}>
                            <dt>
                              Programme ({cleanedProgram.length} étape
                              {cleanedProgram.length > 1 ? "s" : ""})
                            </dt>
                            <dd className={style.recapTypesWrap}>
                              <ol className={style.recapProgramList}>
                                {cleanedProgram.map((step, index) => (
                                  <li key={index}>
                                    {step.time && (
                                      <span className={style.recapProgramTime}>
                                        {step.time}
                                      </span>
                                    )}
                                    <div>
                                      <strong>{step.title}</strong>
                                      {step.description && (
                                        <p>{step.description}</p>
                                      )}
                                    </div>
                                  </li>
                                ))}
                              </ol>
                            </dd>
                          </div>
                        )}
                        {form.practicalInfo.trim() && (
                          <div className={style.recapListFull}>
                            <dt>Infos pratiques</dt>
                            <dd className={style.recapDescription}>
                              {form.practicalInfo.trim()}
                            </dd>
                          </div>
                        )}
                        {form.refundPolicy.trim() && (
                          <div className={style.recapListFull}>
                            <dt>Conditions et remboursement</dt>
                            <dd className={style.recapDescription}>
                              {form.refundPolicy.trim()}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </section>
                  )}
                </div>
              </div>
            )}

            <input type="hidden" name="id" value={event?.id ?? ""} />

            <div className={style.submitBar}>
              {reviewing ? (
                <div className={style.submitActions}>
                  <Button
                    type="button"
                    variant="outline-dark"
                    onClick={backToForm}
                    disabled={pending}
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                    Modifier
                  </Button>
                  <Button
                    type="submit"
                    variant="accent"
                    className={style.ctaButton}
                    disabled={pending}
                  >
                    <Check size={18} aria-hidden="true" />
                    {submitLabel}
                  </Button>
                </div>
              ) : (
                <Button
                  type="submit"
                  variant="accent"
                  className={style.ctaButton}
                >
                  <Eye size={18} aria-hidden="true" />
                  Voir le récapitulatif
                </Button>
              )}
              <p className={style.submitHint}>
                {!reviewing
                  ? "Vous relirez tout avant de publier."
                  : id
                    ? "Les participants voient les changements tout de suite."
                    : "Vous pourrez modifier l'événement après sa publication."}
              </p>
            </div>
          </form>
        </div>

        {/* ---- Aperçu en direct (masqué pendant le récapitulatif) ---- */}
        <aside
          className={`${style.previewColumn} ${reviewing ? style.isHidden : ""}`}
          aria-label="Aperçu en direct"
        >
          <div className={style.preview}>
            <div className={style.previewVisual}>
              {imagePreviewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imagePreviewUrl}
                  alt=""
                  className={style.previewImage}
                />
              ) : (
                <div className={style.previewPlaceholder}>
                  <ImageUp size={30} aria-hidden="true" />
                  <span>Affiche facultative</span>
                </div>
              )}
              <span className={style.previewBadge}>
                <Eye size={13} aria-hidden="true" />
                Aperçu en direct
              </span>
              {categoryLabel && (
                <span className={style.previewCategory}>{categoryLabel}</span>
              )}
            </div>

            <div className={style.previewBody}>
              <h2 className={style.previewTitle}>
                {form.title || "Titre de l'événement"}
              </h2>

              <ul className={style.previewMeta}>
                <li>
                  <CalendarDays size={15} aria-hidden="true" />
                  <span>
                    {previewDate ? (
                      <>
                        {previewDate}
                        {form.startTime && (
                          <small>
                            {formatTime(form.startTime)}
                            {/* Fin affichée seulement si saisie : la fin par
                                défaut (+3 h) n'est qu'un repli à l'envoi. */}
                            {form.endTime && ` - ${formatTime(form.endTime)}`}
                          </small>
                        )}
                      </>
                    ) : (
                      "Date à définir"
                    )}
                  </span>
                </li>
                <li>
                  {form.isOnline ? (
                    <Globe size={15} aria-hidden="true" />
                  ) : (
                    <MapPin size={15} aria-hidden="true" />
                  )}
                  <span>
                    {form.isOnline
                      ? "En ligne"
                      : form.location || "Lieu à définir"}
                  </span>
                </li>
              </ul>

              {form.description && (
                <p className={style.previewDescription}>{form.description}</p>
              )}
            </div>

            {/* Talon du billet */}
            <div className={style.previewStub}>
              <div>
                <span className={style.stubLabel}>Accès</span>
                <span className={style.stubValue}>
                  <Globe size={13} aria-hidden="true" /> Public
                </span>
              </div>
              <div>
                <span className={style.stubLabel}>Places</span>
                <span className={style.stubValue}>
                  {capacityNumber > 0 ? capacityNumber : "-"}
                </span>
              </div>
              {!id && (
                <div>
                  <span className={style.stubLabel}>Prix</span>
                  <span className={style.stubPrice}>{priceLabel}</span>
                </div>
              )}
            </div>
          </div>
          <p className={style.previewNote}>
            Ce que verront vos participants. Chaque place reçoit un QR code
            unique, scanné à l&apos;entrée depuis votre téléphone.
          </p>
        </aside>
      </div>

      {askFeePayer && (
        <FeePayerModal
          tickets={paidTickets}
          initialValue={form.feePaidByBuyer}
          confirmLabel={isCreation ? "Publier" : "Valider"}
          onConfirm={handleFeePayer}
          onClose={() => setAskFeePayer(false)}
        />
      )}
    </div>
  );
};

export default CreateEvent;
