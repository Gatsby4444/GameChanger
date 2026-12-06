import type { Metadata } from "next";
import { Suspense } from "react";
import { signOutAction } from "@/app/actions/auth";
import { FirstNameForm } from "@/components/profile/first-name-form";
import { InstallSection } from "@/components/pwa/install";
import { AvatarEditor } from "@/components/profile/avatar-editor";
import { HandleForm } from "@/components/profile/handle-form";
import { ThemePicker } from "@/components/profile/theme-picker";
import { ModePicker } from "@/components/profile/mode-picker";
import { signAvatar } from "@/lib/data/avatars";
import { Badge, Card, PageSkeleton, PageTitle, buttonClass } from "@/components/ui";
import { IconLogout } from "@/components/icons";
import { requireReadyProfile } from "@/lib/data/gate";
import { getTopContributors, listMyGroups } from "@/lib/data/groups";
import { XP_COPY } from "@/config/app";
import { getMyFlows } from "@/lib/data/flows";
import { daysLabel } from "@/lib/rules/flows";
import { Collection } from "@/components/flows/collection";
import { FlameArt } from "@/components/flows/item-art";

export const metadata: Metadata = { title: "Profil" };

export default function ProfilePage() {
  return (
    <main className="page-enter stagger mx-auto w-full max-w-xl px-4 pt-5 pb-8 lg:pt-10">
      <Suspense fallback={<PageSkeleton />}>
        <Profile />
      </Suspense>
    </main>
  );
}

async function Profile() {
  const profile = await requireReadyProfile("/profil");
  const [flows, groups, avatarUrl] = await Promise.all([
    getMyFlows(),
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
      <AvatarEditor
        userId={profile.id}
        name={profile.firstName ?? "?"}
        avatarUrl={avatarUrl}
        frame={flows.progress.frameItem}
      />

      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-3">
          <FlameArt
            item={flows.progress.flameItem}
            size={40}
            animated
            dim={!flows.progress.todayActive}
          />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold">
              Niveau {flows.progress.level} · {flows.progress.xp} XP
            </p>
            <p className="text-muted text-sm">
              Série : {daysLabel(flows.progress.streak)} · meilleure :{" "}
              {daysLabel(flows.progress.bestStreak)}
            </p>
          </div>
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
        <details className="text-sm">
          <summary className="text-accent min-h-11 cursor-pointer py-2 font-semibold">
            Comment gagner de l&apos;XP
          </summary>
          <ul className="text-muted flex flex-col gap-1">
            <li>Une fiche lisible publiée : +{XP_COPY.noteReady}</li>
            <li>Un merci reçu : +{XP_COPY.thanksReceived}</li>
            <li>Une réponse qui a aidé : +{XP_COPY.helpfulReceived}</li>
            <li>
              Focus : +{XP_COPY.focusPer5Min} par tranche de 5 min validées (au plus{" "}
              {XP_COPY.focusDailyCap} par jour)
            </li>
            <li>Une quête du jour : +{XP_COPY.dailyQuest} et un mot plié</li>
            <li>La quête de la classe : +{XP_COPY.classQuest} et un mot plié</li>
          </ul>
        </details>
      </Card>

      <Collection
        badges={flows.badges}
        items={flows.items}
        frame={flows.progress.frameItem}
        flame={flows.progress.flameItem}
      />

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Apparence</h2>
        <ModePicker current={profile.colorMode} />
        <ThemePicker current={profile.colorTheme} />
      </section>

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
