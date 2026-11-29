import { Ban, Flame, Zap } from "lucide-react";
import type { UrgencyTone } from "@/lib/event-display";

// Icône SVG du badge d'urgence (pas d'emoji) : complet, places limitées,
// date proche.
export default function UrgencyIcon({
  tone,
  size = 12,
}: {
  tone: UrgencyTone;
  size?: number;
}) {
  const Icon = tone === "full" ? Ban : tone === "hot" ? Flame : Zap;
  return <Icon size={size} aria-hidden="true" strokeWidth={2.5} />;
}
