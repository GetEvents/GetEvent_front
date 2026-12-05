import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Vérifier un billet",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
