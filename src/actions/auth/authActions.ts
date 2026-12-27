"use server";
// import { fetchRestFull } from "../../services/fetchRestFull";
import { getPasswordError } from "@/lib/password";
import { auth } from "../../services/api";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  type CountryCode,
  getCountryCallingCode,
  isSupportedCountry,
  isValidPhoneNumber,
  parsePhoneNumber,
} from "libphonenumber-js";
import type {
  ActionResponse,
  ServerActionState,
  GetUserResponse,
  GetAllUsersResponse,
  RegisterDto,
  LoginDto,
  EditUserDto,
  Role,
  User,
} from "@/actions/types/auth";

const getFormString = (formData: FormData, key: string): string => {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
};

const isRole = (value: string): value is Role =>
  ["ADMIN", "ORGANISATEUR", "PARTICIPANT"].includes(value);

const isImageFile = (value: FormDataEntryValue | null): value is File => {
  if (!(value instanceof File) || value.size === 0) {
    return false;
  }

  return ["image/jpeg", "image/png"].includes(value.type);
};

const getPhoneCountry = (phoneNumber: string): string | undefined => {
  if (!phoneNumber) return undefined;

  try {
    return parsePhoneNumber(phoneNumber)?.country;
  } catch {
    return undefined;
  }
};

const getSupportedCountry = (country: string): CountryCode | undefined =>
  isSupportedCountry(country) ? country : undefined;

const setAuthCookies = async (
  token: string,
  refreshToken: string,
): Promise<void> => {
  const cookieStore = await cookies();
  cookieStore.set("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 15 * 60,
  });
  cookieStore.set("refreshToken", refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
};

export async function register(
  _state: ServerActionState,
  formData: FormData,
): Promise<ActionResponse> {
  const role = getFormString(formData, "role");
  const photo = formData.get("photo");

  const user: RegisterDto = {
    nom: getFormString(formData, "nom"),
    prenom: getFormString(formData, "prenom"),
    email: getFormString(formData, "email"),
    numero: getFormString(formData, "numero"),
    pays: getFormString(formData, "pays"),
    password: getFormString(formData, "password"),
    passwordConfime: getFormString(formData, "passwordConfime"),
    role: isRole(role) ? role : "PARTICIPANT",
    date_naissance: getFormString(formData, "date_naissance"),
    photo: photo instanceof File ? photo : new File([], ""),
  };

  if (
    !user.nom ||
    !user.prenom ||
    !user.email ||
    !user.password ||
    !user.passwordConfime ||
    !isRole(role) ||
    !user.date_naissance ||
    !isImageFile(photo)
  ) {
    return {
      error: true,
      message: "Veuillez remplir tous les champs.",
    };
  }

  const passwordError = getPasswordError(user.password);
  if (passwordError) {
    return { error: true, message: passwordError };
  }

  if (getFormString(formData, "acceptTerms") !== "true") {
    return {
      error: true,
      message: "Vous devez accepter les conditions générales.",
    };
  }

  if (user.role === "ORGANISATEUR" && (!user.numero || !user.pays)) {
    return {
      error: true,
      message:
        "Le pays et le numéro de téléphone sont obligatoires pour un organisateur.",
    };
  }

  if (user.password !== user.passwordConfime) {
    return {
      error: true,
      message: "Les mots de passe ne correspondent pas.",
    };
  }

  const sendData = new FormData();
  sendData.append("nom", user.nom);
  sendData.append("prenom", user.prenom);
  sendData.append("email", user.email);
  if (user.numero) sendData.append("numero", user.numero);
  if (user.pays) sendData.append("pays", user.pays);
  sendData.append("password", user.password);
  sendData.append("role", user.role);
  sendData.append("photo", photo);
  sendData.append("date_naissance", user.date_naissance);
  sendData.append("acceptTerms", "true");

  try {
    const response = await auth.register(sendData);

    if (response.success) {
      // Pas de connexion à l'inscription : l'utilisateur doit confirmer son
      // e-mail, puis se connecter.
      return {
        error: false,
        message:
          response.data.message ||
          "Compte créé. Confirmez votre adresse e-mail avant de vous connecter.",
        redirect: "/auth/login?verify=sent",
      };
    }

    return {
      error: true,
      message: response.error,
    };
  } catch (error) {
    const err = error as Error;

    return {
      error: true,
      message: err.message,
    };
  }
}

export async function login(
  _state: ServerActionState,
  formData: FormData,
): Promise<ActionResponse> {
  const user: LoginDto = {
    email: getFormString(formData, "email"),
    password: getFormString(formData, "password"),
  };

  if (!user.email || !user.password) {
    return {
      error: true,
      message: "Please fill in all fields.",
    };
  }

  try {
    const res = await auth.login(user.email, user.password);

    if (!res.success) {
      return {
        error: true,
        message: res.error,
        ...(res.reason ? { reason: res.reason } : {}),
      };
    }

    await setAuthCookies(res.data.token, res.data.refreshToken);
    const profile = await auth.getProfile(res.data.token);
    return {
      error: false,
      message: res.data.message,
      redirect: "/events",
      user: profile.success ? profile.data.data : undefined,
    };
  } catch (error) {
    const err = error as Error;
    return {
      error: true,
      message: `Error: ${err.message}`,
    };
  }
}

export async function confirmeemail(token: string): Promise<ActionResponse> {
  if (!token) {
    return {
      error: true,
      message: "Le lien de confirmation est invalide ou incomplet.",
    };
  }

  const response = await auth.verifyEmail(token);

  if (!response.success) {
    return {
      error: true,
      message: response.error,
    };
  }

  return {
    error: false,
    message:
      (response.data as { message?: string }).message ||
      "Votre adresse e-mail a été confirmée.",
    redirect: "/auth/login?verified=1",
  };
}

/** Renvoie le lien de confirmation d'e-mail (réponse identique dans tous les cas). */
export async function resendVerificationEmail(
  email: string,
): Promise<ActionResponse> {
  const address = email.trim();
  if (!address) {
    return { error: true, message: "Saisissez votre adresse e-mail." };
  }
  const response = await auth.resendVerification(address);
  if (!response.success) {
    return { error: true, message: response.error };
  }
  return {
    error: false,
    message:
      (response.data as { message?: string }).message ||
      "Si un compte non confirmé existe, un nouveau lien vient d'être envoyé.",
  };
}

export async function forgotPassword(
  _state: ServerActionState,
  formData: FormData,
): Promise<ActionResponse> {
  const email = getFormString(formData, "email");

  if (!email) {
    return {
      error: true,
      message: "Veuillez saisir votre adresse e-mail.",
    };
  }

  const response = await auth.forgotPassword(email);

  if (!response.success) {
    return {
      error: true,
      message: response.error,
    };
  }

  return {
    error: false,
    message:
      (response.data as { message?: string }).message ||
      "Un e-mail de réinitialisation vous a été envoyé.",
  };
}

export async function resetPassword(
  _state: ServerActionState,
  formData: FormData,
): Promise<ActionResponse> {
  const token = getFormString(formData, "token");
  const password = getFormString(formData, "password");
  const passwordConfirmation = getFormString(formData, "passwordConfirmation");

  if (!token) {
    return {
      error: true,
      message: "Le lien de réinitialisation est invalide ou incomplet.",
    };
  }

  const passwordError = getPasswordError(password);
  if (passwordError) {
    return { error: true, message: passwordError };
  }

  if (password !== passwordConfirmation) {
    return {
      error: true,
      message: "Les mots de passe ne correspondent pas.",
    };
  }

  const response = await auth.resetPassword(password, token);

  if (!response.success) {
    return {
      error: true,
      message: response.error,
    };
  }

  return {
    error: false,
    message:
      (response.data as { message?: string }).message ||
      "Votre mot de passe a été modifié.",
    redirect: "/auth/login",
  };
}

export async function changeCurrentPassword(
  password: string,
): Promise<ActionResponse> {
  const passwordError = getPasswordError(password);
  if (passwordError) {
    return { error: true, message: passwordError };
  }

  const cookieStore = await cookies();
  let token = cookieStore.get("token")?.value || (await refreshAccessToken());

  if (!token) {
    return {
      error: true,
      message: "Votre session a expiré. Veuillez vous reconnecter.",
    };
  }

  let response = await auth.resetPassword(password, token);

  if (
    !response.success &&
    (response.error?.includes("expiré") ||
      response.error?.includes("invalide") ||
      response.error?.includes("Token"))
  ) {
    const refreshedToken = await refreshAccessToken();
    if (refreshedToken) {
      response = await auth.resetPassword(password, refreshedToken);
    }
  }

  if (!response.success) {
    return {
      error: true,
      message: response.error || "Impossible de modifier le mot de passe.",
    };
  }

  return {
    error: false,
    message:
      (response.data as { message?: string }).message ||
      "Votre mot de passe a été modifié.",
  };
}

export async function deleteCurrentAccount(): Promise<ActionResponse> {
  const cookieStore = await cookies();
  let token = cookieStore.get("token")?.value || (await refreshAccessToken());

  if (!token) {
    return {
      error: true,
      message: "Votre session a expiré. Veuillez vous reconnecter.",
    };
  }

  let response = await auth.deleteAccount(token);

  if (
    !response.success &&
    (response.error?.includes("expiré") ||
      response.error?.includes("invalide") ||
      response.error?.includes("Token"))
  ) {
    const refreshedToken = await refreshAccessToken();
    if (refreshedToken) {
      response = await auth.deleteAccount(refreshedToken);
    }
  }

  if (!response.success) {
    return {
      error: true,
      message: response.error || "Impossible de supprimer votre compte.",
    };
  }

  cookieStore.delete("token");
  cookieStore.delete("refreshToken");

  return {
    error: false,
    message: "Votre compte a été supprimé.",
  };
}

export async function editProfil(
  _state: ServerActionState,
  formData: FormData,
): Promise<ActionResponse> {
  const cookieStore = await cookies();
  let token = cookieStore.get("token")?.value || (await refreshAccessToken());

  if (!token) {
    return {
      error: true,
      message: "Utilisateur non authentifié",
    };
  }

  const role = getFormString(formData, "role");
  const photo = formData.get("photo");
  const editUser: EditUserDto = {
    nom: getFormString(formData, "nom"),
    prenom: getFormString(formData, "prenom"),
    numero: getFormString(formData, "numero"),
    pays: getFormString(formData, "pays"),
    role: isRole(role) ? role : undefined,
    date_naissance: getFormString(formData, "date_naissance"),
    photo: isImageFile(photo) ? photo : undefined,
  };

  if (
    editUser.role === "ORGANISATEUR" &&
    (!editUser.numero || !editUser.pays)
  ) {
    return {
      error: true,
      message:
        "Le pays et le numéro de téléphone sont obligatoires pour un organisateur.",
    };
  }

  if (editUser.numero && !isValidPhoneNumber(editUser.numero)) {
    return {
      error: true,
      message: "Veuillez saisir un numéro de téléphone valide.",
    };
  }

  const phoneCountry = getPhoneCountry(editUser.numero || "");
  const selectedCountry = getSupportedCountry(editUser.pays || "");
  if (
    editUser.role === "ORGANISATEUR" &&
    selectedCountry &&
    editUser.numero &&
    phoneCountry &&
    phoneCountry !== selectedCountry
  ) {
    return {
      error: true,
      message: `L'indicatif du numéro doit correspondre au pays sélectionné (+${getCountryCallingCode(selectedCountry)}).`,
    };
  }

  const sendData = new FormData();
  sendData.append("nom", editUser.nom || "");
  sendData.append("prenom", editUser.prenom || "");
  sendData.append("numero", editUser.numero || "");
  sendData.append("pays", editUser.pays || "");
  sendData.append("role", editUser.role || "");
  sendData.append("date_naissance", editUser.date_naissance || "");

  if (editUser.photo) {
    sendData.append("photo", editUser.photo);
  }

  try {
    let response = await auth.updateProfile({ formData: sendData, token });

    if (
      !response.success &&
      (response.error?.includes("expiré") ||
        response.error?.includes("invalide") ||
        response.error?.includes("Token"))
    ) {
      const refreshedToken = await refreshAccessToken();
      if (refreshedToken) {
        token = refreshedToken;
        response = await auth.updateProfile({ formData: sendData, token });
      }
    }

    if (!response.success) {
      return {
        error: true,
        message: response.error,
      };
    }

    const payload = response.data as { data?: User };

    return {
      error: false,
      message: "Profil mis à jour avec succès.",
      user: payload.data,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erreur réseau inconnue";
    return {
      error: true,
      message,
    };
  }
}
/**
 * Utilisateur connecté. `null` : pas de session (ou session refusée par l'API).
 * `error: true` : session présente mais profil illisible pour l'instant
 * (serveur lent ou injoignable) ; ne pas considérer l'utilisateur déconnecté.
 */
export async function getUser(): Promise<GetUserResponse | null> {
  const cookieStore = await cookies();
  let token = cookieStore.get("token")?.value;

  if (!token) {
    token = (await refreshAccessToken()) ?? undefined;
  }

  if (!token) {
    if (!cookieStore.get("refreshToken")?.value) return null;
    return {
      error: true,
      message: "Votre session n'a pas pu être vérifiée.",
      user: null,
    };
  }

  try {
    let result = await auth.getProfile(token);

    if (!result.success && result.status === 401) {
      const refreshedToken = await refreshAccessToken();
      if (refreshedToken) {
        token = refreshedToken;
        result = await auth.getProfile(token);
        // Jeton neuf refusé aussi : le compte n'existe plus.
        if (!result.success && result.status === 401) return null;
      } else if (!cookieStore.get("refreshToken")?.value) {
        return null;
      }
    }

    if (result.success) {
      return {
        error: false,
        message: result.data.message,
        user: result.data.data,
      };
    }

    return {
      error: true,
      message: result.error,
      user: null,
    };
  } catch (error) {
    const err = error as Error;
    return {
      error: true,
      message: `Error: ${err.message}`,
      user: null,
    };
  }
}
export async function getAllUser(): Promise<GetAllUsersResponse | null> {
  const cookieStore = await cookies();
  let token = cookieStore.get("token")?.value || (await refreshAccessToken());

  if (!token) {
    return null;
  }

  try {
    let response = await auth.getAllUsers(token);

    if (
      !response.success &&
      (response.error?.includes("expiré") ||
        response.error?.includes("invalide") ||
        response.error?.includes("Token"))
    ) {
      const refreshedToken = await refreshAccessToken();
      if (refreshedToken) {
        token = refreshedToken;
        response = await auth.getAllUsers(token);
      }
    }

    if (response.success) {
      return {
        error: false,
        message: response.data.message,
        user: response.data.data,
      };
    }

    return {
      error: true,
      message: response.error,
      user: null,
    };
  } catch (error) {
    const err = error as Error;
    return {
      error: true,
      message: `Error: ${err.message}`,
      user: null,
    };
  }
}

export async function logout(): Promise<void> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get("refreshToken")?.value;

  if (refreshToken) {
    await auth.logout(refreshToken);
  }

  cookieStore.delete("token");
  cookieStore.delete("refreshToken");

  redirect("/auth/login");
}

// Renouvellements en cours, un par refresh token. Le serveur traite plusieurs
// visiteurs à la fois : une promesse unique donnerait à l'un le jeton de l'autre.
const activeRefreshes = new Map<string, Promise<string | null>>();

export async function refreshAccessToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get("refreshToken")?.value;

  if (!refreshToken) {
    return null;
  }

  const active = activeRefreshes.get(refreshToken);
  if (active) {
    return active;
  }

  // Pendant le rendu d'une page, les cookies ne sont pas modifiables. Or l'API
  // annule l'ancien refresh token à chaque renouvellement : sans pouvoir
  // enregistrer le nouveau, on déconnecterait l'utilisateur.
  try {
    cookieStore.set("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });
  } catch {
    return null;
  }

  const refresh = (async () => {
    try {
      const response = await auth.refresh(refreshToken);

      if (!response.success) {
        // Seul un refus de l'API termine la session, pas une panne passagère.
        if (response.status === 401 || response.status === 403) {
          cookieStore.delete("token");
          cookieStore.delete("refreshToken");
        }
        return null;
      }

      await setAuthCookies(response.data.token, response.data.refreshToken);
      return response.data.token;
    } finally {
      activeRefreshes.delete(refreshToken);
    }
  })();

  activeRefreshes.set(refreshToken, refresh);
  return refresh;
}

export async function getTokenFromCookie(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return (
    cookieStore.get("token")?.value || (await refreshAccessToken()) || undefined
  );
}
export async function setTokenInCookie(
  token: string,
  refreshToken?: string,
): Promise<void> {
  if (refreshToken) {
    await setAuthCookies(token, refreshToken);
    return;
  }

  const cookieStore = await cookies();
  cookieStore.set("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 15 * 60,
  });
}
