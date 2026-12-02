"use client";

import style from "./style.module.scss";
import Button from "@/components/ui/button";
import Input from "@/components/ui/Input/input";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Globe,
  Images,
  ImageUp,
  ListOrdered,
  LockOpen,
  MapPin,
  Plus,
  Sparkles,
  Ticket,
  Trash2,
  TriangleAlert,
  Users,
  Info,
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
import {
  findInvalidEventStep,
  validateEventStep,
} from "@/lib/event-form-validation";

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

// Les trois étapes du formulaire (suivi dans l'en-tête + titre de l'étape).
const STEPS = [
  {
    title: "Général",
    hint: "Titre, description, affiche",
    heading: "Les informations",
    text: "Ce que les participants verront en premier sur la fiche.",
  },
  {
    title: "Logistique",
    hint: "Dates, lieu, jauge",
    heading: "Quand et où",
    text: "Définissez les horaires, le lieu et le nombre de places.",
  },
  {
    title: "Confirmation",
    hint: "Vérification finale",
    heading: "Tout est bon ?",
    text: "Vérifiez les informations avant de publier.",
  },
];

// Formulaire de création / modification d'événement en 3 étapes, avec un
// aperçu en direct façon billet.
const CreateEvent = ({ id }) => {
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

  const [currentStep, setCurrentStep] = useState(1);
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
    setTicketTypes((prev) => [
      ...prev,
      { name: "", description: "", price: "", quantity: "", maxPerOrder: 10 },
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

  useEffect(() => {
    if (currentStep === 2 && googleMapsReady) return initMapAuto(setForm);
  }, [currentStep, googleMapsReady]);

  // Charger l'événement uniquement au montage du composant
  useEffect(() => {
    if (state?.message) {
      notify(state.message, state?.error ? "error" : "success");

      if (!state?.error && state.redirect) {
        window.location.href = state.redirect;
      }
    }
  }, [notify, state?.error, state?.message, state?.redirect]);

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
        paymentPrice: eventData.paymentPrice ?? "",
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

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prevForm) => ({
      ...prevForm,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  // Validation à chaque étape : l'organisateur ne passe à la suivante que si
  // l'étape en cours est complète (mêmes règles que l'action serveur).
  const isCreation = !id;
  const activeCustomTypes = isCreation && !ticketSalesBlocked && !form.isFree;
  const customTypesTotalQty = ticketTypes.reduce(
    (sum, t) => sum + (parseInt(t.quantity, 10) || 0),
    0,
  );
  const cleanedProgram = program
    .map((p) => ({
      time: String(p.time || "").trim(),
      title: String(p.title || "").trim(),
      description: String(p.description || "").trim(),
    }))
    .filter((p) => p.title.length > 0);

  const getFormValues = () => ({
    ...form,
    hasImage: Boolean(eventImage || form.image || imagePreviewUrl),
    hasCustomTicketTypes: activeCustomTypes,
    ticketTypes: activeCustomTypes ? ticketTypes : undefined,
  });

  const handleNextStep = () => {
    if (currentStep < 3) {
      const error = validateEventStep(currentStep, getFormValues(), {
        isCreation,
      });
      if (error) {
        notify(error, "error");
        return;
      }
    }
    if (currentStep < 3) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Revérifie tout avant de publier et ramène à l'étape à compléter.
    const invalid = findInvalidEventStep(getFormValues(), { isCreation });
    if (invalid) {
      notify(invalid.message, "error");
      setCurrentStep(invalid.step);
      return;
    }

    // Si l'événement est payant, sauvegarder les données dans localStorage
    if (!form.isFree && eventImage) {
      try {
        // Convertir l'image en base64
        const reader = new FileReader();
        const imageBase64 = await new Promise((resolve) => {
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(eventImage);
        });

        const eventData = {
          title: form.title,
          startDate: form.startDate,
          startTime: form.startTime,
          endDate: form.endDate,
          endTime: form.endTime,
          location: form.isOnline ? "" : form.location,
          capacity: form.capacity,
          description: form.description,
          category: form.category,
          paymentPrice: form.paymentPrice,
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
    formData.append("title", form.title);
    formData.append("category", form.category);
    formData.append("description", form.description);
    formData.append("startDate", form.startDate);
    formData.append("startTime", form.startTime);
    formData.append("endDate", form.endDate);
    formData.append("endTime", form.endTime);
    formData.append("location", form.isOnline ? "" : form.location);
    formData.append("isOnline", form.isOnline);
    if (form.isOnline) formData.append("onlineUrl", form.onlineUrl.trim());
    formData.append("capacity", form.capacity);
    formData.append("isFree", form.isFree);
    if (!form.isFree) {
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
        formData.append("paymentPrice", form.paymentPrice);
      }
    }
    formData.append("nominative", form.nominative);
    formData.append("practicalInfo", form.practicalInfo.trim());
    formData.append("refundPolicy", form.refundPolicy.trim());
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
  const hasCapacity = Number(form.capacity) > 0;
  const categoryLabel = CATEGORY_LABELS[form.category] || "";
  const validCustomPrices = ticketTypes
    .filter((t) => String(t.price).trim() !== "")
    .map((t) => Number(t.price))
    .filter((p) => Number.isFinite(p) && p >= 0);
  const priceLabel = form.isFree
    ? "Gratuit"
    : activeCustomTypes && validCustomPrices.length > 0
      ? ticketTypes.length > 1
        ? `Dès ${Math.min(...validCustomPrices).toLocaleString("fr-FR")} FCFA`
        : `${Math.min(...validCustomPrices).toLocaleString("fr-FR")} FCFA`
      : "À définir";
  const allGalleryPreviews = [
    ...existingGallery,
    ...galleryFiles.map((item) => item.previewUrl),
  ];
  const previewDate = form.startDate
    ? new Date(form.startDate).toLocaleDateString("fr-FR", {
        weekday: "short",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  return (
    <div className={style.page}>
      {/* ---- En-tête sombre + étapes ---- */}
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

        <p className={style.heroKicker}>Espace organisateur</p>
        <h1 className={style.heroTitle}>
          {id ? "Modifier" : "Créer"}{" "}
          <span className={style.heroOutline}>
            {id ? "l'événement" : "un événement"}
          </span>
        </h1>
        <p className={style.heroSubtitle}>
          Trois étapes : les informations, la logistique, puis la vérification
          avant publication.
        </p>

        <ol className={style.stepper}>
          {STEPS.map((step, index) => {
            const number = index + 1;
            const state =
              number === currentStep
                ? style.stepCurrent
                : number < currentStep
                  ? style.stepDone
                  : "";
            return (
              <li
                key={step.title}
                className={`${style.step} ${state}`}
                aria-current={number === currentStep ? "step" : undefined}
              >
                <span className={style.stepNumber}>
                  {number < currentStep ? (
                    <Check size={18} aria-hidden="true" />
                  ) : (
                    String(number).padStart(2, "0")
                  )}
                </span>
                <span className={style.stepName}>{step.title}</span>
                <span className={style.stepHint}>{step.hint}</span>
              </li>
            );
          })}
        </ol>
      </header>

      <div
        className={`${style.layout} ${currentStep === 3 ? style.layoutFull : ""}`}
      >
        {/* ---- Formulaire ---- */}
        <div className={style.formColumn}>
          <form className={style.form} onSubmit={handleSubmit}>
            <div className={style.stepHead}>
              <p className={style.stepKicker}>
                Étape {String(currentStep).padStart(2, "0")} / 03
              </p>
              <h2 className={style.stepTitle}>
                {STEPS[currentStep - 1].heading}
              </h2>
              <p className={style.stepText}>{STEPS[currentStep - 1].text}</p>
            </div>

            {/* ÉTAPE 1 : GÉNÉRAL */}
            {currentStep === 1 && (
              <div className={style.stepBody}>
                <div className={style.formRow}>
                  <Input
                    label="Titre de l'événement"
                    type="text"
                    name="title"
                    placeholder="Ex : Nuit du Cinéma Africain"
                    required
                    value={form.title}
                    handleChange={handleInputChange}
                  />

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
                      <option value="">Sélectionnez une catégorie</option>
                      {EVENT_CATEGORIES.map((category) => (
                        <option key={category.value} value={category.value}>
                          {category.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div className={style.labelRow}>
                    <label htmlFor="description" className={style.fieldLabel}>
                      Description
                    </label>
                    <span className={style.charCount}>
                      {form.description.length} caractères
                    </span>
                  </div>
                  <textarea
                    id="description"
                    name="description"
                    className={style.descriptionInput}
                    placeholder="Programme, artistes, intervenants, ce qu'il faut savoir avant de venir…"
                    required
                    value={form.description}
                    onChange={handleInputChange}
                    rows="6"
                  />
                  <p className={style.fieldHint}>
                    <Sparkles size={14} aria-hidden="true" />
                    Une bonne description aide les participants à se décider.
                  </p>
                </div>

                {!id && (
                  <div className={style.optionRow}>
                    <div className={style.optionText}>
                      <h3 className={style.optionTitle}>
                        <Ticket size={16} aria-hidden="true" />
                        Billetterie
                      </h3>
                      <p className={style.optionHint}>
                        {ticketSalesBlocked || form.isFree
                          ? "Entrée gratuite, billet QR offert."
                          : "Billets payants via Mobile Money ou carte."}
                      </p>
                    </div>
                    <div className={style.switch}>
                      <input
                        type="checkbox"
                        id="isFree"
                        name="isFree"
                        checked={ticketSalesBlocked || form.isFree}
                        onChange={handleInputChange}
                        disabled={ticketSalesBlocked}
                        aria-describedby={
                          ticketSalesBlocked
                            ? "ticket-sales-blocked"
                            : undefined
                        }
                        className={style.switchInput}
                      />
                      <label htmlFor="isFree" className={style.switchLabel}>
                        <span className={style.switchText}>
                          {ticketSalesBlocked || form.isFree
                            ? "Gratuit"
                            : "Payant"}
                        </span>
                        <span
                          className={style.switchTrack}
                          aria-hidden="true"
                        />
                      </label>
                    </div>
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

                {!id && !ticketSalesBlocked && !form.isFree && (
                  <div className={style.ticketTypesCompact}>
                    <div className={style.ticketTypesHeader}>
                      <span className={style.fieldLabel}>
                        Types de billets *
                      </span>
                      {ticketTypes.length < 10 && (
                        <button
                          type="button"
                          className={style.addInlineBtn}
                          onClick={addTicketTypeRow}
                        >
                          <Plus size={15} aria-hidden="true" />
                          Ajouter un type
                        </button>
                      )}
                    </div>

                    <div className={style.ticketRowsList}>
                      {ticketTypes.map((t, index) => (
                        <div key={index} className={style.ticketInlineRow}>
                          <input
                            type="text"
                            className={style.ticketInlineInput}
                            placeholder="Nom (ex : Standard, VIP)"
                            aria-label="Nom du billet"
                            value={t.name}
                            maxLength={60}
                            required
                            onChange={(e) =>
                              updateTicketType(index, "name", e.target.value)
                            }
                          />

                          <div className={style.priceInputGroup}>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              className={style.ticketInlineInput}
                              placeholder="0 = gratuit"
                              aria-label="Prix en FCFA"
                              value={t.price}
                              required
                              onChange={(e) =>
                                updateTicketType(index, "price", e.target.value)
                              }
                            />
                            <span className={style.priceSuffix}>FCFA</span>
                          </div>

                          <input
                            type="number"
                            min="1"
                            step="1"
                            className={style.ticketInlineInput}
                            placeholder="Quantité"
                            aria-label="Quantité"
                            value={t.quantity}
                            required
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
                            title="Retirer ce type"
                            aria-label="Retirer ce type"
                            disabled={ticketTypes.length <= 1}
                            onClick={() => removeTicketTypeRow(index)}
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {customTypesTotalQty > 0 && (
                      <p className={style.ticketRowsSummary}>
                        Total configuré :{" "}
                        <strong>
                          {customTypesTotalQty} place
                          {customTypesTotalQty > 1 ? "s" : ""}
                        </strong>
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <span className={style.fieldLabel}>Image de couverture</span>
                  <label
                    htmlFor="imageInput"
                    className={`${style.uploadZone} ${eventImage ? style.uploadZoneFilled : ""}`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const file = e.dataTransfer.files[0];
                      if (file) handleEventImageChange(file);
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
                          Glissez votre affiche ici ou cliquez pour choisir
                        </p>
                        <p className={style.uploadSubtext}>
                          JPG, PNG ou WebP — 5 Mo maximum
                        </p>
                      </div>
                    )}
                    <input
                      id="imageInput"
                      type="file"
                      className={style.hiddenInput}
                      accept="image/*"
                      onChange={(e) =>
                        handleEventImageChange(e.target.files[0])
                      }
                    />
                  </label>
                </div>

                {/* Galerie photos supplémentaires (jusqu'à 4) */}
                <div className={style.gallerySection}>
                  <div className={style.labelRow}>
                    <span className={style.fieldLabel}>
                      <Images size={14} aria-hidden="true" /> Galerie photos
                      (facultatif — {allGalleryPreviews.length}/
                      {MAX_GALLERY_PHOTOS})
                    </span>
                    <span className={style.charCount}>
                      Affichées en mosaïque sur la fiche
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
              </div>
            )}

            {/* ÉTAPE 2 : LOGISTIQUE */}
            {currentStep === 2 && (
              <div className={style.stepBody}>
                <h3 className={style.groupTitle}>
                  <CalendarDays size={16} aria-hidden="true" />
                  Dates et horaires
                </h3>
                <div className={style.dateGrid}>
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
                    value={formatTime(form.startTime)}
                    handleChange={handleInputChange}
                  />
                  <Input
                    label="Date de fin"
                    type="date"
                    name="endDate"
                    required
                    value={form.endDate}
                    handleChange={handleInputChange}
                  />
                  <Input
                    label="Heure de fin"
                    type="time"
                    name="endTime"
                    required
                    value={formatTime(form.endTime)}
                    handleChange={handleInputChange}
                  />
                </div>

                <div className={style.optionRow}>
                  <div className={style.optionText}>
                    <h3 className={style.optionTitle}>
                      <MapPin size={16} aria-hidden="true" />
                      Localisation
                    </h3>
                    <p className={style.optionHint}>
                      {form.isOnline
                        ? "Les participants rejoignent en ligne."
                        : "Indiquez l'adresse du lieu."}
                    </p>
                  </div>
                  <div className={style.switch}>
                    <input
                      type="checkbox"
                      id="isOnline"
                      name="isOnline"
                      checked={form.isOnline}
                      onChange={(e) =>
                        setForm({ ...form, isOnline: e.target.checked })
                      }
                      className={style.switchInput}
                    />
                    <label htmlFor="isOnline" className={style.switchLabel}>
                      <span className={style.switchText}>
                        {form.isOnline ? "En ligne" : "Présentiel"}
                      </span>
                      <span className={style.switchTrack} aria-hidden="true" />
                    </label>
                  </div>
                </div>

                {!form.isOnline && (
                  <div>
                    <div className="pac_card" id="pac_card">
                      <Input
                        label="Lieu de l'événement"
                        type="text"
                        name="location"
                        placeholder="Ville, salle ou adresse"
                        id="pac_input"
                        required={!form.isOnline}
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

                {form.isOnline && (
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
                    <p className={style.optionHint}>
                      Visioconférence ou diffusion. Visible uniquement par les
                      participants inscrits.
                    </p>
                  </div>
                )}

                <h3 className={style.groupTitle}>
                  <Users size={16} aria-hidden="true" />
                  Jauge
                </h3>
                <Input
                  label="Capacité (nombre de places)"
                  type="number"
                  name="capacity"
                  required
                  value={form.capacity}
                  handleChange={handleInputChange}
                />
                {activeCustomTypes && customTypesTotalQty > 0 && (
                  <div className={style.capacityHelper}>
                    <span>
                      Somme de vos types de billets :{" "}
                      <strong>{customTypesTotalQty} places</strong>
                    </span>
                    {Number(form.capacity) < customTypesTotalQty && (
                      <button
                        type="button"
                        className={style.alignCapacityBtn}
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            capacity: customTypesTotalQty,
                          }))
                        }
                      >
                        Aligner sur {customTypesTotalQty}
                      </button>
                    )}
                  </div>
                )}

                <h3 className={style.groupTitle}>
                  <ListOrdered size={16} aria-hidden="true" />
                  Programme / déroulé (facultatif)
                </h3>
                <div className={style.programEditor}>
                  {program.length === 0 ? (
                    <p className={style.programEmpty}>
                      Ajoutez les moments clés (ouverture des portes, artistes,
                      conférences…) pour afficher un onglet Programme sur la
                      fiche.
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
                              <span>Titre de l&apos;étape *</span>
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

                <h3 className={style.groupTitle}>
                  <Info size={16} aria-hidden="true" />
                  Informations pour les participants
                </h3>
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
                    <label htmlFor="nominative" className={style.switchLabel}>
                      <span className={style.switchText}>
                        {form.nominative ? "Oui" : "Non"}
                      </span>
                      <span className={style.switchTrack} aria-hidden="true" />
                    </label>
                  </div>
                </div>

                <div>
                  <label htmlFor="practicalInfo" className={style.fieldLabel}>
                    Infos pratiques (facultatif)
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
                  <label htmlFor="refundPolicy" className={style.fieldLabel}>
                    Conditions et remboursement (facultatif)
                  </label>
                  <textarea
                    id="refundPolicy"
                    name="refundPolicy"
                    className={style.descriptionInput}
                    placeholder="Ex. : billets non remboursables sauf annulation de l'événement."
                    value={form.refundPolicy}
                    onChange={handleInputChange}
                    maxLength={2000}
                    rows="3"
                  />
                </div>
              </div>
            )}

            {/* ÉTAPE 3 : CONFIRMATION */}
            {currentStep === 3 && (
              <div className={style.stepBody}>
                <div className={style.confirmMessage}>
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <p>
                    Relisez le récapitulatif : vous pourrez encore modifier
                    l&apos;événement après sa publication.
                  </p>
                </div>

                <div className={style.recapGrid}>
                  <section className={style.recapPanel}>
                    <h3 className={style.recapPanelTitle}>
                      <span>01</span> Général
                    </h3>
                    {imagePreviewUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imagePreviewUrl}
                        alt="Image de couverture"
                        className={style.recapImage}
                      />
                    )}
                    {allGalleryPreviews.length > 0 && (
                      <div className={style.recapGalleryRow}>
                        {allGalleryPreviews.map((url, idx) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={idx}
                            src={url}
                            alt={`Galerie ${idx + 1}`}
                            className={style.recapGalleryThumb}
                          />
                        ))}
                      </div>
                    )}
                    <dl className={style.recapList}>
                      <div>
                        <dt>Titre</dt>
                        <dd>{form.title || "Non renseigné"}</dd>
                      </div>
                      <div>
                        <dt>Catégorie</dt>
                        <dd>{categoryLabel || "Non sélectionnée"}</dd>
                      </div>
                      <div className={style.recapListFull}>
                        <dt>Description</dt>
                        <dd className={style.recapDescription}>
                          {form.description || "Non renseignée"}
                        </dd>
                      </div>
                    </dl>
                  </section>

                  <section className={style.recapPanel}>
                    <h3 className={style.recapPanelTitle}>
                      <span>02</span> Logistique
                    </h3>
                    <dl className={style.recapList}>
                      <div>
                        <dt>Format</dt>
                        <dd>
                          {form.isOnline ? (
                            <>
                              <Globe size={14} aria-hidden="true" /> En ligne
                            </>
                          ) : (
                            <>
                              <MapPin size={14} aria-hidden="true" /> Présentiel
                            </>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt>Capacité</dt>
                        <dd>
                          {hasCapacity
                            ? `${form.capacity} places`
                            : "Non renseignée"}
                        </dd>
                      </div>
                      <div>
                        <dt>Début</dt>
                        <dd>
                          {formatDate(form.startDate) || "—"} ·{" "}
                          {form.startTime ? formatTime(form.startTime) : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt>Fin</dt>
                        <dd>
                          {formatDate(form.endDate) || "—"} ·{" "}
                          {form.endTime ? formatTime(form.endTime) : "—"}
                        </dd>
                      </div>
                      {form.isOnline ? (
                        <div className={style.recapListFull}>
                          <dt>Lien</dt>
                          <dd className={style.recapLink}>
                            {form.onlineUrl || "Non renseigné"}
                          </dd>
                        </div>
                      ) : (
                        <div className={style.recapListFull}>
                          <dt>Lieu</dt>
                          <dd>{form.location || "Non renseigné"}</dd>
                        </div>
                      )}
                      {!id && (
                        <div className={style.recapListFull}>
                          <dt>Billetterie</dt>
                          {activeCustomTypes ? (
                            <dd className={style.recapTypesWrap}>
                              <ul className={style.recapTypesList}>
                                {ticketTypes.map((t, i) => (
                                  <li key={i}>
                                    <strong>{t.name}</strong>
                                    <span>
                                      {Number(t.price) > 0
                                        ? `${Number(t.price).toLocaleString("fr-FR")} FCFA`
                                        : "Gratuit"}{" "}
                                      · {t.quantity} places
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </dd>
                          ) : (
                            <dd className={style.recapPrice}>{priceLabel}</dd>
                          )}
                        </div>
                      )}
                      <div className={style.recapListFull}>
                        <dt>Billets nominatifs</dt>
                        <dd>
                          {form.nominative
                            ? "Oui (nom demandé pour chaque participant)"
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
                        <span>03</span> Programme &amp; informations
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
                                {cleanedProgram.map((step, i) => (
                                  <li key={i}>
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
                            <dt>Conditions &amp; remboursement</dt>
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

            <Input type="hidden" name="id" value={event?.id} />

            {/* Navigation */}
            <div className={style.navButtons}>
              <div>
                {currentStep > 1 && (
                  <Button
                    type="button"
                    variant="outline-dark"
                    onClick={handlePrevStep}
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                    Précédent
                  </Button>
                )}
              </div>

              <p className={style.stepInfo}>Étape {currentStep} sur 3</p>

              <div>
                {currentStep < 3 && (
                  <Button
                    type="button"
                    variant="primary"
                    onClick={handleNextStep}
                  >
                    Suivant
                    <ArrowRight size={16} aria-hidden="true" />
                  </Button>
                )}

                {currentStep === 3 && (
                  <Button type="submit" variant="accent" disabled={pending}>
                    <Check size={18} aria-hidden="true" />
                    {pending
                      ? "Enregistrement…"
                      : id
                        ? "Enregistrer"
                        : "Publier l'événement"}
                  </Button>
                )}
              </div>
            </div>
          </form>
        </div>

        {/* ---- Aperçu en direct (étapes 1 et 2) ---- */}
        {currentStep !== 3 && (
          <aside className={style.previewColumn} aria-label="Aperçu en direct">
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
                    <span>Votre affiche ici</span>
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
                              {form.endTime && ` — ${formatTime(form.endTime)}`}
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
                    <LockOpen size={13} aria-hidden="true" /> Public
                  </span>
                </div>
                <div>
                  <span className={style.stubLabel}>Places</span>
                  <span className={style.stubValue}>
                    {hasCapacity ? form.capacity : "—"}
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
          </aside>
        )}
      </div>
    </div>
  );
};

export default CreateEvent;
