import type { Metadata } from "next";
import { Suspense } from "react";
import { JoinFlow } from "@/components/join/join-flow";
import { Notice, PageSkeleton } from "@/components/ui";
import { requireReadyProfile } from "@/lib/data/gate";

export const metadata: Metadata = { title: "Rejoindre ma classe" };

export default function JoinPage({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  return (
    <main className="page-enter mx-auto w-full max-w-xl px-4 pt-5 pb-8 lg:pt-10">
      <Suspense fallback={<PageSkeleton />}>
        <Join searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Join({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const [{ erreur }] = await Promise.all([searchParams, requireReadyProfile("/join")]);
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">Rejoindre ma classe</h1>
        <p className="text-muted mt-1 text-sm">
          Le plus rapide : le lien ou le QR code partagé dans la conv de classe.
        </p>
      </div>
      {erreur ? (
        <Notice>
          Ce lien d&apos;invitation ne marche plus. Demande le nouveau lien ou entre le code.
        </Notice>
      ) : null}
      <JoinFlow />
    </div>
  );
}
