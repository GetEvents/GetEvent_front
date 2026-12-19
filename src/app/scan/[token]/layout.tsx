import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contrôle des billets",
  robots: { index: false, follow: false },
  // Le jeton est dans l'URL : ne pas le transmettre aux sites liés.
  referrer: "no-referrer",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
