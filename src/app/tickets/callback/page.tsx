import type { Metadata } from "next";
import { Suspense } from "react";
import Loading from "@/components/ui/Loading";
import ParticipationCallbackClient from "./ParticipationCallbackClient";

export const metadata: Metadata = {
  title: "Confirmation du paiement",
  robots: { index: false, follow: false },
};

export default function ParticipationCallbackPage() {
  return (
    <Suspense
      fallback={<Loading message="Finalisation de votre inscription..." />}
    >
      <ParticipationCallbackClient />
    </Suspense>
  );
}
