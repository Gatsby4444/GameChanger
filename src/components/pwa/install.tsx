"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Button, Card } from "@/components/ui";
import { IconShare } from "@/components/icons";
import { APP_NAME } from "@/config/app";

// Installer l'app sur l'écran d'accueil (PWA). Une fois installée, elle s'ouvre en
// plein écran, sans barre de navigateur.
// - Android (Chrome, Edge, Samsung…) : le navigateur propose l'installation ; on
//   garde sa proposition pour l'afficher sur NOTRE bouton « Installer ».
// - iPhone : Apple ne permet aucun bouton d'installation ; on explique le geste
//   (Partager, puis « Sur l'écran d'accueil »).

type InstallPromptEvent = Event & { prompt: () => Promise<void> };

let deferredPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
  });
}

type Platform = "installed" | "android" | "ios" | "other";

function readPlatform(): Platform {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  const ua = navigator.userAgent;
  const ios =
    /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  if (ios) return "ios";
  if (deferredPrompt) return "android";
  return "other";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function usePlatform(): Platform {
  // Côté serveur : « installed », pour ne rien afficher avant l'hydratation.
  return useSyncExternalStore(subscribe, readPlatform, () => "installed");
}

const DISMISS_KEY = "vba.install.dismissedAt";
const DISMISS_DAYS = 14;

function readDismissed(): boolean {
  const at = Number(window.localStorage.getItem(DISMISS_KEY) ?? 0);
  return Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
}

/** Enregistre le service worker (page « Pas de connexion »), en production seulement. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
  }, []);
  return null;
}

async function installNow() {
  if (!deferredPrompt) return;
  const event = deferredPrompt;
  deferredPrompt = null;
  await event.prompt();
  notify();
}

/** Carte d'invitation (écran d'accueil), qu'on peut repousser de 14 jours. */
export function InstallCard() {
  const platform = usePlatform();
  const dismissed = useSyncExternalStore(subscribe, readDismissed, () => true);
  const [hidden, setHidden] = useState(false);
  if (hidden || dismissed || (platform !== "android" && platform !== "ios")) return null;

  const later = () => {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setHidden(true);
  };
  return (
    <Card className="flex flex-col gap-3 p-4">
      <InstallText platform={platform} />
      <div className="flex gap-2">
        {platform === "android" ? (
          <Button onClick={() => void installNow()}>Installer</Button>
        ) : null}
        <Button variant="ghost" onClick={later}>
          {platform === "ios" ? "Compris" : "Plus tard"}
        </Button>
      </div>
    </Card>
  );
}

/** Rubrique du profil : toujours disponible tant que l'app n'est pas installée. */
export function InstallSection() {
  const platform = usePlatform();
  if (platform === "installed") return null;
  return (
    <Card className="flex flex-col gap-3 p-4">
      <InstallText platform={platform} />
      {platform === "android" ? (
        <Button className="self-start" onClick={() => void installNow()}>
          Installer
        </Button>
      ) : null}
    </Card>
  );
}

function InstallText({ platform }: { platform: Platform }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="font-semibold">Installe {APP_NAME} sur ton téléphone</p>
      {platform === "ios" ? (
        <p className="text-muted text-sm">
          Elle s&apos;ouvrira en plein écran, comme une app. Touche{" "}
          <IconShare size={16} className="inline align-[-3px]" aria-label="Partager" /> Partager,
          puis « Sur l&apos;écran d&apos;accueil ».
        </p>
      ) : platform === "android" ? (
        <p className="text-muted text-sm">
          Elle s&apos;ouvrira en plein écran, comme une app, depuis son icône.
        </p>
      ) : (
        <p className="text-muted text-sm">
          Ouvre le menu de ton navigateur, puis « Installer l&apos;application » ou « Ajouter à
          l&apos;écran d&apos;accueil ».
        </p>
      )}
    </div>
  );
}
