import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mes favoris - GetEvent",
  description: "Retrouvez les événements que vous avez ajoutés à vos favoris.",
};

export default function FavoritesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
