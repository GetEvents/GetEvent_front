"use client";

import { useCardPayments } from "@/context/SiteSettingsContext";
import { useState, type ReactNode } from "react";
import {
  CheckCircle2,
  Info,
  ListOrdered,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import type { EventProgramItem } from "@/actions/types/event";
import { PLATFORM_FEE_PERCENT, WITHDRAWAL_WORKING_DAYS } from "@/lib/fees";
import styles from "./style.module.scss";

type TabKey = "about" | "program" | "info" | "terms" | "map";

interface EventDetailTabsProps {
  description?: string | null;
  program?: EventProgramItem[] | null;
  practicalInfo?: string | null;
  refundPolicy?: string | null;
  isPaid?: boolean;
  isOnline?: boolean;
  nominative?: boolean;
  mapSlot?: ReactNode;
}

export default function EventDetailTabs({
  description,
  program,
  practicalInfo,
  refundPolicy,
  isPaid = false,
  isOnline = false,
  nominative = false,
  mapSlot,
}: EventDetailTabsProps) {
  const cardPayments = useCardPayments();
  const [activeTab, setActiveTab] = useState<TabKey>("about");

  const programSteps = Array.isArray(program)
    ? program.filter((item) => item && item.title)
    : [];

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: "about", label: "Description" },
    ...(programSteps.length > 0
      ? [{ key: "program" as const, label: "Programme" }]
      : []),
    ...(practicalInfo
      ? [{ key: "info" as const, label: "Infos pratiques" }]
      : []),
    ...(!isOnline && mapSlot
      ? [{ key: "map" as const, label: "Localisation" }]
      : []),
    { key: "terms", label: "Conditions" },
  ];

  const currentTab = tabs.some((t) => t.key === activeTab)
    ? activeTab
    : "about";

  return (
    <section className={styles.tabsSection} aria-label="Détails de l'événement">
      <div className={styles.tabList} role="tablist">
        {tabs.map((tab) => {
          const isActive = currentTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`${styles.tabBtn} ${isActive ? styles.tabBtnActive : ""}`}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {currentTab === "about" && (
        <div role="tabpanel" className={styles.tabPanel}>
          <p className={styles.eventDescription}>
            {description || "Aucune description renseignée pour cet événement."}
          </p>
          <ul className={styles.highlightsList}>
            <li>
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>Billet 100 % numérique avec QR code unique</span>
            </li>
            <li>
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>Accessible hors connexion dans « Mes billets »</span>
            </li>
            <li>
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>
                Paiement Mobile Money (MTN, Moov, Celtiis)
                {cardPayments ? " ou carte" : ""}
              </span>
            </li>
            <li>
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>Discussion intégrée avec l&apos;organisateur</span>
            </li>
          </ul>
        </div>
      )}

      {currentTab === "program" && programSteps.length > 0 && (
        <div role="tabpanel" className={styles.tabPanel}>
          <div className={styles.infoPanelHeader}>
            <ListOrdered size={18} aria-hidden="true" />
            <h3>Programme de l&apos;événement</h3>
          </div>
          <ol className={styles.programTimeline}>
            {programSteps.map((step, index) => (
              <li key={index} className={styles.timelineItem}>
                <span className={styles.timelineDot} aria-hidden="true" />
                {step.time && (
                  <p className={styles.timelineTime}>{step.time}</p>
                )}
                <p className={styles.timelineTitle}>{step.title}</p>
                {step.description && (
                  <p className={styles.timelineDesc}>{step.description}</p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {currentTab === "info" && practicalInfo && (
        <div role="tabpanel" className={styles.tabPanel}>
          <div className={styles.infoPanelHeader}>
            <Info size={18} aria-hidden="true" />
            <h3>Informations pratiques</h3>
          </div>
          <p className={styles.eventDescription}>{practicalInfo}</p>
        </div>
      )}

      {currentTab === "map" && !isOnline && mapSlot && (
        <div role="tabpanel" className={styles.tabPanel}>
          <div className={styles.infoPanelHeader}>
            <MapPin size={18} aria-hidden="true" />
            <h3>Localisation &amp; accès</h3>
          </div>
          {mapSlot}
        </div>
      )}

      {currentTab === "terms" && (
        <div role="tabpanel" className={styles.tabPanel}>
          <div className={styles.infoPanelHeader}>
            <ShieldCheck size={18} aria-hidden="true" />
            <h3>Conditions &amp; remboursement</h3>
          </div>
          {refundPolicy ? (
            <p className={styles.eventDescription}>{refundPolicy}</p>
          ) : (
            <p className={styles.eventDescription}>
              En cas d&apos;annulation de l&apos;événement par
              l&apos;organisateur, votre commande fait l&apos;objet d&apos;une
              procédure de remboursement. Pour une demande personnelle, vous
              pouvez initier une désinscription depuis cette page.
            </p>
          )}
          {isPaid && (
            <p className={styles.termsNote}>
              Si l&apos;organisateur annule, votre billet est remboursé à 100 %.
              Si vous vous désistez avant le début de l&apos;événement, vous
              êtes remboursé à 100 % dans les {WITHDRAWAL_WORKING_DAYS} jours
              ouvrables suivant l&apos;achat ; ensuite, la commission GetEvent
              de {PLATFORM_FEE_PERCENT} % n&apos;est pas remboursée.
            </p>
          )}
          <p className={styles.termsNote}>
            Chaque QR code n&apos;est valable qu&apos;une seule fois à
            l&apos;entrée.
            {nominative
              ? " Les billets de cet événement sont nominatifs : une pièce d'identité peut être demandée lors du contrôle."
              : ""}
          </p>
        </div>
      )}
    </section>
  );
}
