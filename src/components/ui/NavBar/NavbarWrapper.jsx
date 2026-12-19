"use client";

import { usePathname } from "next/navigation";
import Navbar from "./NavBar";
import React from "react";

export default function NavbarWrapper({ currentUser }) {
  const pathname = usePathname();

  // Les pages /auth ont leur propre mise en page (logo dans le bloc affiche).
  // /scan/ : page plein écran des agents d'accueil, sans navigation.
  if (pathname?.startsWith("/auth/") || pathname?.startsWith("/scan/")) {
    return null;
  }

  // const isHome = pathname === "/";

  return (
    <>
      <Navbar currentUser={currentUser} />
      {/* {!isHome && <div className={styles.navbarSpacer} />} */}
    </>
  );
}
