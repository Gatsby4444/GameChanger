"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconFocus, IconGroups, IconHome, IconUser } from "./icons";
import { cx } from "./ui";
import { LinkPendingDot } from "./link-pending";
import { useUnreadActivity } from "@/lib/activity/unread";
import { useKeyboardOpen } from "./overlay";
import { SquircleShape } from "./shape/squircle";
import { ModeToggle } from "./theme/mode-toggle";
import { APP_NAME, MASCOT_SRC } from "@/config/app";

const TABS = [
  {
    href: "/",
    label: "Accueil",
    icon: IconHome,
    match: (path: string) => path === "/" || path.startsWith("/ami"),
  },
  {
    href: "/focus",
    label: "Focus",
    icon: IconFocus,
    match: (path: string) => path.startsWith("/focus"),
  },
  {
    href: "/groupes",
    label: "Groupes",
    icon: IconGroups,
    match: (path: string) =>
      path.startsWith("/groupes") || path.startsWith("/g/") || path.startsWith("/join"),
  },
  {
    href: "/profil",
    label: "Profil",
    icon: IconUser,
    match: (path: string) => path.startsWith("/profil"),
  },
];

/** Onglet actif selon l'adresse ; la coquille statique s'affiche avant (sans onglet actif). */
export function AppNav() {
  const pathname = usePathname();
  const unread = useUnreadActivity(pathname);
  // Clavier ouvert : la barre du bas s'efface (sinon elle se pose sur la saisie).
  const keyboard = useKeyboardOpen();
  return <AppNavView pathname={pathname} homeBadge={unread > 0} hideBottom={keyboard} />;
}

/** Mobile : barre d'onglets fixée en bas. Desktop : barre en haut. */
export function AppNavView({
  pathname,
  homeBadge = false,
  hideBottom = false,
}: {
  pathname: string;
  /** Clavier ouvert sur téléphone : pas de barre en bas. */
  hideBottom?: boolean;
  /** Point bleu sur l'onglet Accueil : de l'Activité non lue. */
  homeBadge?: boolean;
}) {
  return (
    <>
      <header className="border-line bg-bg/95 sticky top-0 z-30 hidden border-b backdrop-blur lg:block">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-8 px-6">
          <Link href="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
            {/* eslint-disable-next-line @next/next/no-img-element -- image fixe déjà à la bonne taille */}
            <img src={MASCOT_SRC[128]} alt="" width={32} height={32} className="size-8" />
            {APP_NAME}
          </Link>
          <nav className="flex gap-2" aria-label="Navigation principale">
            {TABS.map((tab) => {
              const active = tab.match(pathname);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "group nav-tab relative isolate flex min-h-11 items-center gap-2 px-4 text-[15px] transition-[color,transform] duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95",
                    active ? "text-on-vivid font-semibold" : "text-muted hover:text-ink",
                  )}
                >
                  {/* Contour en squircle (coins continus) ; rempli quand l'onglet est actif. */}
                  <SquircleShape
                    radius={14}
                    stroke={1.5}
                    className={
                      active
                        ? "fill-vivid stroke-vivid"
                        : "stroke-line group-hover:fill-surface fill-transparent group-hover:stroke-[var(--color-subtle)]"
                    }
                  />
                  <tab.icon size={18} className={active ? "nav-icon-pop" : undefined} />
                  {tab.label}
                  {tab.href === "/" && homeBadge ? (
                    <span
                      aria-label="Nouvelle activité"
                      className="bg-reward size-2 rounded-full"
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>
          <ModeToggle className="ml-auto" />
        </div>
      </header>

      <nav
        aria-label="Navigation principale"
        hidden={hideBottom}
        className="border-line bg-bg/95 fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4">
          {TABS.map((tab) => {
            const active = tab.match(pathname);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative flex min-h-16 flex-col items-center justify-center gap-1 text-[11px]",
                  active ? "text-ink font-bold" : "text-subtle font-medium",
                )}
              >
                {/* Onglet actif : l'icône posée sur une pastille de la couleur vive. */}
                <span
                  className={cx(
                    "flex h-8 w-14 items-center justify-center rounded-full transition-[background-color,transform] duration-300",
                    active && "bg-vivid text-on-vivid",
                  )}
                >
                  <tab.icon size={22} className={active ? "nav-icon-pop" : undefined} />
                </span>
                {tab.label}
                {tab.href === "/" && homeBadge ? (
                  <span
                    aria-label="Nouvelle activité"
                    className="bg-reward border-bg absolute top-1.5 left-[calc(50%+0.75rem)] size-3 rounded-full border-2"
                  />
                ) : null}
                <LinkPendingDot className="absolute top-1.5 right-[calc(50%-1.75rem)]" />
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
