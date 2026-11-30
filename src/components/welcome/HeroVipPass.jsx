"use client";
import React from "react";
import {
  Calendar,
  CheckCircle2,
  Flame,
  MapPin,
  QrCode,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import styles from "./HeroVipPass.module.scss";

export default function HeroVipPass() {
  return (
    <div className={styles.vipScene} aria-hidden="true">
      {/* Halo d'ambiance 3D sous le pass */}
      <div className={styles.sceneGlow} />

      {/* Badge satellite flottant en haut à gauche */}
      <div className={styles.floatingTopChip}>
        <span className={styles.livePulseDot} />
        <Flame size={14} className={styles.fireIcon} />
        <span className={styles.topChipText}>
          98% réservé • Dernière minute
        </span>
      </div>

      {/* Carte Pass VIP 3D holographique */}
      <div className={styles.passCard}>
        {/* Faisceau de brillance holographique */}
        <div className={styles.hologramSweep} />

        {/* Fente cordon badge festival */}
        <div className={styles.lanyardSlotWrapper}>
          <div className={styles.lanyardSlot} />
        </div>

        {/* En-tête du Pass */}
        <div className={styles.passHeader}>
          <div className={styles.vipBadge}>
            <Sparkles size={13} />
            <span>PASS VIP ALL-ACCESS</span>
          </div>
          {/* Égaliseur sonore festif animé */}
          <div className={styles.soundBars} title="Live Experience">
            <span className={styles.bar} />
            <span className={styles.bar} />
            <span className={styles.bar} />
            <span className={styles.bar} />
          </div>
        </div>

        {/* Affiche visuelle de l'événement */}
        <div className={styles.posterArt}>
          <div className={styles.posterOverlay}>
            <span className={styles.posterTag}>GETEVENT EXCLUSIVE</span>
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
              <span className={styles.detailValue}>Sam. 19 Déc • 21:00</span>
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
            <span className={styles.seatInfo}>ZONE VIP • TABLE 08</span>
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
          <Zap size={16} />
        </div>
        <div className={styles.floatCardText}>
          <span className={styles.floatCardTitle}>Mobile Money Instant</span>
          <span className={styles.floatCardSub}>
            MTN • Moov • Celtiis • Visa
          </span>
        </div>
        <CheckCircle2 size={16} className={styles.checkIcon} />
      </div>
    </div>
  );
}
