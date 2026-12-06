"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Badge, Item } from "@/lib/data/flows";
import { equipItemAction } from "@/app/actions/flows";
import { settle } from "@/lib/settle";
import { RARITY_LABEL, badgeInfo, isSecretBadge } from "@/lib/rules/flows";
import { Notice, Spinner, cx } from "@/components/ui";
import { ItemPreview } from "./item-art";

// Collection du profil : badges (calculés par la base), cadres et flammes à
// porter, emojis trouvés. Porter un objet passe par la base (equip_item), qui
// vérifie qu'on le possède.

function sourceLabel(item: Item): string {
  if (item.owned) {
    if (item.source === "class") return "Débloqué par ta classe";
    if (item.source === "level") return `Niveau ${item.personalLevel}`;
    if (item.source === "fold") return "Trouvé dans un mot plié";
    return "De base";
  }
  if (item.personalLevel) return `Au niveau ${item.personalLevel}`;
  if (item.classLevel) return `Niveau ${item.classLevel} de classe`;
  return "Dans un mot plié";
}

export function Collection({
  badges,
  items,
  frame,
  flame,
}: {
  badges: Badge[];
  items: Item[];
  frame: string | null;
  flame: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const equip = async (kind: "frame" | "flame", id: string | null) => {
    setBusy(id ?? `${kind}-none`);
    setError(null);
    const result = await settle(equipItemAction(kind, id));
    setBusy(null);
    if (!result.ok) setError(result.message);
    else router.refresh();
  };

  const earned = badges.filter((badge) => badge.progress >= badge.target).length;
  const byKind = (kind: string) => items.filter((item) => item.kind === kind);

  return (
    <div id="collection" className="flex scroll-mt-4 flex-col gap-6">
      {error ? <Notice>{error}</Notice> : null}

      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="font-semibold">Badges</h2>
          <span className="text-muted text-[13px]">
            {earned} / {badges.length}
          </span>
        </div>
        <ul className="grid grid-cols-4 gap-3 text-center">
          {badges.map((badge) => {
            const info = badgeInfo(badge.key);
            if (!info) return null;
            const done = badge.progress >= badge.target;
            const hidden = isSecretBadge(badge.key) && !done;
            return (
              <li key={badge.key} title={hidden ? "Badge secret" : info.hint}>
                <span
                  className={cx(
                    "mx-auto flex size-14 items-center justify-center rounded-[16px] text-[16px] font-black",
                    done
                      ? "text-white shadow-[0_4px_12px_rgba(0,0,0,0.15)]"
                      : "bg-surface-2 text-subtle border-2 border-dashed border-[#d4d4cf]",
                  )}
                  style={
                    done ? { background: "linear-gradient(135deg, #ffb21a, #ff6b1a)" } : undefined
                  }
                >
                  {hidden ? "?" : info.mark}
                </span>
                <span className="mt-1 block text-[11px] leading-tight">
                  {hidden ? "Badge secret" : info.name}
                </span>
                {!done && !hidden ? (
                  <span className="text-subtle block text-[10px] tabular-nums">
                    {Math.min(badge.progress, badge.target)}/{badge.target}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      {(["frame", "flame"] as const).map((kind) => (
        <section key={kind}>
          <h2 className="mb-2 font-semibold">{kind === "frame" ? "Cadres de photo" : "Flammes"}</h2>
          <ul className="grid grid-cols-3 gap-2">
            {kind === "frame" ? (
              <li>
                <button
                  type="button"
                  onClick={() => void equip("frame", null)}
                  disabled={busy !== null || frame === null}
                  className={cx(
                    "flex min-h-[112px] w-full flex-col items-center justify-center gap-1 rounded-[14px] border p-2",
                    frame === null ? "border-ink border-2" : "border-line",
                  )}
                >
                  <span className="bg-surface-2 text-muted flex size-12 items-center justify-center rounded-full text-sm">
                    —
                  </span>
                  <span className="text-[12px] font-semibold">Sans cadre</span>
                </button>
              </li>
            ) : null}
            {byKind(kind).map((item) => {
              // Sans flamme choisie, on porte la flamme classique.
              const worn = (kind === "frame" ? frame : (flame ?? "flame_classic")) === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => (item.owned && !worn ? void equip(kind, item.id) : undefined)}
                    disabled={!item.owned || busy !== null}
                    aria-pressed={worn}
                    className={cx(
                      "flex min-h-[112px] w-full flex-col items-center justify-center gap-1 rounded-[14px] border p-2 text-center",
                      worn ? "border-ink border-2" : "border-line",
                      !item.owned && "border-dashed",
                    )}
                  >
                    <span className={cx(!item.owned && "opacity-40 grayscale")}>
                      {busy === item.id ? (
                        <Spinner />
                      ) : (
                        <ItemPreview id={item.id} kind={kind} size={48} />
                      )}
                    </span>
                    <span className="text-[12px] leading-tight font-semibold">{item.name}</span>
                    <span className="text-subtle text-[10px] leading-tight">
                      {worn ? "Porté" : sourceLabel(item)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <section>
        <h2 className="mb-2 font-semibold">Emojis</h2>
        <ul className="grid grid-cols-4 gap-3 text-center">
          {byKind("emoji").map((item) => (
            <li key={item.id}>
              <span className={cx("mx-auto block w-fit", !item.owned && "opacity-30 grayscale")}>
                <ItemPreview id={item.id} kind="emoji" size={52} />
              </span>
              <span className="mt-1 block text-[11px] leading-tight">
                {item.owned ? item.name : "?"}
              </span>
              <span className="text-subtle block text-[10px]">
                {RARITY_LABEL[item.rarity as keyof typeof RARITY_LABEL] ?? ""}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-muted mt-2 text-[12px]">
          Les emojis se trouvent dans les mots pliés des quêtes.
        </p>
      </section>
    </div>
  );
}
