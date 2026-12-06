import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageSkeleton } from "@/components/ui";
import { IconChevronLeft } from "@/components/icons";
import { requireReadyProfile } from "@/lib/data/gate";
import { getGroup, getTopContributors } from "@/lib/data/groups";
import { getClassFlows, listMyItems } from "@/lib/data/flows";
import { ClassLevelAndQuest, ClassRewards } from "@/components/flows/class-flows";
import { FlameArt, FrameRing, classDecorStyle } from "@/components/flows/item-art";
import { Avatar } from "@/components/ui";

export const metadata: Metadata = { title: "Flows de la classe" };

// Flows d'une classe (maquette, écran 5) : bannière débloquée, niveau de la
// classe, quête de la semaine, chemin des récompenses, top contributeurs et
// flammes de la classe. Accès : nom de la classe en haut d'une matière, onglet
// Groupes, Accueil › Flows.

type Params = Promise<{ groupId: string }>;

export default function ClassFlowsPage({ params }: { params: Params }) {
  return (
    <main className="page-enter pb-24 lg:pt-8 lg:pb-10">
      <Suspense fallback={<PageSkeleton />}>
        <ClassFlows params={params} />
      </Suspense>
    </main>
  );
}

const MEDALS = ["#ffd23f", "#c0c7d1", "#d08a4a"];

async function ClassFlows({ params }: { params: Params }) {
  const { groupId } = await params;
  await requireReadyProfile(`/g/${groupId}/flows`);
  const group = await getGroup(groupId);
  if (!group) notFound();
  const [flows, top, catalog] = await Promise.all([
    getClassFlows(groupId),
    getTopContributors(groupId),
    listMyItems(),
  ]);

  return (
    <div className="flex max-w-3xl flex-col">
      <header
        className="flex min-h-36 flex-col justify-between px-4 pt-3 pb-4 text-white lg:rounded-[18px]"
        style={classDecorStyle(flows.decor)}
      >
        <Link
          href={`/g/${groupId}`}
          className="-ml-2 inline-flex min-h-11 items-center gap-1 self-start rounded-full px-2 text-[14px] font-medium text-white/90"
        >
          <IconChevronLeft size={18} />
          Les matières
        </Link>
        <div>
          <p className="text-[12px] font-semibold tracking-[0.06em] text-white/75">
            FLOWS DE LA CLASSE
          </p>
          <h1 className="text-[24px] leading-tight font-extrabold break-words">{group.name}</h1>
        </div>
      </header>

      <div className="flex flex-col gap-5 px-4 pt-4 lg:px-0">
        {flows.progress ? (
          <ClassLevelAndQuest groupId={groupId} progress={flows.progress} catalog={catalog} />
        ) : null}

        <section>
          <h2 className="mb-2 font-semibold">Récompenses de la classe</h2>
          <ClassRewards rewards={flows.rewards} />
        </section>

        {top.length > 0 ? (
          <section>
            <h2 className="mb-3 font-semibold">Top contributeurs · 30 jours</h2>
            <ol className="grid grid-cols-3 gap-2 text-center">
              {top.map((person, index) => (
                <li key={person.userId} className="flex flex-col items-center">
                  <span
                    className="rounded-full p-[3px]"
                    style={{ background: MEDALS[index] ?? "#e6e6e3" }}
                  >
                    <span className="bg-bg block rounded-full p-[2px]">
                      <Avatar name={person.firstName} size={46} />
                    </span>
                  </span>
                  <span className="mt-1 text-[13px] font-bold">
                    {person.rank}. {person.firstName}
                  </span>
                  <span className="text-muted text-[12px] tabular-nums">{person.points} XP</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        <section>
          <h2 className="mb-2 font-semibold">Les flammes de la classe</h2>
          {flows.streaks.length === 0 ? (
            <p className="text-muted text-sm">
              Personne n&apos;a encore de série. 10 min de focus ou une fiche lisible lancent la
              tienne.
            </p>
          ) : (
            <ul className="flex flex-col">
              {flows.streaks.map((person) => (
                <li key={person.userId} className="flex min-h-14 items-center gap-3">
                  <FrameRing item={person.frameItem} size={36}>
                    <Avatar name={person.firstName ?? "?"} src={person.avatarUrl} size={36} />
                  </FrameRing>
                  <span className="min-w-0 flex-1 truncate text-[15px] font-medium">
                    {person.firstName ?? "Un élève"}
                  </span>
                  <span className="text-streak-strong inline-flex items-center gap-1 text-[15px] font-extrabold">
                    <FlameArt item={person.flameItem} size={20} />
                    {person.streak}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
