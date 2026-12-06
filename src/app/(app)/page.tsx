import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { FriendsScreen, FriendsTrigger, IncomingRequest } from "@/components/home/friends";
import { ActivitySeen } from "@/components/home/activity-seen";
import { InstallCard } from "@/components/pwa/install";
import { LinkPendingDot } from "@/components/link-pending";
import { Avatar, Card, LinkButton, PageSkeleton } from "@/components/ui";
import { IconBook, IconChat, IconChevronRight, IconFocus, IconUserPlus } from "@/components/icons";
import { requireReadyProfile } from "@/lib/data/gate";
import { listMyGroups } from "@/lib/data/groups";
import {
  listClassActivity,
  listMyFriends,
  listPeopleInFocus,
  listPeopleOnline,
  type ActivityItem,
  type PersonInFocus,
} from "@/lib/data/social";
import { formatDuration, formatRelative } from "@/lib/rules/time";
import { listMyActivity, type ActivityEntry } from "@/lib/data/comments";
import { getClassDecor, getClassProgress, getMyFlows } from "@/lib/data/flows";
import { HomeTabs } from "@/components/home/home-tabs";
import { HomeHeader } from "@/components/home/home-header";
import { FlowsHome } from "@/components/flows/flows-home";
import { FlameArt } from "@/components/flows/item-art";
import { activitySentence } from "@/lib/rules/comments";

export const metadata: Metadata = { title: "Accueil" };

/** Rafraîchissement des connectés et des élèves en focus tant que la page est ouverte. */
const REFRESH_MS = 30_000;

export default function HomePage() {
  return (
    <main className="page-enter mx-auto w-full max-w-xl px-4 pt-5 pb-8 lg:pt-10">
      <Suspense fallback={<PageSkeleton />}>
        <Home />
      </Suspense>
    </main>
  );
}

async function Home() {
  const profile = await requireReadyProfile("/");
  const [flows, groups, friends, inFocus, online, activity, mine] = await Promise.all([
    getMyFlows(),
    listMyGroups(),
    listMyFriends(),
    listPeopleInFocus(),
    listPeopleOnline(),
    listClassActivity(30),
    listMyActivity(20),
  ]);
  const classes = await Promise.all(
    groups.map(async (group) => ({
      groupId: group.id,
      name: group.name,
      progress: await getClassProgress(group.id),
      decor: await getClassDecor(group.id),
    })),
  );
  const now = new Date();
  const incoming = friends.filter((friend) => friend.status === "incoming");
  const friendCount = friends.filter((friend) => friend.status === "friend").length;

  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh active intervalMs={REFRESH_MS} />
      <FriendsScreen myHandle={profile.handle} friends={friends} />

      <HomeTabs
        header={
          <HomeHeader
            firstName={profile.firstName}
            online={online}
            chips={
              <>
                <span
                  className="bg-bg text-accent inline-flex min-h-10 items-center gap-1 rounded-full px-3 text-[15px] font-extrabold"
                  aria-label={`Série : ${flows.progress.streak} jours`}
                >
                  <FlameArt
                    item={flows.progress.flameItem}
                    size={18}
                    dim={!flows.progress.todayActive}
                  />
                  {flows.progress.streak}
                </span>
                <span className="bg-accent text-on-accent inline-flex min-h-10 items-center rounded-full px-3 text-[15px] font-extrabold">
                  Niv. {flows.progress.level}
                </span>
              </>
            }
          />
        }
        flows={<FlowsHome flows={flows} classes={classes} />}
        infos={
          <>
            <ActivitySeen hasUnread={mine.some((entry) => !entry.isRead)} />

            {groups.length === 0 ? (
              <Card className="flex flex-col gap-3 p-4">
                <p className="font-semibold">Rejoins ta classe</p>
                <LinkButton href="/join" className="self-start">
                  Rejoindre ou créer ma classe
                </LinkButton>
              </Card>
            ) : null}

            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold">Amis</h2>
                <FriendsTrigger className="border-line hover:bg-surface inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium">
                  <IconUserPlus size={18} />
                  {friendCount === 0
                    ? "Ajouter des amis"
                    : `${friendCount} ami${friendCount > 1 ? "s" : ""}`}
                </FriendsTrigger>
              </div>
              {incoming.length > 0 ? (
                <Card className="flex flex-col gap-3 p-3.5">
                  {incoming.map((friend) => (
                    <IncomingRequest key={friend.userId} friend={friend} />
                  ))}
                </Card>
              ) : null}
            </section>

            <section className="bg-accent text-on-accent flex flex-col gap-3 rounded-[22px] p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold">Focus</h2>
                <LinkButton href="/focus" size="sm" variant="accent" squircle className="focus-cta">
                  <IconFocus size={18} />
                  Lancer mon focus
                </LinkButton>
              </div>
              {inFocus.length > 0 ? (
                <ul className="-mx-4 flex [scrollbar-width:none] gap-3 overflow-x-auto px-4 pb-1">
                  {inFocus.map((person) => (
                    <FocusPerson key={person.userId} person={person} now={now} />
                  ))}
                </ul>
              ) : null}
            </section>

            {/* Rien à montrer : pas de section du tout (ni titre, ni phrase). */}
            {mine.length > 0 ? (
              <section className="flex flex-col gap-1">
                <h2 className="mb-2 text-lg font-extrabold">Activité</h2>
                {mine.map((entry) => (
                  <MyActivityRow key={entry.id} entry={entry} now={now} />
                ))}
              </section>
            ) : null}

            {activity.length > 0 ? (
              <section className="flex flex-col gap-1">
                <h2 className="mb-2 text-lg font-extrabold">Du nouveau dans tes classes</h2>
                {activity.map((item, index) => (
                  <ActivityRow key={index} item={item} now={now} />
                ))}
              </section>
            ) : null}

            <InstallCard />
          </>
        }
      />
    </div>
  );
}

function FocusPerson({ person, now }: { person: PersonInFocus; now: Date }) {
  const seconds = Math.max(0, (now.getTime() - Date.parse(person.startedAt)) / 1000);
  return (
    <li className="flex w-24 shrink-0 flex-col items-center gap-1.5 text-center">
      <Avatar name={person.firstName} src={person.avatarUrl} size={56} online />
      <p className="w-full truncate text-[13px] font-medium">{person.firstName}</p>
      <p className="w-full truncate text-[12px] opacity-80">
        {person.channelName ?? (person.isFriend ? "Ami" : "Focus")} · {formatDuration(seconds)}
      </p>
    </li>
  );
}

function activityText(item: ActivityItem): { lead: string; detail: string | null } {
  switch (item.kind) {
    case "note":
      return {
        lead: `${item.actorName ?? "Quelqu'un"} a ajouté une fiche`,
        detail: item.title,
      };
    case "course":
      return { lead: "Le cours IA est prêt", detail: null };
    case "question":
      return {
        lead: item.actorName ? `${item.actorName} a posé une question` : "Nouvelle question",
        detail: item.title,
      };
  }
}

function ActivityRow({ item, now }: { item: ActivityItem; now: Date }) {
  const { lead, detail } = activityText(item);
  const Icon = item.kind === "course" ? IconBook : IconChat;
  return (
    <Link
      href={`/g/${item.groupId}/${item.channelId}/s/${item.sessionId}`}
      className="hover:bg-surface -mx-2 flex min-h-14 items-center gap-3 rounded-lg px-2 py-2"
    >
      {item.actorName ? (
        <Avatar name={item.actorName} src={item.actorAvatarUrl} size={40} />
      ) : (
        <span className="bg-vivid-soft text-on-vivid-soft flex size-10 shrink-0 items-center justify-center rounded-[12px]">
          <Icon size={18} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] leading-snug">
          <span className="font-medium">{lead}</span>
          {detail ? <span className="text-muted"> · {detail}</span> : null}
        </span>
        <span className="text-muted block truncate text-[12px]">
          {item.sessionTitle} · {item.channelName} · {formatRelative(new Date(item.createdAt), now)}
        </span>
      </span>
      <LinkPendingDot />
      <IconChevronRight size={16} className="text-subtle shrink-0" />
    </Link>
  );
}

/** Une ligne de l'Activité : ouvre la fiche et ses commentaires. */
function MyActivityRow({ entry, now }: { entry: ActivityEntry; now: Date }) {
  const { actor, action } = activitySentence(entry.kind, {
    name: entry.actorName,
    anonymous: entry.actorAnonymous,
  });
  return (
    <Link
      href={`/g/${entry.groupId}/${entry.channelId}?vue=fiche&id=${entry.noteId}`}
      className="hover:bg-surface -mx-2 flex min-h-14 items-center gap-3 rounded-lg px-2 py-2"
    >
      <Avatar
        name={entry.actorAnonymous ? "?" : (entry.actorName ?? "?")}
        src={entry.actorAvatarUrl}
        size={40}
      />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] leading-snug">
          <span className="font-medium">{actor}</span> {action}
        </span>
        <span className="text-muted block truncate text-[12px]">
          « {entry.excerpt} » · {entry.sessionTitle} ·{" "}
          {formatRelative(new Date(entry.createdAt), now)}
        </span>
      </span>
      {entry.isRead ? null : (
        <span aria-label="Non lu" className="bg-reward size-2.5 shrink-0 rounded-full" />
      )}
      <LinkPendingDot />
    </Link>
  );
}
