import { Suspense } from "react";
import { AppNav, AppNavView } from "@/components/app-nav";

// Coquille des pages connectées : statique (aucune lecture de session ici),
// donc affichée instantanément ; chaque page lit l'élève dans un <Suspense>.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <Suspense fallback={<AppNavView pathname="" />}>
        <AppNav />
      </Suspense>
      <div className="pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</div>
    </div>
  );
}
