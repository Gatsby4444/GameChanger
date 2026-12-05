import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChannelsManager, GroupNameForm, MembersManager } from "@/components/group/settings";
import { RemoveMemberButton } from "@/components/group/invite-actions";
import { Card, LinkButton, Notice, PageSkeleton } from "@/components/ui";
import { IconChevronLeft } from "@/components/icons";
import { requireReadyProfile } from "@/lib/data/gate";
import { getGroup, listChannels, listMembers } from "@/lib/data/groups";

export const metadata: Metadata = { title: "Réglages de la classe" };

type Params = Promise<{ groupId: string }>;

export default function SettingsPage({ params }: { params: Params }) {
  return (
    <main className="max-w-2xl px-4 pt-5 pb-10 lg:px-0 lg:pt-8">
      <Suspense fallback={<PageSkeleton />}>
        <Settings params={params} />
      </Suspense>
    </main>
  );
}

async function Settings({ params }: { params: Params }) {
  const { groupId } = await params;
  const profile = await requireReadyProfile(`/g/${groupId}/reglages`);
  const group = await getGroup(groupId);
  if (!group) notFound();
  const [members, channels] = await Promise.all([listMembers(groupId), listChannels(groupId)]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href={`/g/${groupId}`}
          className="text-muted -ml-1 inline-flex min-h-11 items-center gap-1 text-sm"
        >
          <IconChevronLeft size={18} />
          {group.name}
        </Link>
        <h1 className="text-[22px] font-semibold tracking-tight">Réglages de la classe</h1>
        <p className="text-muted mt-1 text-sm">{group.establishment}</p>
      </div>

      {!group.isAdmin ? (
        <Notice tone="info">
          Seuls les admins de la classe peuvent modifier ces réglages. Demande à un admin de te
          nommer si besoin.
        </Notice>
      ) : (
        <>
          <Card className="p-4">
            <GroupNameForm groupId={groupId} name={group.name} />
          </Card>

          <section className="flex flex-col gap-2">
            <h2 className="font-semibold">
              Membres <span className="text-muted font-normal">({members.length})</span>
            </h2>
            <p className="text-muted text-sm">La classe garde toujours au moins un admin.</p>
            <MembersManager
              groupId={groupId}
              meId={profile.id}
              members={members.map((member) => ({
                userId: member.userId,
                firstName: member.firstName,
                role: member.role,
              }))}
            />
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="font-semibold">Salons</h2>
            <ChannelsManager groupId={groupId} channels={channels} />
          </section>
        </>
      )}

      <section className="flex flex-col gap-2">
        <LinkButton href={`/g/${groupId}/inviter`} variant="secondary" size="lg">
          Inviter des élèves
        </LinkButton>
        <div className="flex justify-center">
          <RemoveMemberButton
            groupId={groupId}
            userId={profile.id}
            label="Quitter la classe"
            redirectTo="/groupes"
          />
        </div>
      </section>
    </div>
  );
}
