import Analytics from "@/components/Analytics";
import { SITE_URL, shareMetadata } from "@/lib/seo";
import { Archivo, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "react-phone-number-input/style.css";
import Footer from "@/components/ui/Footer/Bar_page";
import NavbarWrapper from "@/components/ui/NavBar/NavbarWrapper";
import Sidebar from "@/components/ui/sidebar";
import { NotificationProvider } from "@/components/Notification/NotificationProvider";
import PushNotificationManager from "@/components/Notification/PushNotificationManager";
import RealtimeNotifications from "@/components/Notification/RealtimeNotifications";
import PwaInstallPrompt from "@/components/PwaInstallPrompt";
import CookieConsent from "@/components/CookieConsent/CookieConsent";
import SignupCompletion from "@/components/SignupCompletion";
import AnnouncementBanner from "@/components/AnnouncementBanner";
import AppSplashScreen from "@/components/AppSplashScreen";
import AuthProvider from "@/context/AuthProvider";
import { SiteSettingsProvider } from "@/context/SiteSettingsContext";
import { getSiteSettings } from "@/lib/site-settings";
import Providers from "./providers";
import styles from "./layout.module.scss";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/server-data";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});
// Police d'affiche du design : Archivo avec l'axe de largeur (wdth), utilisée
// élargie à 125 % pour les grands titres en majuscules.
const display = Archivo({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

export const metadata = {
  // Base des URL canoniques et Open Graph.
  metadataBase: new URL(SITE_URL),
  // Chaque page donne son propre titre, complété par « | GetEvent ».
  title: {
    default: "GetEvent - Plateforme de gestion d'événements",
    template: "%s | GetEvent",
  },
  description:
    "Billetterie en ligne au Bénin : réservez vos places, payez par Mobile Money et recevez votre billet QR code.",
  // Aperçu par défaut lors d'un partage (WhatsApp, Facebook, LinkedIn…).
  ...shareMetadata({
    title: "GetEvent - Plateforme de gestion d'événements",
    description:
      "Billetterie en ligne au Bénin : réservez vos places, payez par Mobile Money et recevez votre billet QR code.",
    path: "/",
  }),
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "GetEvent",
    // « default » (pas « black-translucent ») : iOS réserve la bande de la
    // barre d'état et la remplit avec la couleur de la bande .status-strip
    // ci-dessous. Réglage lu par iOS à l'installation : réinstaller
    // l'application pour le voir.
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/flashicon.png", sizes: "32x32", type: "image/png" },
      { url: "/flashicon.png", sizes: "64x64", type: "image/png" },
    ],
    apple: [{ url: "/flashicon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport = {
  themeColor: "#ecedef",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settingsPromise = getSiteSettings();
  let currentUser = null;
  // Session présente mais profil illisible pour l'instant : AuthProvider
  // réessaie, l'utilisateur n'est pas affiché comme déconnecté.
  let sessionPending = false;
  try {
    const cookieStore = await cookies();
    const hasSession =
      Boolean(cookieStore.get("token")?.value) ||
      Boolean(cookieStore.get("refreshToken")?.value);
    const userResponse = hasSession ? await getCurrentUser() : null;
    currentUser = userResponse?.user || null;
    sessionPending = userResponse?.error === true;
  } catch {
    currentUser = null;
  }

  const isLoggedIn = Boolean(currentUser) || sessionPending;
  const settings = await settingsPromise;

  return (
    <html
      lang="fr"
      style={{ backgroundColor: "#ecedef", colorScheme: "light" }}
    >
      <body
        style={{ backgroundColor: "#ecedef" }}
        className={`${geistSans.variable} ${geistMono.variable} ${display.variable} antialiased`}
      >
        {/* iOS 26 : sans élément fixe et coloré tout en haut, Safari floute
            le haut de la page sous l'heure. Cette bande lui donne la couleur
            à afficher, sans rien peindre (voir globals.css). */}
        <div className="status-strip" aria-hidden="true" />
        <Analytics />
        <AuthProvider initialUser={currentUser} sessionPending={sessionPending}>
          <NotificationProvider>
            <Providers>
              <SiteSettingsProvider settings={settings}>
                <AppSplashScreen />
                <NavbarWrapper currentUser={isLoggedIn} />
                <AnnouncementBanner isLoggedIn={isLoggedIn} />

                <div
                  className={isLoggedIn ? styles.loginIsTrue : styles.container}
                >
                  <div className={styles.containerSaideBar}>
                    {isLoggedIn && <Sidebar visible={true} />}
                  </div>
                  {children}
                </div>
                <Footer currentUser={isLoggedIn} />
                <PwaInstallPrompt />
                <PushNotificationManager isLoggedIn={isLoggedIn} />
                <RealtimeNotifications userId={currentUser?.id ?? null} />
                <SignupCompletion />
                <CookieConsent hasMobileSidebar={isLoggedIn} />
              </SiteSettingsProvider>
            </Providers>
          </NotificationProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
