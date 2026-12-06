import { Suspense } from "react";
import { AppNav, AppNavView } from "@/components/app-nav";
import { PresenceBeat } from "@/components/presence/presence-beat";
import { ThemeSync } from "@/components/theme/theme-sync";
import { getMyAppearance } from "@/lib/data/profile";

// Coquille des pages connectées : statique (aucune lecture de session ici),
// donc affichée instantanément ; chaque page lit l'élève dans un <Suspense>.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <PresenceBeat />
      <Suspense fallback={null}>
        <AccountTheme />
      </Suspense>
      <Suspense fallback={<AppNavView pathname="" />}>
        <AppNav />
      </Suspense>
      <div className="pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</div>
    </div>
  );
}

/** Aligne l'appareil sur le thème et le mode du compte (lus à part : la coquille reste statique). */
async function AccountTheme() {
  const appearance = await getMyAppearance();
  return appearance ? <ThemeSync theme={appearance.theme} mode={appearance.mode} /> : null;
}
