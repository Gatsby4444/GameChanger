import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ChannelBrowser } from "@/components/group/channel-browser";
import { PageSkeleton } from "@/components/ui";
import { requireReadyProfile } from "@/lib/data/gate";
import { getGroup, listChannels } from "@/lib/data/groups";
import { listGroupSessions } from "@/lib/data/notes";
import { listChannelStatus } from "@/lib/data/chat";
import { getClassDecor } from "@/lib/data/flows";
import { dayInTimeZone } from "@/lib/rules/time";
import { APP_TIME_ZONE } from "@/config/app";

type Params = Promise<{ groupId: string; channelId: string }>;

export default function ChannelPage({ params }: { params: Params }) {
  return (
    <main className="page-enter px-4 pt-5 pb-32 lg:px-0 lg:pt-8 lg:pb-10">
      <Suspense fallback={<PageSkeleton />}>
        <Channel params={params} />
      </Suspense>
    </main>
  );
}

async function Channel({ params }: { params: Params }) {
  const { groupId, channelId } = await params;
  await requireReadyProfile(`/g/${groupId}/${channelId}`);
  const [group, channels] = await Promise.all([getGroup(groupId), listChannels(groupId)]);
  if (!group || !channels.some((item) => item.id === channelId)) notFound();
  // Toutes les matières d'un coup : passer de l'une à l'autre ne recharge rien.
  const [sessions, statuses, decor] = await Promise.all([
    listGroupSessions(groupId),
    listChannelStatus(groupId),
    getClassDecor(groupId),
  ]);

  return (
    <ChannelBrowser
      groupId={groupId}
      groupName={group.name}
      channels={channels.map((item) => ({ id: item.id, name: item.name }))}
      sessions={sessions}
      statuses={statuses}
      decor={decor}
      initialChannelId={channelId}
      today={dayInTimeZone(new Date(), APP_TIME_ZONE)}
      now={new Date().toISOString()}
    />
  );
}
