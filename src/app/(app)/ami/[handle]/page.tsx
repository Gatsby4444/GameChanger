import type { Metadata } from "next";
import { Suspense } from "react";
import { FriendButton } from "@/components/home/friends";
import { Avatar, Card, LinkButton, PageSkeleton } from "@/components/ui";
import { requireReadyProfile } from "@/lib/data/gate";
import { findProfileByHandle } from "@/lib/data/social";
import { normalizeHandle } from "@/lib/rules/handle";

export const metadata: Metadata = { title: "Ajouter un ami" };

type Params = Promise<{ handle: string }>;

/** Lien partagé par un élève (« /ami/chloe4821 ») : on peut l'ajouter en ami d'un geste. */
export default function FriendLinkPage({ params }: { params: Params }) {
  return (
    <main className="page-enter mx-auto w-full max-w-md px-4 pt-10 pb-8">
      <Suspense fallback={<PageSkeleton />}>
        <FriendLink params={params} />
      </Suspense>
    </main>
  );
}

async function FriendLink({ params }: { params: Params }) {
  const { handle } = await params;
  await requireReadyProfile(`/ami/${handle}`);
  const normalized = normalizeHandle(decodeURIComponent(handle));
  const found = normalized ? await findProfileByHandle(normalized) : null;
  if (!found) {
    return (
      <Card className="flex flex-col items-center gap-3 p-6 text-center">
        <p className="font-semibold">Cet identifiant n&apos;existe pas</p>
        <p className="text-muted text-sm">Le lien est peut-être incomplet. Demande-le à nouveau.</p>
        <LinkButton href="/" variant="secondary">
          Retour à l&apos;accueil
        </LinkButton>
      </Card>
    );
  }
  return (
    <Card className="flex flex-col items-center gap-4 p-6 text-center">
      <Avatar name={found.firstName} src={found.avatarUrl} size={88} />
      <div>
        <p className="text-[20px] font-semibold">{found.firstName}</p>
        <p className="text-muted">@{found.handle}</p>
      </div>
      <FriendButton userId={found.userId} relation={found.relation} />
      <LinkButton href="/" variant="ghost" size="sm">
        Retour à l&apos;accueil
      </LinkButton>
    </Card>
  );
}
