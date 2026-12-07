// Brouillon d'événement gardé sur l'appareil (localStorage).
//
// On peut remplir le formulaire de création sans compte : il est enregistré
// au fil de la saisie, et le compte n'est demandé qu'au moment de publier.
// Après l'inscription ou la connexion, le formulaire reprend ce brouillon.

const STORAGE_KEY = "getevent:event-draft";
const VERSION = 1;

// Au-delà, l'affiche est réduite avant d'être gardée : la place disponible
// dans le navigateur est limitée (environ 5 Mo par site).
const MAX_IMAGE_CHARS = 2_500_000;
const MAX_IMAGE_SIDE = 1600;

export type DraftImage = {
  dataUrl: string;
  name: string;
  type: string;
};

export type EventDraft = {
  version: number;
  savedAt: number;
  step: number;
  form: Record<string, unknown>;
  ticketTypes: Record<string, unknown>[];
  program: Record<string, unknown>[];
  image?: DraftImage | null;
  // Le visiteur a cliqué sur « Publier » sans compte : on le ramène au
  // formulaire après l'inscription ou la connexion.
  pendingPublish?: boolean;
};

export type SaveResult = { saved: boolean; imageDropped: boolean };

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function loadEventDraft(): EventDraft | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as EventDraft;
    if (draft?.version !== VERSION || typeof draft.form !== "object") {
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

export function saveEventDraft(
  draft: Omit<EventDraft, "version" | "savedAt">,
): SaveResult {
  const store = storage();
  if (!store) return { saved: false, imageDropped: false };

  const full: EventDraft = { ...draft, version: VERSION, savedAt: Date.now() };
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(full));
    return { saved: true, imageDropped: false };
  } catch {
    // Place insuffisante : on garde au moins le texte, sans l'affiche.
    if (!full.image) return { saved: false, imageDropped: false };
    try {
      store.setItem(STORAGE_KEY, JSON.stringify({ ...full, image: null }));
      return { saved: true, imageDropped: true };
    } catch {
      return { saved: false, imageDropped: true };
    }
  }
}

export function clearEventDraft() {
  try {
    storage()?.removeItem(STORAGE_KEY);
  } catch {
    // Rien à faire : le brouillon reste, sans conséquence.
  }
}

/** Un brouillon attend d'être publié après la connexion. */
export function hasPendingEventDraft(): boolean {
  return Boolean(loadEventDraft()?.pendingPublish);
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// Réduit l'image (côté le plus long à 1600 px, JPEG) quand elle est trop
// lourde pour être gardée telle quelle.
async function shrinkImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const scale = Math.min(
      1,
      MAX_IMAGE_SIDE / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Prépare l'affiche pour le brouillon (réduite si besoin). */
export async function imageToDraft(file: File): Promise<DraftImage | null> {
  try {
    let dataUrl = await readAsDataUrl(file);
    let { name, type } = file;
    if (dataUrl.length > MAX_IMAGE_CHARS) {
      dataUrl = await shrinkImage(file);
      type = "image/jpeg";
      name = name.replace(/\.[^.]+$/, "") + ".jpg";
    }
    return { dataUrl, name, type };
  } catch {
    return null;
  }
}

/** Recrée le fichier de l'affiche à partir du brouillon. */
export async function draftToImage(image: DraftImage): Promise<File | null> {
  try {
    const blob = await (await fetch(image.dataUrl)).blob();
    return new File([blob], image.name, { type: image.type || blob.type });
  } catch {
    return null;
  }
}
