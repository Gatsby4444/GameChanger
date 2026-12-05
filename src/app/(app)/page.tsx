import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { FriendsScreen, FriendsTrigger, IncomingRequest } from "@/components/home/friends";
import { InstallCard } from "@/components/pwa/install";
import { LinkPendingDot } from "@/components/link-pending";
import { Avatar, Card, LinkButton, PageSkeleton } from "@/components/ui";
import { IconBook, IconChat, IconChevronRight, IconStar, IconUserPlus } from "@/components/icons";
import { requireReadyProfile } from "@/lib/data/gate";
import { getMyPointsTotal } from "@/lib/data/profile";
import { listMyGroups } from "@/lib/data/groups";
import {
  listClassActivity,
  listMyFriends,
  listPeopleInFocus,
  type ActivityItem,
  type PersonInFocus,
} from "@/lib/data/social";
import { formatDuration, formatRelative } from "@/lib/rules/time";

export const metadata: Metadata = { title: "Accueil" };

/** Rafraîchissement de « en focus maintenant » tant que la page est ouverte. */
const REFRESH_MS = 30_000;

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 pt-5 pb-8 lg:pt-10">
      <Suspense fallback={<PageSkeleton />}>
        <Home />
      </Suspense>
    </main>
  );
}

async function Home() {
  const profile = await requireReadyProfile("/");
  const [points, groups, friends, inFocus, activity] = await Promise.all([
    getMyPointsTotal(),
    listMyGroups(),
    listMyFriends(),
    listPeopleInFocus(),
    listClassActivity(30),
  ]);
  const now = new Date();
  const incoming = friends.filter((friend) => friend.status === "incoming");
  const friendCount = friends.filter((friend) => friend.status === "friend").length;

  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh active intervalMs={REFRESH_MS} />
      <FriendsScreen myHandle={profile.handle} friends={friends} />

      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-muted text-sm">Salut {profile.firstName}</p>
          <h1 className="text-[22px] font-semibold tracking-tight">Accueil</h1>
        </div>
        <span className="bg-accent-soft text-accent inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-semibold">
          <IconStar size={18} />
          {points} pts
        </span>
      </div>

      {groups.length === 0 ? (
        <Card className="flex flex-col gap-3 p-4">
          <p className="font-semibold">Rejoins ta classe</p>
          <p className="text-muted text-sm">
            Les notes de ta classe, le cours fusionné par l&apos;IA et ta classe qui bosse avec toi.
          </p>
          <LinkButton href="/join" className="self-start">
            Rejoindre ou créer ma classe
          </LinkButton>
        </Card>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">En focus maintenant</h2>
          <LinkButton href="/focus" size="sm" variant="secondary">
            Lancer mon focus
          </LinkButton>
        </div>
        {inFocus.length === 0 ? (
          <p className="text-muted text-sm">
            Personne en focus pour l&apos;instant. Lance le tien : ta classe et tes amis te verront.
          </p>
        ) : (
          <ul className="-mx-4 flex [scrollbar-width:none] gap-3 overflow-x-auto px-4 pb-1">
            {inFocus.map((person) => (
              <FocusPerson key={person.userId} person={person} now={now} />
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Amis</h2>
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

      <section className="flex flex-col gap-1">
        <h2 className="mb-2 font-semibold">Du nouveau dans tes classes</h2>
        {activity.length === 0 ? (
          <p className="text-muted text-sm">Rien de neuf pour l&apos;instant.</p>
        ) : (
          activity.map((item, index) => <ActivityRow key={index} item={item} now={now} />)
        )}
      </section>

      <InstallCard />
    </div>
  );
}

function FocusPerson({ person, now }: { person: PersonInFocus; now: Date }) {
  const seconds = Math.max(0, (now.getTime() - Date.parse(person.startedAt)) / 1000);
  return (
    <li className="flex w-24 shrink-0 flex-col items-center gap-1.5 text-center">
      <Avatar name={person.firstName} src={person.avatarUrl} size={56} online />
      <p className="w-full truncate text-[13px] font-medium">{person.firstName}</p>
      <p className="text-muted w-full truncate text-[12px]">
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
        <span className="bg-surface-2 text-muted flex size-10 shrink-0 items-center justify-center rounded-full">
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
