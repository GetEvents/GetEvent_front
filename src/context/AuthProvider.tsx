"use client";

import { useState } from "react";
import { AuthContext } from "./AuthContext";
import { User } from "@/actions/types/auth";

interface Props {
  children: React.ReactNode;
  initialUser?: User | null;
}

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

export default function AuthProvider({ children, initialUser = null }: Props) {
  const [user, setUser] = useState<User | null>(initialUser);
  const [prevInitialUser, setPrevInitialUser] = useState<User | null>(
    initialUser,
  );
  const [token, setToken] = useState<string | null>(null);

  if (!isSameUser(prevInitialUser, initialUser)) {
    setPrevInitialUser(initialUser);
    setUser(initialUser);
  }

  const logout = () => {
    setUser(null);
    setToken(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        loading: false,
        error: null,
        setUser,
        setToken,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
