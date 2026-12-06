"use client";

import { useOptimistic, useTransition } from "react";
import { toggleThanksAction } from "@/app/actions/notes";
import { IconHeart } from "@/components/icons";
import { cx } from "@/components/ui";
import { settle } from "@/lib/settle";

export function ThanksButton({
  noteId,
  count,
  thanked,
  disabled,
}: {
  noteId: string;
  count: number;
  thanked: boolean;
  disabled: boolean;
}) {
  const [, startTransition] = useTransition();
  const [state, setOptimistic] = useOptimistic({ count, thanked }, (current, next: boolean) => ({
    thanked: next,
    count: current.count + (next ? 1 : -1),
  }));
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={state.thanked}
      title={disabled ? "C'est ta fiche" : state.thanked ? "Retirer mon merci" : "Dire merci"}
      onClick={() =>
        startTransition(async () => {
          setOptimistic(!state.thanked);
          await settle(toggleThanksAction(noteId));
        })
      }
      className={cx(
        "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-bold",
        state.thanked ? "bg-reward text-on-reward" : "text-muted",
        disabled ? "cursor-default" : !state.thanked && "hover:bg-surface",
      )}
    >
      <IconHeart size={18} fill={state.thanked ? "currentColor" : "none"} />
      <span className="tabular-nums">{state.count}</span>
      <span className="sr-only">merci</span>
    </button>
  );
}
