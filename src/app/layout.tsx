import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { ServiceWorker } from "@/components/pwa/install";
import { APP_NAME } from "@/config/app";
import { themeBootScript } from "@/lib/rules/themes";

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
  // Pas de themeColor ici : la balise est créée et tenue par themeBootScript seul.
  // Rendue par Next, elle était redessinée après chaque action serveur et
  // reprenait la couleur du Lagon clair (barre d'état fausse jusqu'au rechargement).
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // data-theme, data-mode et data-scheme sont posés par le script avant le premier
    // dessin : le serveur ne les connaît pas (la coquille reste statique), d'où
    // suppressHydrationWarning.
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
