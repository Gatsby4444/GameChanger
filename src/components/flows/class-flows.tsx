"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ClassProgress, ClassReward, Item } from "@/lib/data/flows";
import { claimClassQuestAction, type FoldResult } from "@/app/actions/flows";
import { settle } from "@/lib/settle";
import { levelFraction } from "@/lib/rules/flows";
import { Notice, Spinner, cx } from "@/components/ui";
import { ItemPreview } from "./item-art";
import { FoldReveal } from "./fold-reveal";

// Flows d'une classe : son niveau (l'XP de tous ses élèves), la quête de la
// semaine à réclamer (mot plié), et le chemin des récompenses communes.

export function ClassLevelAndQuest({
  groupId,
  progress,
  catalog,
}: {
  groupId: string;
  progress: ClassProgress;
  catalog: Item[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reveal, setReveal] = useState<FoldResult | null>(null);
  const done = progress.questProgress >= progress.questTarget;
  const questFraction = progress.questTarget ? progress.questProgress / progress.questTarget : 0;

  const claim = async () => {
    setBusy(true);
    setError(null);
    const result = await settle(claimClassQuestAction(groupId));
    setBusy(false);
    if (!result.ok) setError(result.message);
    else setReveal(result.data);
  };

  return (
    <>
      {reveal ? (
        <FoldReveal
          result={reveal}
          catalog={catalog}
          onClose={() => {
            setReveal(null);
            router.refresh();
          }}
        />
      ) : null}
      <section>
        <div className="flex items-baseline justify-between">
          <span className="text-[18px] font-extrabold">Niveau {progress.level} de la classe</span>
          <span className="text-muted text-[13px] tabular-nums">
            {progress.xp} / {progress.levelNext} XP
          </span>
        </div>
        <div className="bg-surface-2 mt-2 h-3.5 overflow-hidden rounded-full">
          <div
            className="flows-shine bg-reward h-full rounded-full"
            style={{
              width: `${Math.round(levelFraction(progress.xp, progress.levelStart, progress.levelNext) * 100)}%`,
            }}
          />
        </div>
        <p className="text-muted mt-1.5 text-[12px]">
          L&apos;XP de chacun des {progress.members} élèves fait monter la classe. Tout le monde
          profite des récompenses.
        </p>
      </section>

      <section className="bg-streak-soft-from rounded-[14px] p-3">
        <div className="flex justify-between gap-2 text-[13px]">
          <span className="font-bold">
            Quête de la semaine : {Math.floor(progress.questTarget / 3600)} h de focus ensemble
          </span>
          <span className="text-streak-strong shrink-0 font-bold tabular-nums">
            {Math.floor(progress.questProgress / 3600)} h{" "}
            {String(Math.floor((progress.questProgress % 3600) / 60)).padStart(2, "0")}
          </span>
        </div>
        <div className="bg-streak-track mt-2 h-2 overflow-hidden rounded-full">
          <div
            className="bg-streak h-full rounded-full"
            style={{ width: `${Math.round(Math.min(1, questFraction) * 100)}%` }}
          />
        </div>
        {error ? (
          <div className="mt-2">
            <Notice>{error}</Notice>
          </div>
        ) : null}
        {progress.questClaimed ? (
          <p className="text-focus-ink mt-2 text-[13px] font-bold">Ton mot plié est ouvert.</p>
        ) : done ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void claim()}
            className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#ffd23f] px-4 text-[14px] font-extrabold text-[#3d2600] disabled:opacity-60"
          >
            {busy ? <Spinner /> : null}
            Ouvrir mon mot plié
          </button>
        ) : (
          <p className="text-streak-ink mt-2 text-[12px]">
            Réussie : un mot plié pour chaque élève de la classe.
          </p>
        )}
      </section>
    </>
  );
}

/** Le chemin des récompenses de la classe. */
export function ClassRewards({ rewards }: { rewards: ClassReward[] }) {
  const next = rewards.find((reward) => !reward.unlocked);
  return (
    <ol className="flex flex-col">
      {rewards.map((reward) => {
        const isNext = reward === next;
        return (
          <li
            key={reward.itemId}
            className={cx(
              "flex min-h-14 items-center gap-3 rounded-[12px] px-2",
              isNext && "bg-accent-soft",
              !reward.unlocked && !isNext && "text-subtle",
            )}
          >
            <span
              className={cx(
                "flex size-9 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold",
                reward.unlocked
                  ? "bg-focus text-bg"
                  : isNext
                    ? "bg-accent text-on-accent"
                    : "bg-surface-2",
              )}
            >
              {reward.classLevel}
            </span>
            <span className={cx("shrink-0", !reward.unlocked && "opacity-45 grayscale")}>
              <ItemPreview id={reward.itemId} kind={reward.kind} size={40} />
            </span>
            <span className="min-w-0 flex-1 text-[14px]">
              <span className={cx("block truncate", isNext && "font-bold")}>{reward.name}</span>
            </span>
            <span
              className={cx(
                "shrink-0 text-[12px] font-bold",
                reward.unlocked ? "text-focus-ink" : isNext ? "text-accent" : "",
              )}
            >
              {reward.unlocked ? "Débloqué" : isNext ? "Prochaine" : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
