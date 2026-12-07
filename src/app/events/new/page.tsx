import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/server-data";
import CreateEvent from "@/components/form/CreateEvent";
import styles from "./style.module.scss";
export const metadata: Metadata = {
  title: "Créer un événement",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ id: number }>; // En Next.js 15+, params est une Promise
}
export default async function CreateEventPage({ params }: PageProps) {
  const response = await getCurrentUser();
  const user = response?.user;

  // Sans compte : le formulaire s'ouvre en brouillon, gardé sur l'appareil.
  // Le compte organisateur n'est demandé qu'au moment de publier.
  if (user && !["ORGANISATEUR", "ADMIN"].includes(user.role)) {
    redirect("/events");
  }
  const { id } = await params;
  return (
    <main className={styles.page}>
      <CreateEvent id={id} guest={!user} />
    </main>
  );
}
