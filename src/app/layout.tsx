import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { ServiceWorker } from "@/components/pwa/install";
import { APP_NAME } from "@/config/app";
import { DEFAULT_THEME, THEME_STATUS_COLORS, themeBootScript } from "@/lib/rules/themes";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: "Les notes de ta classe, fusionnées par l'IA, et ta classe qui bosse avec toi.",
  // Installée sur l'écran d'accueil d'un iPhone : plein écran, sans barre de Safari.
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Remplacée au démarrage par la couleur du thème de l'élève (themeBootScript).
  themeColor: THEME_STATUS_COLORS[DEFAULT_THEME],
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // data-theme est posé par le script avant le premier dessin : le serveur ne le
    // connaît pas (la coquille reste statique), d'où suppressHydrationWarning.
    <html lang="fr" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript() }} />
      </head>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
