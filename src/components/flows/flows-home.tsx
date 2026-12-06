"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ClassDecor, ClassProgress, MyFlows } from "@/lib/data/flows";
import { claimDailyQuestAction, type FoldResult } from "@/app/actions/flows";
import { settle } from "@/lib/settle";
import {
  daysLabel,
  levelFraction,
  questLabel,
  questProgressLabel,
  weekdayLetter,
} from "@/lib/rules/flows";
import { Avatar, Notice, Spinner, cx } from "@/components/ui";
import { IconChevronRight } from "@/components/icons";
import { FlameArt, classDecorStyle } from "./item-art";
import { FoldReveal, LevelUp } from "./fold-reveal";

// Onglet « Flows » de l'Accueil : la série, le niveau, les quêtes du jour (à
// réclamer : mot plié), les séries à deux et le niveau de ses classes.

export type ClassCard = {
  groupId: string;
  name: string;
  progress: ClassProgress | null;
  decor: ClassDecor;
};

/** Dernier niveau vu sur cet appareil : un niveau gagné ailleurs (fiche lue,
 * focus) se fête à la prochaine visite. */
const SEEN_LEVEL_KEY = "vba:flows:niveau-vu";

function useSeenLevel(): number | null {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("storage", onChange);
      return () => window.removeEventListener("storage", onChange);
    },
    () => {
      const value = Number(window.localStorage.getItem(SEEN_LEVEL_KEY));
      return Number.isFinite(value) && value > 0 ? value : null;
    },
    () => null,
  );
}

function rememberLevel(level: number) {
  window.localStorage.setItem(SEEN_LEVEL_KEY, String(level));
  window.dispatchEvent(new StorageEvent("storage", { key: SEEN_LEVEL_KEY }));
}

export function FlowsHome({ flows, classes }: { flows: MyFlows; classes: ClassCard[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reveal, setReveal] = useState<FoldResult | null>(null);
  const [levelDismissed, setLevelDismissed] = useState(false);
  const seenLevel = useSeenLevel();
  const { progress } = flows;

  // Niveau monté depuis la dernière visite (et pas déjà fêté par un mot plié).
  const pendingLevelUp =
    !reveal && !levelDismissed && seenLevel !== null && progress.level > seenLevel;
  // Première visite sur cet appareil : on retient le niveau, sans fête. On relit
  // l'appareil lui-même : au premier affichage, `seenLevel` vaut encore null (valeur
  // du serveur) même quand un niveau est retenu, et on l'écraserait.
  useEffect(() => {
    if (window.localStorage.getItem(SEEN_LEVEL_KEY) === null) rememberLevel(progress.level);
  }, [progress.level]);

  const catalog = flows.items.map((item) => ({
    id: item.id,
    kind: item.kind,
    name: item.name,
    rarity: item.rarity,
    personalLevel: item.personalLevel,
  }));

  const claim = async (key: string) => {
    setBusy(key);
    setError(null);
    const result = await settle(claimDailyQuestAction(key));
    setBusy(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    rememberLevel(result.data.levelAfter);
    setReveal(result.data);
  };

  const fraction = levelFraction(progress.xp, progress.levelStart, progress.levelNext);

  return (
    <div className="flex flex-col gap-5">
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
      {pendingLevelUp ? (
        <LevelUp
          level={progress.level}
          unlocked={catalog.filter(
            (item) =>
              item.personalLevel !== null &&
              item.personalLevel > (seenLevel ?? progress.level) &&
              item.personalLevel <= progress.level,
          )}
          onClose={() => {
            rememberLevel(progress.level);
            setLevelDismissed(true);
          }}
        />
      ) : null}

      {/* La série. */}
      <section
        className="flex items-center gap-4 rounded-[18px] p-4"
        style={{
          background:
            "linear-gradient(135deg, var(--color-streak-soft-from), var(--color-streak-soft-to))",
        }}
      >
        <FlameArt item={progress.flameItem} size={64} animated dim={!progress.todayActive} />
        <div className="min-w-0 flex-1">
          <p className="text-streak-ink text-[22px] leading-tight font-extrabold">
            {progress.streak > 0 ? `${daysLabel(progress.streak)} de suite` : "Lance ta série"}
          </p>
          <ol className="mt-2 flex gap-1.5" aria-label="Cette semaine">
            {flows.week.map((day, index) => (
              <li
                key={day.day}
                title={
                  day.state === "frozen"
                    ? "Sauvé par un gel de série"
                    : day.state === "active"
                      ? "Jour de travail"
                      : undefined
                }
                className={cx(
                  "flex size-7 items-center justify-center rounded-full text-[11px] font-bold",
                  day.state === "active" && "bg-streak text-white",
                  day.state === "frozen" && "bg-[#9ad0ff] text-[#0b3d91]",
                  day.state === "today" &&
                    "border-streak text-streak-strong border-2 border-dashed",
                  day.state === "missed" && "bg-bg/70 text-streak-muted",
                  day.state === "future" && "bg-bg/50 text-streak-faint",
                )}
              >
                {weekdayLetter(index + 1)}
              </li>
            ))}
          </ol>
          <p className="text-streak-ink mt-2 text-[12px]">
            {progress.todayActive
              ? "Journée validée. "
              : "10 min de focus ou une fiche pour valider aujourd'hui. "}
            {progress.freezes > 0
              ? `${progress.freezes} gel${progress.freezes > 1 ? "s" : ""} de série en réserve.`
              : "Aucun gel en réserve."}
          </p>
        </div>
      </section>

      {/* Le niveau. */}
      <section>
        <div className="flex justify-between text-[13px]">
          <span className="font-semibold">Niveau {progress.level}</span>
          <span className="text-muted tabular-nums">
            {progress.xp} / {progress.levelNext} XP
          </span>
        </div>
        <div className="bg-surface-2 mt-1.5 h-3 overflow-hidden rounded-full">
          <div
            className="flows-shine h-full rounded-full"
            style={{
              width: `${Math.round(fraction * 100)}%`,
              backgroundColor: "#f59e0b",
              transition: "width .8s cubic-bezier(.2,.8,.2,1)",
            }}
          />
        </div>
      </section>

      {/* Les quêtes du jour. */}
      <section>
        <h2 className="mb-2 font-semibold">Quêtes du jour</h2>
        {error ? (
          <div className="mb-2">
            <Notice>{error}</Notice>
          </div>
        ) : null}
        <ul className="flex flex-col gap-2">
          {flows.quests.map((quest) => {
            const label = questLabel(quest.key);
            if (!label) return null;
            const done = quest.progress >= quest.target;
            return (
              <li
                key={quest.key}
                className={cx(
                  "flex items-center gap-3 rounded-[14px] border px-3 py-2.5",
                  quest.claimed
                    ? "border-focus/40 bg-focus-soft"
                    : done
                      ? "border-warn-line bg-warn-soft"
                      : "border-line",
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold">{label}</p>
                  <div className="bg-surface-2 mt-1.5 h-2 overflow-hidden rounded-full">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.round((quest.progress / quest.target) * 100)}%`,
                        background: quest.claimed ? "#12a150" : "#f59e0b",
                      }}
                    />
                  </div>
                </div>
                {quest.claimed ? (
                  <span className="text-focus-ink text-[13px] font-bold">Ouvert</span>
                ) : done ? (
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void claim(quest.key)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#ffd23f] px-4 text-[14px] font-extrabold text-[#3d2600] disabled:opacity-60"
                  >
                    {busy === quest.key ? <Spinner /> : null}
                    Mot plié
                  </button>
                ) : (
                  <span className="text-muted text-[13px] tabular-nums">
                    {questProgressLabel(quest.key, quest.progress, quest.target)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Les séries à deux. */}
      {flows.duos.length > 0 ? (
        <section>
          <h2 className="mb-2 font-semibold">Séries à deux</h2>
          <ul className="flex flex-wrap gap-2">
            {flows.duos.map((duo) => (
              <li
                key={duo.userId}
                className="border-line flex items-center gap-2 rounded-full border py-1 pr-3 pl-1"
              >
                <Avatar name={duo.firstName ?? "?"} src={duo.avatarUrl} size={30} />
                <span className="text-[14px] font-semibold">{duo.firstName}</span>
                <FlameArt item={progress.flameItem} size={16} />
                <span className="text-streak-strong text-[13px] font-bold">{duo.streak}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Les classes. */}
      {classes.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">Tes classes</h2>
          {classes.map((card) => (
            <ClassFlowsCard key={card.groupId} card={card} />
          ))}
        </section>
      ) : null}

      <Link
        href="/profil#collection"
        className="text-accent inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold"
      >
        Ma collection : badges, cadres, flammes
        <IconChevronRight size={16} />
      </Link>
    </div>
  );
}

/** Carte d'une classe : sa bannière, son niveau, la quête de la semaine. */
export function ClassFlowsCard({ card }: { card: ClassCard }) {
  const progress = card.progress;
  return (
    <Link
      href={`/g/${card.groupId}/flows`}
      className="block overflow-hidden rounded-[16px] text-white"
      style={classDecorStyle(card.decor)}
    >
      <div className="px-4 pt-3 pb-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[15px] font-bold">{card.name}</p>
          <span className="shrink-0 rounded-full bg-white/20 px-2.5 py-0.5 text-[12px] font-bold">
            Niv. {progress?.level ?? 1}
          </span>
        </div>
        {progress ? (
          <>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/25">
              <div
                className="flows-shine h-full rounded-full bg-white"
                style={{
                  width: `${Math.round(levelFraction(progress.xp, progress.levelStart, progress.levelNext) * 100)}%`,
                }}
              />
            </div>
            <p className="mt-1.5 text-[12px] text-white/85">
              Quête de la semaine : {Math.floor(progress.questProgress / 3600)} h /{" "}
              {Math.floor(progress.questTarget / 3600)} h de focus ensemble
            </p>
          </>
        ) : null}
      </div>
    </Link>
  );
}
