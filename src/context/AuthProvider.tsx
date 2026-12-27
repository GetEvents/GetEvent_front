"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getUser } from "@/actions/auth/authActions";
import { AuthContext } from "./AuthContext";
import { User } from "@/actions/types/auth";

interface Props {
  children: React.ReactNode;
  initialUser?: User | null;
  /** Session présente, mais le serveur n'a pas pu lire le profil. */
  sessionPending?: boolean;
}

/** Attente avant chaque nouvel essai de lecture du profil. */
const RETRY_DELAYS_MS = [0, 2000, 5000, 10000];

const SESSION_ERROR_MESSAGE =
  "Connexion au serveur impossible pour le moment. Vous êtes toujours connecté.";

const isSameUser = (a: User | null, b: User | null): boolean => {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.email === b.email &&
    a.nom === b.nom &&
    a.prenom === b.prenom &&
    a.role === b.role &&
    a.photo === b.photo &&
    a.numero === b.numero &&
    a.pays === b.pays
  );
};

export default function AuthProvider({
  children,
  initialUser = null,
  sessionPending = false,
}: Props) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(initialUser);
  const [prevInitialUser, setPrevInitialUser] = useState<User | null>(
    initialUser,
  );
  const [token, setToken] = useState<string | null>(null);
  const [recovery, setRecovery] = useState<"pending" | "ended" | "failed">(
    "pending",
  );

  // Un profil momentanément illisible n'efface pas l'utilisateur déjà connu.
  if (!sessionPending && !isSameUser(prevInitialUser, initialUser)) {
    setPrevInitialUser(initialUser);
    setUser(initialUser);
  }

  const isRecovering = sessionPending && !user && recovery === "pending";

  useEffect(() => {
    if (!isRecovering) return;
    let cancelled = false;

    const recover = async () => {
      for (const delay of RETRY_DELAYS_MS) {
        await new Promise((resolve) => setTimeout(resolve, delay));
        if (cancelled) return;
        // Appel réseau impossible : même traitement qu'une erreur de l'API.
        const response = await getUser().catch(() => undefined);
        if (cancelled) return;
        if (response === null) {
          setRecovery("ended");
          router.refresh();
          return;
        }
        if (response?.user) {
          setUser(response.user);
          router.refresh();
          return;
        }
      }
      setRecovery("failed");
    };

    void recover();
    return () => {
      cancelled = true;
    };
  }, [isRecovering, router]);

  const logout = () => {
    setUser(null);
    setToken(null);
    setRecovery("ended");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        loading: isRecovering,
        error:
          sessionPending && !user && recovery === "failed"
            ? SESSION_ERROR_MESSAGE
            : null,
        setUser,
        setToken,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
