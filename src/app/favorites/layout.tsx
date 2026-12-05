import type { Metadata } from "next";
import DarkBrowserChrome from "@/components/ui/DarkBrowserChrome";

export const metadata: Metadata = {
  title: "Mes favoris",
  description: "Retrouvez les événements que vous avez ajoutés à vos favoris.",
  robots: { index: false, follow: false },
};

export default function FavoritesLayout({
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
