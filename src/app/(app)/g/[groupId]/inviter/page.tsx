import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import {
  CopyLinkButton,
  RegenerateInviteButton,
  RemoveMemberButton,
} from "@/components/group/invite-actions";
import { Avatar, Badge, Card, Notice, PageSkeleton } from "@/components/ui";
import { IconChevronLeft } from "@/components/icons";
import { requireReadyProfile } from "@/lib/data/gate";
import { getGroup, getTopContributors, listMembers } from "@/lib/data/groups";
import { formatInviteCode } from "@/lib/rules/invite-code";
import { publicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Inviter" };

type Params = Promise<{ groupId: string }>;
type Search = Promise<{ nouvelle?: string }>;

export default function InvitePage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Search;
}) {
  return (
    <main className="max-w-2xl px-4 pt-5 pb-10 lg:px-0 lg:pt-8">
      <Suspense fallback={<PageSkeleton />}>
        <Invite params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Invite({ params, searchParams }: { params: Params; searchParams: Search }) {
  const [{ groupId }, { nouvelle }] = await Promise.all([params, searchParams]);
  const profile = await requireReadyProfile(`/g/${groupId}/inviter`);
  const group = await getGroup(groupId);
  if (!group) notFound();
  const [members, top] = await Promise.all([listMembers(groupId), getTopContributors(groupId)]);
  const inviteUrl = new URL(`/j/${group.inviteToken}`, publicEnv().NEXT_PUBLIC_SITE_URL).toString();
  const qrSvg = await QRCode.toString(inviteUrl, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#111111", light: "#ffffff" },
  });
  const topIds = new Set(top.map((entry) => entry.userId));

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
        <h1 className="text-[22px] font-semibold tracking-tight">
          {nouvelle ? "Ta classe est créée" : "Inviter ta classe"}
        </h1>
        <p className="text-muted mt-1 text-sm">{group.establishment}</p>
      </div>

      {nouvelle ? (
        <Notice tone="success">
          Poste ce lien dans la conv de classe : chacun rejoint en un geste, et plus vous êtes, plus
          le cours IA est complet.
        </Notice>
      ) : null}

      <Card className="flex flex-col items-center gap-4 p-5">
        <div
          className="w-56 max-w-full [&_svg]:h-auto [&_svg]:w-full"
          role="img"
          aria-label="QR code d'invitation"
          // SVG produit par la bibliothèque qrcode à partir de notre propre URL.
          dangerouslySetInnerHTML={{ __html: qrSvg }}
        />
        <div className="text-center">
          <p className="text-muted text-sm">Code de la classe</p>
          <p className="font-mono text-3xl font-semibold tracking-[0.15em]">
            {formatInviteCode(group.inviteCode)}
          </p>
        </div>
        <p className="bg-surface text-muted w-full truncate rounded-md px-3 py-2 text-center text-sm">
          {inviteUrl}
        </p>
        <div className="w-full">
          <CopyLinkButton url={inviteUrl} groupName={group.name} />
        </div>
        {group.isAdmin ? <RegenerateInviteButton groupId={groupId} /> : null}
      </Card>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">
          Membres <span className="text-muted font-normal">({members.length})</span>
        </h2>
        <ul className="divide-line border-line flex flex-col divide-y rounded-lg border">
          {members.map((member) => (
            <li key={member.userId} className="flex min-h-14 items-center gap-3 px-3 py-2">
              <Avatar name={member.firstName} size={34} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {member.firstName}
                  {member.userId === profile.id ? (
                    <span className="text-muted font-normal"> (toi)</span>
                  ) : null}
                </p>
                <div className="flex flex-wrap gap-1">
                  {member.role === "admin" ? <Badge>Admin</Badge> : null}
                  {topIds.has(member.userId) ? <Badge tone="accent">Top contributeur</Badge> : null}
                </div>
              </div>
              {member.userId === profile.id ? (
                <RemoveMemberButton
                  groupId={groupId}
                  userId={member.userId}
                  label="Quitter"
                  redirectTo="/groupes"
                />
              ) : group.isAdmin ? (
                <RemoveMemberButton groupId={groupId} userId={member.userId} label="Retirer" />
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
