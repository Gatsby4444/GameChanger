import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { ServiceWorker } from "@/components/pwa/install";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "VBA", template: "%s · VBA" },
  description: "Les notes de ta classe, fusionnées par l'IA, et ta classe qui bosse avec toi.",
  // Installée sur l'écran d'accueil d'un iPhone : plein écran, sans barre de Safari.
  appleWebApp: { capable: true, title: "VBA", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={inter.variable}>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
