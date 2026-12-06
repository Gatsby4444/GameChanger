import type { Metadata } from "next";
import { Suspense } from "react";
import { FirstNameForm } from "@/components/profile/first-name-form";
import { PageSkeleton } from "@/components/ui";
import { getMyProfile } from "@/lib/data/profile";
import { safeNextPath } from "@/lib/rules/redirect";

export const metadata: Metadata = { title: "Bienvenue" };

export default function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <main className="page-enter mx-auto flex w-full max-w-md flex-col gap-6 px-5 pt-10">
      <Suspense fallback={<PageSkeleton />}>
        <Welcome searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Welcome({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ next }, profile] = await Promise.all([searchParams, getMyProfile()]);
  return (
    <>
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">Comment tu t&apos;appelles ?</h1>
        <p className="text-muted mt-1 text-sm">
          Ton prénom s&apos;affiche sur tes fiches et dans le mode focus.
        </p>
      </div>
      <FirstNameForm
        defaultValue={profile.firstName ?? ""}
        next={safeNextPath(next)}
        submitLabel="Continuer"
      />
    </>
  );
}
