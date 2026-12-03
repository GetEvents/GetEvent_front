import DarkBrowserChrome from "@/components/ui/DarkBrowserChrome";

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
