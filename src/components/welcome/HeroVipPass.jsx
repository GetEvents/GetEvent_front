"use client";
import { useCardPayments } from "@/context/SiteSettingsContext";
import React from "react";
import {
  Calendar,
  CheckCircle2,
  MapPin,
  QrCode,
  ShieldCheck,
  Smartphone,
  Ticket,
} from "lucide-react";
import styles from "./HeroVipPass.module.scss";

export default function HeroVipPass() {
  const cardPayments = useCardPayments();
  return (
    <div className={styles.vipScene} aria-hidden="true">
      {/* Carte Pass VIP 3D holographique */}
      <div className={styles.passCard}>
        {/* Fente cordon badge festival */}
        <div className={styles.lanyardSlotWrapper}>
          <div className={styles.lanyardSlot} />
        </div>

        {/* En-tête du Pass */}
        <div className={styles.passHeader}>
          <div className={styles.vipBadge}>
            <Ticket size={13} />
            <span>Billet VIP</span>
          </div>
        </div>

        {/* Affiche visuelle de l'événement */}
        <div className={styles.posterArt}>
          <div className={styles.posterOverlay}>
            <span className={styles.posterTag}>Exemple de billet</span>
            <h3 className={styles.posterTitle}>AFRO VIBES FEST</h3>
            <p className={styles.posterSubtitle}>ÉDITION COTONOU 2026</p>
          </div>
        </div>

        {/* Détails de l'événement */}
        <div className={styles.passDetails}>
          <div className={styles.detailRow}>
            <div className={styles.detailItem}>
              <span className={styles.detailLabel}>
                <Calendar size={13} />
                Date &amp; Heure
              </span>
              <span className={styles.detailValue}>Sam. 19 déc., 21 h</span>
            </div>
            <div className={styles.detailItem}>
              <span className={styles.detailLabel}>
                <MapPin size={13} />
                Lieu
              </span>
              <span className={styles.detailValue}>
                Plage Fidjrossè, Cotonou
              </span>
            </div>
          </div>

          <div className={styles.passHolderRow}>
            <span className={styles.holderTag}>ACCÈS COUPE-FILE</span>
            <span className={styles.seatInfo}>Zone VIP, table 8</span>
          </div>
        </div>

        {/* Perforation avec encoches latérales de découpe billet */}
        <div className={styles.perforationWrap}>
          <div className={styles.notchLeft} />
          <div className={styles.dashedLine} />
          <div className={styles.notchRight} />
        </div>

        {/* Talon scannable / QR Code sécurisé */}
        <div className={styles.passStub}>
          <div className={styles.stubInfo}>
            <div className={styles.priceTag}>15 000 FCFA</div>
            <span className={styles.stubId}>BILLET #GE-9482-VIP</span>
            <span className={styles.secureBadge}>
              <ShieldCheck size={13} />
              Vérifié FedaPay
            </span>
          </div>

          {/* QR Code de contrôle d'accès */}
          <div className={styles.qrContainer}>
            <div className={styles.qrCornerTopLeft} />
            <div className={styles.qrCornerTopRight} />
            <div className={styles.qrCornerBottomLeft} />
            <div className={styles.qrCornerBottomRight} />
            <QrCode size={56} className={styles.qrCodeIcon} />
          </div>
        </div>
      </div>

      {/* Badge satellite flottant en bas à droite */}
      <div className={styles.floatingBottomCard}>
        <div className={styles.floatCardIcon}>
          <Smartphone size={16} />
        </div>
        <div className={styles.floatCardText}>
          <span className={styles.floatCardTitle}>Paiement Mobile Money</span>
          <span className={styles.floatCardSub}>
            {cardPayments
              ? "MTN, Moov, Celtiis ou carte Visa"
              : "MTN, Moov, Celtiis"}
          </span>
        </div>
        <CheckCircle2 size={16} className={styles.checkIcon} />
      </div>
    </div>
  );
}
