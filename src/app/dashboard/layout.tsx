import type { Metadata } from "next";
import DarkBrowserChrome from "@/components/ui/DarkBrowserChrome";
import { HEADER_NIGHT } from "@/lib/theme-colors";

export const metadata: Metadata = {
  title: "Tableau de bord",
  robots: { index: false, follow: false },
};

// Haut de page sombre : la barre d'état de l'iPhone prend la même couleur.
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <DarkBrowserChrome color={HEADER_NIGHT} />
      {children}
    </>
  );
}
