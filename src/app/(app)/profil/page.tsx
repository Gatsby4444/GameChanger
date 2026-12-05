import type { Metadata } from "next";
import { Suspense } from "react";
import { signOutAction } from "@/app/actions/auth";
import { FirstNameForm } from "@/components/profile/first-name-form";
import { InstallSection } from "@/components/pwa/install";
import { AvatarEditor } from "@/components/profile/avatar-editor";
import { HandleForm } from "@/components/profile/handle-form";
import { signAvatar } from "@/lib/data/avatars";
import { Badge, Card, PageSkeleton, PageTitle, buttonClass } from "@/components/ui";
import { IconLogout, IconStar } from "@/components/icons";
import { requireReadyProfile } from "@/lib/data/gate";
import { getMyPointsTotal } from "@/lib/data/profile";
import { getTopContributors, listMyGroups } from "@/lib/data/groups";
import { POINTS_COPY } from "@/config/app";

export const metadata: Metadata = { title: "Profil" };

export default function ProfilePage() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 pt-5 pb-8 lg:pt-10">
      <Suspense fallback={<PageSkeleton />}>
        <Profile />
      </Suspense>
    </main>
  );
}

async function Profile() {
  const profile = await requireReadyProfile("/profil");
  const [points, groups, avatarUrl] = await Promise.all([
    getMyPointsTotal(),
    listMyGroups(),
    signAvatar(profile.avatarPath),
  ]);
  const badges = await Promise.all(
    groups.map(async (group) => {
      const top = await getTopContributors(group.id);
      return top.some((entry) => entry.userId === profile.id) ? group.name : null;
    }),
  );
  const topIn = badges.filter((name): name is string => name !== null);

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={profile.firstName ?? "Profil"} subtitle={profile.email ?? undefined} />
      <AvatarEditor userId={profile.id} name={profile.firstName ?? "?"} avatarUrl={avatarUrl} />

      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-2">
          <IconStar className="text-accent" />
          <p className="text-lg font-semibold">{points} points</p>
        </div>
        {topIn.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {topIn.map((name) => (
              <Badge key={name} tone="accent">
                Top contributeur · {name}
              </Badge>
            ))}
          </div>
        ) : null}
        <ul className="text-muted flex flex-col gap-1 text-sm">
          <li>Une fiche lisible publiée : +{POINTS_COPY.noteReady}</li>
          <li>Un merci reçu : +{POINTS_COPY.thanksReceived}</li>
          <li>
            Focus : +{POINTS_COPY.focusPer5Min} par tranche de 5 min validées (au plus{" "}
            {POINTS_COPY.focusDailyCap} par jour)
          </li>
          <li>Top contributeur : les 3 premiers de la classe sur 30 jours</li>
        </ul>
      </Card>

      <InstallSection />
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Amis</h2>
        <HandleForm handle={profile.handle} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Mon prénom</h2>
        <FirstNameForm defaultValue={profile.firstName ?? ""} submitLabel="Enregistrer" />
      </section>

      <form action={signOutAction}>
        <button type="submit" className={buttonClass("secondary", "lg", true)}>
          <IconLogout size={18} />
          Se déconnecter
        </button>
      </form>
    </div>
  );
}
