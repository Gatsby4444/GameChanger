import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { EmptyState, PageSkeleton } from "@/components/ui";
import { ChannelPills } from "@/components/group/channel-nav";
import { requireReadyProfile } from "@/lib/data/gate";
import { getGroup, listChannels } from "@/lib/data/groups";

export default function GroupIndexPage({ params }: { params: Promise<{ groupId: string }> }) {
  return (
    <main className="page-enter px-4 pt-5 lg:pt-8">
      <Suspense fallback={<PageSkeleton />}>
        <GroupIndex params={params} />
      </Suspense>
    </main>
  );
}

/** Ouvrir une classe = ouvrir son premier salon. */
async function GroupIndex({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  await requireReadyProfile(`/g/${groupId}`);
  const group = await getGroup(groupId);
  if (!group) notFound();
  const channels = await listChannels(groupId);
  const first = channels[0];
  if (first) redirect(`/g/${groupId}/${first.id}`);
  return (
    <div className="flex flex-col gap-4">
      <ChannelPills groupId={groupId} channels={[]} />
      <EmptyState title="Aucun salon">
        Crée un premier salon (une matière) pour déposer des notes.
      </EmptyState>
    </div>
  );
}
