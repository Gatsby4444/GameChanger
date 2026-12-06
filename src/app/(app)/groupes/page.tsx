import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge, EmptyState, LinkButton, PageSkeleton, PageTitle } from "@/components/ui";
import { IconChevronRight, IconPlus } from "@/components/icons";
import { requireReadyProfile } from "@/lib/data/gate";
import { listMyGroups } from "@/lib/data/groups";
import { getClassDecor, getClassProgress } from "@/lib/data/flows";
import { levelFraction } from "@/lib/rules/flows";
import { classDecorStyle } from "@/components/flows/item-art";

export const metadata: Metadata = { title: "Mes groupes" };

export default function GroupsPage() {
  return (
    <main className="page-enter stagger mx-auto w-full max-w-xl px-4 pt-5 pb-8 lg:pt-10">
      <Suspense fallback={<PageSkeleton />}>
        <Groups />
      </Suspense>
    </main>
  );
}

async function Groups() {
  await requireReadyProfile("/groupes");
  const groups = await listMyGroups();
  const flows = await Promise.all(
    groups.map(async (group) => ({
      progress: await getClassProgress(group.id),
      decor: await getClassDecor(group.id),
    })),
  );
  return (
    <div className="flex flex-col gap-5">
      <PageTitle
        title="Mes groupes"
        action={
          <LinkButton href="/join" variant="secondary" size="sm">
            <IconPlus size={18} />
            Rejoindre
          </LinkButton>
        }
      />
      {groups.length === 0 ? (
        <EmptyState
          title="Tu n'as pas encore de classe"
          action={
            <LinkButton href="/join" size="lg">
              Rejoindre ou créer ma classe
            </LinkButton>
          }
        >
          Rejoins ta classe avec le lien ou le code reçu, ou crée-la en 30 secondes.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {groups.map((group, index) => {
            const progress = flows[index]?.progress ?? null;
            const decor = flows[index]?.decor;
            return (
              <li key={group.id} className="border-line overflow-hidden rounded-[16px] border">
                {/* Bannière débloquée par la classe (Flows). */}
                <div className="h-3" style={decor ? classDecorStyle(decor) : undefined} />
                <Link
                  href={`/g/${group.id}`}
                  className="hover:bg-surface flex min-h-16 items-center gap-3 px-4 pt-3 pb-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{group.name}</p>
                    <p className="text-muted truncate text-sm">{group.establishment}</p>
                  </div>
                  {group.role === "admin" ? <Badge>Admin</Badge> : null}
                  <IconChevronRight className="text-subtle shrink-0" />
                </Link>
                {progress ? (
                  <Link
                    href={`/g/${group.id}/flows`}
                    className="hover:bg-surface flex min-h-12 items-center gap-3 px-4 pb-3"
                  >
                    <span className="bg-reward text-on-reward rounded-full px-2.5 py-0.5 text-[12px] font-bold">
                      Niv. {progress.level}
                    </span>
                    <span className="bg-surface-2 h-2 flex-1 overflow-hidden rounded-full">
                      <span
                        className="bg-reward block h-full rounded-full"
                        style={{
                          width: `${Math.round(levelFraction(progress.xp, progress.levelStart, progress.levelNext) * 100)}%`,
                        }}
                      />
                    </span>
                    <span className="text-accent text-[13px] font-semibold">Flows</span>
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
