"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  Heart,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  TicketCheck,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useLogout } from "@/hooks/useAuthMutations";
import styles from "./style.module.scss";

const Sidebar = ({ visible }) => {
  const { user } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const logoutMutation = useLogout();
  // Onglet touché en attendant que la page soit chargée : il s'allume tout
  // de suite, au lieu d'attendre la fin de la navigation (l'adresse ne change
  // qu'une fois la page prête, ce qui peut prendre une à deux secondes).
  // Lié à l'adresse de départ : dès qu'elle change, l'adresse réelle reprend
  // la main, même si la navigation a été redirigée ailleurs.
  const [pending, setPending] = useState({ href: null, from: null });
  const pendingHref = pending.from === pathname ? pending.href : null;
  const isItemActive = (href) => (pendingHref ?? pathname) === href;
  const selectItem = (href) => (event) => {
    // Ctrl/Cmd/Maj + clic : ouverture dans un autre onglet, rien à afficher.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) {
      return;
    }
    if (href !== pathname) setPending({ href, from: pathname });
  };

  const isOrganizer = user?.role === "ORGANISATEUR" || user?.role === "ADMIN";
  const profile = {
    nom: user?.nom || "Utilisateur",
    prenom: user?.prenom || "",
    email: user?.email || "",
  };

  const isEventDetailPage = useMemo(() => {
    if (!pathname) return false;
    const segments = pathname.split("/").filter(Boolean);
    if (segments.length === 2 && segments[0] === "events") {
      // /events/new est une page, pas une fiche (/events/[id]).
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

  const menuItems = useMemo(() => {
    const items = [
      {
        href: "/events",
        title: "Découvrir",
        shortTitle: "Découvrir",
        icon: <CalendarDays size={22} aria-hidden="true" />,
      },
    ];

    if (isOrganizer) {
      items.push({
        href: "/dashboard",
        title: "Tableau de bord",
        shortTitle: "Dashboard",
        icon: <LayoutDashboard size={22} aria-hidden="true" />,
      });
    }

    items.push(
      {
        href: "/tickets",
        title: "Billets",
        shortTitle: "Billets",
        icon: <TicketCheck size={22} aria-hidden="true" />,
      },
      {
        href: "/favorites",
        title: "Favoris",
        shortTitle: "Favoris",
        icon: <Heart size={22} aria-hidden="true" />,
      },
      {
        href: "/messages",
        title: "Messages",
        shortTitle: "Messages",
        icon: <MessageCircle size={22} aria-hidden="true" />,
      },
      {
        href: "/settings",
        title: "Paramètres",
        shortTitle: "Réglages",
        icon: <Settings size={22} aria-hidden="true" />,
      },
    );

    return items;
  }, [isOrganizer]);

  const mobileMenuItems = useMemo(
    () => menuItems.filter((item) => !item.desktopOnly),
    [menuItems],
  );

  if (!visible) return null;

  const toggleMenu = () => {
    setIsCollapsed((current) => !current);
  };

  const handleLogOut = async () => {
    try {
      await logoutMutation.mutateAsync();
    } finally {
      router.push("/auth/login");
    }
  };

  return (
    <aside
      className={`${styles.sidebar} ${
        isDarkPage ? styles.darkTheme : styles.lightTheme
      } ${isCollapsed ? styles.collapsed : ""} ${
        isEventDetailPage ? styles.hideOnMobile : ""
      }`}
      id="menu_left"
    >
      <div className={styles.sidebarHeader}>
        <div className={styles.logoWrapper}>
          <Link href="/" style={{ display: "flex", alignItems: "center" }}>
            <Image
              src={isCollapsed ? "/flashicon.png" : "/LogoI.png"}
              alt="GetEvent"
              width={isCollapsed ? 36 : 130}
              height={isCollapsed ? 36 : 73}
              style={{
                height: "auto",
                objectFit: "contain",
                transition: "all 0.1s ease",
              }}
              priority
              quality={100}
            />
          </Link>
        </div>
        <button
          type="button"
          className={styles.toggleBtn}
          onClick={toggleMenu}
          title={isCollapsed ? "Déployer le menu" : "Réduire le menu"}
          aria-label={isCollapsed ? "Déployer le menu" : "Réduire le menu"}
        >
          {isCollapsed ? (
            <PanelLeftOpen size={20} aria-hidden="true" />
          ) : (
            <PanelLeftClose size={20} aria-hidden="true" />
          )}
        </button>
      </div>

      <nav className={styles.sidebarNav} aria-label="Navigation principale">
        <ul>
          {menuItems.map((item) => {
            const isActive = isItemActive(item.href);

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch={true}
                  onClick={selectItem(item.href)}
                  aria-current={isActive ? "page" : undefined}
                  className={`${styles.navItem} ${isActive ? styles.active : ""}`}
                  title={item.title}
                >
                  <div className={styles.navIcon}>{item.icon}</div>
                  <span className={styles.navText}>{item.title}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className={styles.sidebarFooter}>
        <div className={styles.mobileNav}>
          {mobileMenuItems.map((item) => {
            const isActive = isItemActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onClick={selectItem(item.href)}
                aria-current={isActive ? "page" : undefined}
                className={`${styles.mobileNavItem} ${isActive ? styles.active : ""}`}
                title={item.title}
                aria-label={item.title}
              >
                <div className={styles.mobileNavIcon}>{item.icon}</div>
                <span className={styles.mobileNavLabel}>
                  {item.shortTitle || item.title}
                </span>
              </Link>
            );
          })}
        </div>

        <div className={styles.profileBox}>
          <div className={styles.avatarPlaceholder}>
            {profile.prenom?.charAt(0) || profile.nom?.charAt(0) || "U"}
          </div>
          <div className={styles.profileDetails}>
            <span className={styles.profileName}>
              {profile.prenom} {profile.nom}
            </span>
            <span className={styles.profileEmail}>
              {profile.email || "utilisateur@getevent.cd"}
            </span>
          </div>
        </div>
        <button
          type="button"
          className={styles.logoutBtn}
          onClick={handleLogOut}
          title="Se déconnecter"
          aria-label="Se déconnecter"
        >
          <div className={styles.mobileNavIcon}>
            <LogOut size={22} aria-hidden="true" />
          </div>
          <span className={styles.navText}>Déconnexion</span>
          <span className={styles.mobileNavLabel}>Quitter</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
