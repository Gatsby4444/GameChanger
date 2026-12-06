import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { FocusPanel, type FocusGroup } from "@/components/focus/focus-panel";
import { PageSkeleton } from "@/components/ui";
import { requireReadyProfile } from "@/lib/data/gate";
import { getMyPointsTotal } from "@/lib/data/profile";
import { getGroupFocusToday, listChannels, listMyGroups } from "@/lib/data/groups";
import { getOpenFocusSession } from "@/lib/data/focus";
import { IconStar } from "@/components/icons";
import { FOCUS } from "@/config/app";
import { signAvatar } from "@/lib/data/avatars";

export const metadata: Metadata = { title: "Focus" };

export default function FocusPage() {
  return (
    <main className="page-enter stagger mx-auto w-full max-w-xl px-4 pt-5 pb-8 lg:pt-10">
      <Suspense fallback={<PageSkeleton />}>
        <Focus />
      </Suspense>
    </main>
  );
}

async function Focus() {
  const profile = await requireReadyProfile("/focus");
  const groups = await listMyGroups();
  if (groups.length === 0) redirect("/join");

  const [points, openSession, focusGroups, avatarUrl] = await Promise.all([
    getMyPointsTotal(),
    getOpenFocusSession(),
    Promise.all(
      groups.map(async (group): Promise<FocusGroup> => {
        const [channels, todaySeconds] = await Promise.all([
          listChannels(group.id),
          getGroupFocusToday(group.id),
        ]);
        return {
          id: group.id,
          name: group.name,
          todaySeconds,
          channels: channels.map((channel) => ({ id: channel.id, name: channel.name })),
        };
      }),
    ),
    signAvatar(profile.avatarPath),
  ]);

  // Une session ouverte se reprend seulement si son dernier heartbeat est récent
  // (sinon l'élève a quitté la page plus d'1 min : elle sera close).
  const resumable =
    openSession !== null &&
    new Date().getTime() - Date.parse(openSession.lastHeartbeatAt) <=
      FOCUS.awayLimitMs + FOCUS.heartbeatMs;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-muted text-sm">Salut {profile.firstName}</p>
          <h1 className="text-[22px] font-semibold tracking-tight">Mode focus</h1>
        </div>
        <span className="bg-accent-soft text-accent inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-semibold">
          <IconStar size={18} />
          {points} XP
        </span>
      </div>
      <FocusPanel
        me={{
          id: profile.id,
          firstName: profile.firstName ?? "",
          visibility: profile.focusVisibility,
          avatarUrl,
        }}
        groups={focusGroups}
        openSession={openSession}
        resumable={resumable}
      />
    </div>
  );
}
