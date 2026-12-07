"use client";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Compass, Home, Menu, Plus, TicketCheck, User, X } from "lucide-react";
import DarkBrowserChrome from "@/components/ui/DarkBrowserChrome";
import styles from "./NavBar.module.scss";

const visitorBottomItems = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/events", label: "Explorer", icon: Compass },
  { href: "/events/new", label: "Créer", icon: Plus, isCreate: true },
  { href: "/tickets", label: "Billets", icon: TicketCheck },
  { href: "/auth/login", label: "Connexion", icon: User },
];

export default function Navbar({ currentUser }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const pathname = usePathname();
  const isLoggedIn = Boolean(currentUser);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Bloque le défilement de la page quand le menu plein écran est ouvert
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  // Fermer le menu avec la touche Escape
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    if (mobileMenuOpen) window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const isEventDetailPage = useMemo(() => {
    if (!pathname) return false;
    const segments = pathname.split("/").filter(Boolean);
    if (segments.length === 2 && segments[0] === "events") {
      const reserved = ["new", "test"];
      return !reserved.includes(segments[1]);
    }
    return false;
  }, [pathname]);

  const isDarkPage = useMemo(() => {
    if (!pathname) return true;
    if (
      pathname === "/" ||
      pathname === "/events" ||
      pathname === "/tickets" ||
      pathname.startsWith("/tickets/callback") ||
      pathname === "/favorites" ||
      pathname === "/messages"
    ) {
      return true;
    }
    const segments = pathname.split("/").filter(Boolean);
    if (segments.length === 2 && segments[0] === "events") {
      const reserved = ["new", "test"];
      return !reserved.includes(segments[1]);
    }
    return false;
  }, [pathname]);

  if (isLoggedIn) return null;

  const navLinks = [
    { href: "/", label: "Accueil" },
    { href: "/events", label: "Événements" },
    { href: "/#how-it-works", label: "Comment ça marche" },
    { href: "/#pricing", label: "Tarifs" },
    { href: "/#features", label: "Fonctionnalités" },
    { href: "/#faq", label: "FAQ" },
  ];

  const isHome = pathname === "/";

  return (
    <>
      {/* Barre sombre fixée en haut : barre d'état de l'iPhone assortie. */}
      <DarkBrowserChrome />
      <nav
        className={`${styles.navbar} ${isScrolled || !isHome ? styles.scrolled : ""}`}
      >
        <div className={styles.container}>
          <div className={styles.header}>
            <Link href="/" className={styles.logo}>
              <Image
                src="/LogoI.png"
                alt="GetEvent"
                width={200}
                height={113}
                style={{ height: "auto" }}
                priority
                quality={90}
              />
            </Link>

            <div className={styles.navLinks}>
              {navLinks.map((link) => {
                const isAnchorLink = link.href.includes("#");
                const isActive = !isAnchorLink && pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`${styles.navLink} ${isActive ? styles.active : ""}`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>

            <div className={styles.actions}>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className={styles.mobileMenuButton}
                aria-label="Ouvrir le menu principal"
              >
                <Menu size={24} aria-hidden="true" />
              </button>

              <div className={styles.authContainer}>
                <Link
                  href="/auth/register"
                  className={styles.signupButton}
                  aria-label="Inscription"
                >
                  Inscription
                </Link>
                <Link
                  href="/auth/login"
                  className={styles.loginButton}
                  aria-label="Connexion"
                >
                  Connexion
                </Link>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Menu Rideau Mobile Plein Écran Flouté */}
      <div
        className={`${styles.mobileDrawer} ${mobileMenuOpen ? styles.open : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Menu principal"
      >
        <div className={styles.drawerHeader}>
          <Link
            href="/"
            className={styles.logo}
            onClick={() => setMobileMenuOpen(false)}
          >
            <Image
              src="/LogoI.png"
              alt="GetEvent"
              width={140}
              height={79}
              style={{ height: "auto" }}
              priority
            />
          </Link>
          <button
            type="button"
            className={styles.closeDrawerBtn}
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Fermer le menu"
          >
            <X size={22} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.drawerNavLinks}>
          {navLinks.map((link) => {
            const isAnchorLink = link.href.includes("#");
            const isActive = !isAnchorLink && pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`${styles.drawerNavLink} ${isActive ? styles.active : ""}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <span>{link.label}</span>
              </Link>
            );
          })}
        </div>

        <div className={styles.drawerFooter}>
          <Link
            href="/events/new"
            className={styles.drawerPrimaryBtn}
            onClick={() => setMobileMenuOpen(false)}
          >
            Créer mon événement
          </Link>
          <div className={styles.drawerAuthRow}>
            <Link
              href="/auth/register"
              className={styles.drawerSignupBtn}
              onClick={() => setMobileMenuOpen(false)}
            >
              Inscription
            </Link>
            <Link
              href="/auth/login"
              className={styles.drawerLoginBtn}
              onClick={() => setMobileMenuOpen(false)}
            >
              Connexion
            </Link>
          </div>
        </div>
      </div>

      {/* Barre de navigation mobile du bas (basée sur le modèle sidebar) */}
      {!isEventDetailPage && (
        <div
          className={`${styles.visitorBottomBar} ${
            isDarkPage ? styles.darkTheme : styles.lightTheme
          }`}
          aria-label="Navigation rapide mobile"
        >
          <div className={styles.visitorNavTrack}>
            {visitorBottomItems.map((item) => {
              const isActive = pathname === item.href;
              if (item.isCreate) {
                return (
                  <Link
                    key="create"
                    href={item.href}
                    className={`${styles.visitorCreateBtn} ${
                      isActive ? styles.active : ""
                    }`}
                    aria-label="Créer un événement"
                  >
                    <span className={styles.visitorCreateIcon}>
                      <Plus size={24} aria-hidden="true" />
                    </span>
                    <span className={styles.visitorNavLabel}>{item.label}</span>
                  </Link>
                );
              }
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`${styles.visitorNavItem} ${
                    isActive ? styles.active : ""
                  }`}
                >
                  <div className={styles.visitorNavIcon}>
                    <Icon size={20} aria-hidden="true" />
                  </div>
                  <span className={styles.visitorNavLabel}>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
