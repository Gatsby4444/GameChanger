import type { MetadataRoute } from "next";
import { APP_NAME } from "@/config/app";

// Rend le site installable sur l'écran d'accueil (PWA) : une fois installé, il
// s'ouvre en plein écran, sans barre de navigateur (Android et iPhone).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: "Les notes de ta classe, fusionnées par l'IA, et ta classe qui bosse avec toi.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
