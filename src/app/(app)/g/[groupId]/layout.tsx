import { Suspense } from "react";
import Link from "next/link";
import { ChannelSidebar } from "@/components/group/channel-nav";
import { Skeleton } from "@/components/ui";
import { getGroup, listChannels } from "@/lib/data/groups";

// Desktop : salons à gauche, contenu au centre (le panneau IA est à droite
// dans la page de séance). Mobile : une colonne, salons en pastilles.
export default function GroupLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ groupId: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-[1400px] lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6 lg:px-6">
      <aside className="border-line hidden border-r py-8 pr-4 lg:block">
        <Suspense fallback={<Skeleton className="h-40 w-full" />}>
          <Sidebar params={params} />
        </Suspense>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

async function Sidebar({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  const group = await getGroup(groupId);
  if (!group) return null;
  const channels = await listChannels(groupId);
  return (
    <div className="sticky top-22 flex flex-col gap-4">
      <div className="px-3">
        <p className="truncate font-semibold">{group.name}</p>
        <p className="text-muted truncate text-[13px]">{group.establishment}</p>
        <div className="mt-2 flex gap-4">
          <Link
            href={`/g/${groupId}/inviter`}
            className="text-accent inline-flex min-h-11 items-center text-sm font-medium"
          >
            Inviter
          </Link>
          <Link
            href={`/g/${groupId}/reglages`}
            className="text-accent inline-flex min-h-11 items-center text-sm font-medium"
          >
            Réglages
          </Link>
        </div>
      </div>
      <ChannelSidebar groupId={groupId} channels={channels} />
    </div>
  );
}
