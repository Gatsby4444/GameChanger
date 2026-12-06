"use client";

import { useEffect, useRef, useState, useTransition, type CSSProperties } from "react";
import { setReactionAction } from "@/app/actions/reactions";
import { IconSmilePlus } from "@/components/icons";
import { cx } from "@/components/ui";
import {
  REACTIONS,
  REACTION_LABELS,
  applyReaction,
  nextReaction,
  reactionSrc,
  sortedReactions,
  type ReactionId,
  type ReactionKind,
  type ReactionSummary,
} from "@/lib/rules/reactions";
import { settle } from "@/lib/settle";

// Réactions avec les emojis de la mascotte. L'écran annonce, le serveur tient la
// règle (set_reaction) ; l'affichage change tout de suite et revient en arrière si
// le serveur refuse.

/**
 * État d'une réaction : part de ce que le serveur a renvoyé, suit mes gestes, et se
 * réaligne quand le serveur renvoie autre chose (chat en direct, liste rechargée).
 */
export function useReaction(kind: ReactionKind, id: string, initial: ReactionSummary) {
  const key = JSON.stringify(initial);
  const [seen, setSeen] = useState(key);
  const [summary, setSummary] = useState(initial);
  if (seen !== key) {
    setSeen(key);
    setSummary(initial);
  }
  // Dernier emoji touché : sert à l'animation d'envol.
  const [burst, setBurst] = useState<{ id: ReactionId; n: number } | null>(null);
  const [, startTransition] = useTransition();

  const touch = (emoji: ReactionId) => {
    const previous = summary;
    const next = nextReaction(summary.mine, emoji);
    setSummary(applyReaction(summary, next));
    if (next) setBurst((value) => ({ id: next, n: (value?.n ?? 0) + 1 }));
    startTransition(async () => {
      const result = await settle(setReactionAction(kind, id, next));
      if (!result.ok) setSummary(previous);
    });
  };
  return { summary, touch, burst };
}

function Emoji({ id, size, className }: { id: ReactionId; size: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- petite image fixe, déjà à la bonne taille
    <img
      src={reactionSrc(id, size > 40 ? 128 : 64)}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={cx("pointer-events-none select-none", className)}
      style={{ width: size, height: size }}
    />
  );
}

/** Les pastilles « emoji + nombre » sous un élément. Toucher une pastille = réagir pareil. */
export function ReactionPills({
  summary,
  onTouch,
  burst,
  align = "start",
}: {
  summary: ReactionSummary;
  onTouch: (id: ReactionId) => void;
  burst: { id: ReactionId; n: number } | null;
  align?: "start" | "end";
}) {
  const list = sortedReactions(summary);
  if (list.length === 0) return null;
  return (
    <ul
      className={cx("flex flex-wrap gap-1.5", align === "end" && "justify-end")}
      aria-label="Réactions"
    >
      {list.map(({ id, count }) => {
        const mine = summary.mine === id;
        return (
          <li key={id} className="reaction-pill-in">
            <button
              type="button"
              onClick={() => onTouch(id)}
              aria-pressed={mine}
              aria-label={`${REACTION_LABELS[id]} : ${count}${mine ? ", ta réaction" : ""}`}
              className={cx(
                "relative inline-flex h-8 items-center gap-1 rounded-full border pr-2.5 pl-1 text-[13px] font-bold tabular-nums transition-transform active:scale-90",
                mine
                  ? "border-vivid bg-vivid-soft text-on-vivid-soft"
                  : "border-line bg-bg text-muted",
              )}
            >
              <Emoji id={id} size={24} />
              {/* La clé change à chaque nouveau nombre : le chiffre rebondit. */}
              <span key={`n${count}`} className="reaction-count-pop">
                {count}
              </span>
              {burst && burst.id === id ? (
                <span
                  key={`b${burst.n}`}
                  aria-hidden="true"
                  className="reaction-fly absolute -top-2 left-0"
                >
                  <Emoji id={id} size={30} />
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** La rangée des 5 emojis, qui jaillit en cascade. */
export function ReactionPicker({
  mine,
  onPick,
  className,
}: {
  mine: ReactionId | null;
  onPick: (id: ReactionId) => void;
  className?: string;
}) {
  return (
    <div
      role="menu"
      aria-label="Réagir"
      className={cx(
        "reaction-picker-in border-line bg-bg flex items-center gap-0.5 rounded-full border p-1 shadow-[0_12px_32px_-8px_rgb(0_0_0/0.28)]",
        className,
      )}
    >
      {REACTIONS.map((id, index) => (
        <button
          key={id}
          type="button"
          role="menuitemradio"
          aria-checked={mine === id}
          aria-label={REACTION_LABELS[id]}
          title={REACTION_LABELS[id]}
          onClick={() => onPick(id)}
          style={{ "--i": index } as CSSProperties}
          className={cx(
            "reaction-choice flex size-12 items-center justify-center rounded-full",
            mine === id && "bg-vivid-soft",
          )}
        >
          <Emoji id={id} size={40} />
        </button>
      ))}
    </div>
  );
}

/**
 * Réactions complètes d'une fiche ou d'un commentaire : pastilles + bouton qui
 * ouvre la rangée d'emojis au-dessus.
 */
export function Reactions({
  kind,
  id,
  initial,
  size = "md",
}: {
  kind: ReactionKind;
  id: string;
  initial: ReactionSummary;
  size?: "md" | "sm";
}) {
  const { summary, touch, burst } = useReaction(kind, id, initial);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative flex flex-wrap items-center gap-1.5">
      <ReactionPills summary={summary} onTouch={touch} burst={burst} />
      <button
        type="button"
        aria-label="Réagir"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={cx(
          "text-muted hover:text-ink hover:bg-surface inline-flex items-center justify-center rounded-full transition-transform active:scale-90",
          size === "md" ? "size-11" : "size-9",
        )}
      >
        <IconSmilePlus size={size === "md" ? 22 : 19} />
      </button>
      {open ? (
        <ReactionPicker
          mine={summary.mine}
          onPick={(emoji) => {
            touch(emoji);
            setOpen(false);
          }}
          className="absolute bottom-full left-0 z-40 mb-1.5 origin-bottom-left"
        />
      ) : null}
    </div>
  );
}
