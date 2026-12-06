"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Caveat } from "next/font/google";
import type { FoldResult } from "@/app/actions/flows";
import { RARITY_LABEL, foldRewardSentence } from "@/lib/rules/flows";
import { FullScreen } from "@/components/overlay";
import { cx } from "@/components/ui";
import { ItemPreview } from "./item-art";
import { MASCOT_SRC } from "@/config/app";

// Le « mot plié » : la récompense d'une quête, comme le petit mot qu'on se passe
// en classe. Un papier de cahier plié en quatre, fermé par un autocollant, se
// balance ; au toucher il se déplie (le bas, puis le côté), la récompense
// apparaît, puis l'écran de niveau si on a monté. Tout est en CSS 3D, sans image.

const hand = Caveat({ subsets: ["latin"], weight: ["600", "700"] });

/** Taille du papier déplié (px) ; plié, il en fait le quart. */
const SHEET = 240;
const HALF = SHEET / 2;
/** Durées (ms) : bas qui se déplie, côté qui se déplie, apparition. */
const UNFOLD_BOTTOM_MS = 520;
const UNFOLD_SIDE_MS = 560;

type CatalogItem = {
  id: string;
  kind: string;
  name: string;
  rarity: string;
  personalLevel: number | null;
};

type Phase = "folded" | "bottom" | "side" | "open" | "level";

/** Papier de cahier : lignes bleues, marge rouge (côté face). */
const PAPER: CSSProperties = {
  backgroundColor: "#fffdf7",
  backgroundImage:
    "linear-gradient(90deg, transparent 22px, rgba(239,68,68,.45) 22px, rgba(239,68,68,.45) 24px, transparent 24px), repeating-linear-gradient(180deg, transparent 0 21px, rgba(59,130,246,.28) 21px 22px)",
  backgroundSize: `${SHEET}px ${SHEET}px`,
};

export function FoldReveal({
  result,
  catalog,
  onClose,
}: {
  result: FoldResult;
  /** Le catalogue des objets (noms, raretés, niveau qui les débloque). */
  catalog: CatalogItem[];
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("folded");
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);

  const item = result.itemId ? catalog.find((entry) => entry.id === result.itemId) : undefined;
  const sentence = foldRewardSentence(result.kind, item?.name ?? null, result.xpGained);
  const levelUp = result.levelAfter > result.levelBefore;
  const unlocked = catalog.filter(
    (entry) =>
      entry.personalLevel !== null &&
      entry.personalLevel > result.levelBefore &&
      entry.personalLevel <= result.levelAfter,
  );

  const unfold = () => {
    if (phase !== "folded") return;
    if ("vibrate" in navigator) navigator.vibrate([18, 40, 26]);
    setPhase("bottom");
    timers.current.push(
      window.setTimeout(() => setPhase("side"), UNFOLD_BOTTOM_MS - 80),
      window.setTimeout(() => setPhase("open"), UNFOLD_BOTTOM_MS + UNFOLD_SIDE_MS - 120),
    );
  };

  const bottomOpen = phase !== "folded";
  const sideOpen = phase === "side" || phase === "open";
  const open = phase === "open";

  if (phase === "level") {
    return <LevelUp level={result.levelAfter} unlocked={unlocked} onClose={onClose} />;
  }

  const flapShadow = (opened: boolean): CSSProperties => ({
    position: "absolute",
    inset: 0,
    background: "linear-gradient(180deg, rgba(0,0,0,.18), rgba(0,0,0,0))",
    opacity: opened ? 0 : 1,
    transition: "opacity .5s ease",
  });

  return (
    <FullScreen label="Ta récompense" onClose={onClose} tone="dark">
      <div
        className="flows-motion relative flex min-h-0 flex-1 flex-col items-center overflow-hidden"
        style={{ background: "radial-gradient(circle at 50% 38%, #3b2f8f, #140f33 72%)" }}
      >
        <p className="mt-10 text-[13px] font-semibold tracking-[0.08em] text-[#c9c2ff]">
          {open ? "TU AS REÇU" : "UN MOT POUR TOI"}
        </p>
        <h1 className="mt-1 px-6 text-center text-[26px] font-extrabold">
          {open ? sentence.title : "Quête terminée !"}
        </h1>

        <div className="relative mt-8 flex h-[300px] w-full items-center justify-center">
          {open ? (
            <span
              aria-hidden="true"
              className="absolute size-[300px] rounded-full"
              style={{
                background:
                  "radial-gradient(circle, rgba(255,214,102,.55), rgba(255,214,102,0) 65%)",
                animation: "flows-glow 2s ease-in-out infinite",
              }}
            />
          ) : null}
          {open ? <Burst /> : null}

          <button
            type="button"
            onClick={unfold}
            disabled={phase !== "folded"}
            aria-label={phase === "folded" ? "Déplier le mot" : "Mot déplié"}
            className={cx("relative", phase === "folded" && "flows-sway")}
            style={{ perspective: 900, filter: "drop-shadow(0 18px 28px rgba(0,0,0,.45))" }}
          >
            {/* Le papier : deux colonnes ; le bas de chaque colonne se replie vers le
                haut, et la colonne de droite se replie sur celle de gauche. */}
            <span
              className="relative block"
              style={{
                width: SHEET,
                height: SHEET,
                transformStyle: "preserve-3d",
                transform: `translate(${sideOpen ? 0 : HALF / 2}px, ${bottomOpen ? 0 : HALF / 2}px) scale(${open ? 1.04 : 1})`,
                transition: "transform .55s cubic-bezier(.2,.8,.2,1)",
              }}
            >
              {[0, 1].map((column) => (
                <span
                  key={column}
                  className="absolute top-0"
                  style={{
                    left: column * HALF,
                    width: HALF,
                    height: SHEET,
                    transformStyle: "preserve-3d",
                    transformOrigin: "left center",
                    transform: column === 1 && !sideOpen ? "rotateY(-180deg)" : "rotateY(0deg)",
                    transition: `transform ${UNFOLD_SIDE_MS}ms cubic-bezier(.3,.7,.2,1)`,
                    zIndex: column === 1 ? 2 : 1,
                  }}
                >
                  <span
                    className="absolute top-0 left-0 overflow-hidden"
                    style={{
                      ...PAPER,
                      width: HALF,
                      height: HALF,
                      backgroundPosition: `${-column * HALF}px 0`,
                    }}
                  />
                  <span
                    className="absolute left-0 overflow-hidden"
                    style={{
                      ...PAPER,
                      top: HALF,
                      width: HALF,
                      height: HALF,
                      backgroundPosition: `${-column * HALF}px ${-HALF}px`,
                      transformOrigin: "top center",
                      transform: bottomOpen ? "rotateX(0deg)" : "rotateX(180deg)",
                      transition: `transform ${UNFOLD_BOTTOM_MS}ms cubic-bezier(.3,.7,.2,1)`,
                    }}
                  >
                    <span style={flapShadow(bottomOpen)} />
                  </span>
                  {column === 1 ? <span style={flapShadow(sideOpen)} /> : null}
                </span>
              ))}
            </span>
            {/* Ce qui est écrit dans le mot, une fois déplié. */}
            {open ? (
              <span
                className="flows-pop absolute inset-0 flex flex-col items-center justify-center gap-2"
                style={{ zIndex: 5 }}
              >
                <span
                  className={cx(hand.className, "absolute top-3 left-8 text-[22px] text-[#1e3a8a]")}
                >
                  Bravo !
                </span>
                {result.kind === "item" && item ? (
                  <ItemPreview id={item.id} kind={item.kind} size={96} />
                ) : result.kind === "freeze" ? (
                  <Snowflake />
                ) : (
                  <span
                    className={cx(
                      hand.className,
                      "text-[54px] leading-none font-bold text-[#b45309]",
                    )}
                  >
                    +{result.xpGained}
                  </span>
                )}
                <span
                  className={cx(
                    hand.className,
                    "max-w-[200px] text-center text-[24px] leading-tight text-[#1e3a8a]",
                  )}
                >
                  {result.kind === "item" && item
                    ? item.name
                    : result.kind === "freeze"
                      ? "un gel de série"
                      : "XP en plus"}
                </span>
              </span>
            ) : null}

            {/* L'autocollant qui ferme le mot plié : la mascotte. */}
            <span
              aria-hidden="true"
              className="absolute flex items-center justify-center overflow-hidden rounded-full"
              style={{
                width: 46,
                height: 46,
                left: SHEET / 2 - 23,
                top: SHEET / 2 - 23,
                zIndex: 6,
                background: "radial-gradient(circle at 35% 30%, #ff8a8a, #e11d48)",
                boxShadow: "0 3px 8px rgba(0,0,0,.35)",
                transform: `scale(${phase === "folded" ? 1 : 0}) rotate(${phase === "folded" ? -12 : 40}deg)`,
                transition: "transform .3s ease-in",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- image fixe déjà à la bonne taille */}
              <img src={MASCOT_SRC[128]} alt="" width={40} height={40} className="size-10" />
            </span>
          </button>
        </div>

        {phase === "folded" ? (
          <p className="mt-2 text-[15px] text-[#c9c2ff]">Touche le mot pour le déplier</p>
        ) : null}
        {open ? (
          <div
            className="flows-rise mt-2 flex items-center gap-2"
            style={{ animationDelay: "250ms" }}
          >
            {item ? (
              <span className="rounded-full bg-white/15 px-3 py-1.5 text-[13px] font-semibold">
                {RARITY_LABEL[item.rarity as keyof typeof RARITY_LABEL] ?? item.rarity}
              </span>
            ) : null}
            <span className="rounded-full bg-[#ffd666]/20 px-3 py-1.5 text-[13px] font-bold text-[#ffd666]">
              {sentence.detail}
            </span>
          </div>
        ) : null}

        <div className="mt-auto w-full px-4 pb-[calc(1.5rem+var(--sheet-bottom))]">
          {open ? (
            <button
              type="button"
              onClick={() => (levelUp ? setPhase("level") : onClose())}
              className="flows-rise flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-[#ffd23f] text-[17px] font-extrabold text-[#3d2600]"
              style={{ animationDelay: "400ms" }}
            >
              {levelUp ? "Continuer" : "Super !"}
            </button>
          ) : null}
        </div>
      </div>
    </FullScreen>
  );
}

function Snowflake() {
  return (
    <svg
      aria-hidden="true"
      width="92"
      height="92"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#38bdf8"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1" />
      <path d="M12 5l-2-2M12 5l2-2M12 19l-2 2M12 19l2 2M5 12l-2-2M5 12l-2 2M19 12l2-2M19 12l2 2" />
    </svg>
  );
}

const BURST_COLORS = ["#ffd23f", "#ff6b6b", "#4ade80", "#38bdf8", "#ffffff", "#a78bfa"];

/** Éclat de confettis depuis le centre. */
function Burst() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      {Array.from({ length: 22 }, (_, index) => {
        const angle = (index / 22) * Math.PI * 2;
        const distance = 110 + (index % 4) * 26;
        const style = {
          position: "absolute",
          width: index % 3 === 0 ? 10 : 7,
          height: index % 3 === 0 ? 6 : 10,
          borderRadius: index % 2 ? 2 : 999,
          background: BURST_COLORS[index % BURST_COLORS.length],
          "--x": `${Math.round(Math.cos(angle) * distance)}px`,
          "--y": `${Math.round(Math.sin(angle) * distance)}px`,
          "--r": `${(index % 5) * 90}deg`,
          animation: `flows-burst 0.9s cubic-bezier(.1,.8,.3,1) ${(index % 4) * 40}ms both`,
        } as CSSProperties;
        return <span key={index} style={style} />;
      })}
    </span>
  );
}

/** Pluie de confettis (passage de niveau). */
function Rain() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: 30 }, (_, index) => (
        <span
          key={index}
          style={{
            position: "absolute",
            top: 0,
            left: `${(index * 37) % 100}%`,
            width: 6 + (index % 4) * 2,
            height: (6 + (index % 4) * 2) * 1.6,
            borderRadius: 2,
            background: BURST_COLORS[index % BURST_COLORS.length],
            animation: `flows-fall ${2.2 + (index % 5) * 0.35}s ease-in ${(index % 8) * 0.12}s both`,
          }}
        />
      ))}
    </span>
  );
}

/** Écran plein du passage de niveau, avec ce qui se débloque. */
export function LevelUp({
  level,
  unlocked,
  onClose,
}: {
  level: number;
  unlocked: CatalogItem[];
  onClose: () => void;
}) {
  return (
    <FullScreen label={`Niveau ${level} atteint`} onClose={onClose} tone="dark">
      <div
        className="flows-motion relative flex min-h-0 flex-1 flex-col items-center overflow-hidden"
        // Fond de la fête : la couleur de bandeau du thème (foncée en clair comme en
        // sombre), qui fonce vers le bas (texte blanc : on-banner / banner, testé).
        style={{
          background:
            "linear-gradient(180deg, var(--color-banner), color-mix(in oklab, var(--color-banner) 70%, black))",
        }}
      >
        <Rain />
        <div className="flows-pop relative mt-20 size-[170px]">
          <svg aria-hidden="true" width="170" height="170" viewBox="0 0 170 170">
            <polygon
              points="85,6 155,46 155,124 85,164 15,124 15,46"
              fill="#ffd23f"
              stroke="#fff3b0"
              strokeWidth="6"
            />
            <polygon points="85,26 137,56 137,114 85,144 33,114 33,56" fill="#ffb800" />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-[68px] font-black text-[#5a3a00]">
            {level}
          </span>
        </div>
        <h1 className="flows-rise mt-6 text-[30px] font-black" style={{ animationDelay: "350ms" }}>
          Niveau {level} atteint !
        </h1>
        <p
          className="flows-rise mt-1 text-[15px] text-white/85"
          style={{ animationDelay: "450ms" }}
        >
          Grâce à tes fiches et à ton focus.
        </p>
        {unlocked.length > 0 ? (
          <div
            className="flows-rise mx-4 mt-7 w-[calc(100%-2rem)] rounded-[18px] bg-white/15 p-4"
            style={{ animationDelay: "600ms" }}
          >
            <p className="text-[12px] font-bold tracking-[0.06em] text-white/85">TU DÉBLOQUES</p>
            <ul className="mt-2 flex flex-col gap-3">
              {unlocked.map((entry) => (
                <li key={entry.id} className="flex items-center gap-3">
                  <ItemPreview id={entry.id} kind={entry.kind} size={52} />
                  <span className="text-[17px] font-extrabold">{entry.name}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="mt-auto w-full px-4 pb-[calc(1.5rem+var(--sheet-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="text-accent flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-white text-[17px] font-extrabold"
          >
            Super !
          </button>
        </div>
      </div>
    </FullScreen>
  );
}
