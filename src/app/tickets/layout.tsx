import type { Metadata } from "next";
import DarkBrowserChrome from "@/components/ui/DarkBrowserChrome";

export const metadata: Metadata = {
  // Le gabarit est repris ici : sans lui, les pages filles (vérification,
  // paiement) perdraient le suffixe « | GetEvent ».
  title: { default: "Mes billets", template: "%s | GetEvent" },
  robots: { index: false, follow: false },
};

// Haut de page sombre : la barre d'état de l'iPhone prend la même couleur.
export default function TicketsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <DarkBrowserChrome />
      {children}
    </>
  );
}
