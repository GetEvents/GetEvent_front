import type { Metadata } from "next";
import React from "react";
import WelcomePage from "@/components/welcome";
import DarkBrowserChrome from "@/components/ui/DarkBrowserChrome";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <>
      {/* Accueil sombre : barre d'état de l'iPhone assortie. */}
      <DarkBrowserChrome />
      <WelcomePage />
    </>
  );
}
