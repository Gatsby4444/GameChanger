"use client";

import { useEffect } from "react";
import { Button, LinkButton } from "@/components/ui";

// Erreur inattendue dans une page connectée : jamais de message technique à
// l'écran ; le détail part dans la console (et les journaux Vercel côté serveur).
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[page]", error.digest ?? error.message);
  }, [error]);
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-3 px-5 pt-20 text-center">
      <h1 className="text-xl font-semibold">Oups, la page n&apos;a pas pu s&apos;afficher</h1>
      <p className="text-muted text-sm">Vérifie ta connexion internet, puis réessaie.</p>
      <div className="mt-2 flex gap-2">
        <Button onClick={reset}>Réessayer</Button>
        <LinkButton href="/" variant="secondary">
          Accueil
        </LinkButton>
      </div>
    </main>
  );
}
