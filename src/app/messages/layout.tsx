import type { Metadata } from "next";
import DarkBrowserChrome from "@/components/ui/DarkBrowserChrome";

export const metadata: Metadata = {
  title: "Messagerie",
  robots: { index: false, follow: false },
};

// Haut de page sombre : la barre d'état de l'iPhone prend la même couleur.
export default function MessagesLayout({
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
