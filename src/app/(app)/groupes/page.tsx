import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge, EmptyState, LinkButton, PageSkeleton, PageTitle } from "@/components/ui";
import { IconChevronRight, IconPlus } from "@/components/icons";
import { requireReadyProfile } from "@/lib/data/gate";
import { listMyGroups } from "@/lib/data/groups";

export const metadata: Metadata = { title: "Mes groupes" };

export default function GroupsPage() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 pt-5 pb-8 lg:pt-10">
      <Suspense fallback={<PageSkeleton />}>
        <Groups />
      </Suspense>
    </main>
  );
}

async function Groups() {
  await requireReadyProfile("/groupes");
  const groups = await listMyGroups();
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
        <ul className="divide-line border-line flex flex-col divide-y rounded-lg border">
          {groups.map((group) => (
            <li key={group.id}>
              <Link
                href={`/g/${group.id}`}
                className="hover:bg-surface flex min-h-16 items-center gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{group.name}</p>
                  <p className="text-muted truncate text-sm">{group.establishment}</p>
                </div>
                {group.role === "admin" ? <Badge>Admin</Badge> : null}
                <IconChevronRight className="text-subtle shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
