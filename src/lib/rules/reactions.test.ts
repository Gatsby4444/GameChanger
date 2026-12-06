import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  NO_REACTIONS,
  REACTIONS,
  applyReaction,
  groupReactionRows,
  nextReaction,
  sortedReactions,
  totalReactions,
} from "./reactions";

describe("réactions : une par élève, modifiable", () => {
  it("toucher le même emoji retire ma réaction, un autre la remplace", () => {
    expect(nextReaction(null, "wow")).toBe("wow");
    expect(nextReaction("wow", "wow")).toBeNull();
    expect(nextReaction("wow", "top")).toBe("top");
  });
  it("les compteurs suivent : je ne compte jamais deux fois", () => {
    const start = { counts: { wow: 2, top: 1 }, mine: null };
    const a = applyReaction(start, "wow");
    expect(a).toEqual({ counts: { wow: 3, top: 1 }, mine: "wow" });
    const b = applyReaction(a, "top");
    expect(b).toEqual({ counts: { wow: 2, top: 2 }, mine: "top" });
    const c = applyReaction(b, null);
    expect(c).toEqual({ counts: { wow: 2, top: 1 }, mine: null });
    expect(totalReactions(c)).toBe(3);
  });
  it("un emoji retombé à zéro disparaît", () => {
    expect(applyReaction({ counts: { cool: 1 }, mine: "cool" }, null)).toEqual(NO_REACTIONS);
  });
  it("ordre d'affichage : le plus utilisé d'abord", () => {
    expect(sortedReactions({ counts: { merci: 1, adore: 4, wow: 2 }, mine: null })).toEqual([
      { id: "adore", count: 4 },
      { id: "wow", count: 2 },
      { id: "merci", count: 1 },
    ]);
  });
  it("range les lignes de la base par élément et ignore un emoji inconnu", () => {
    const map = groupReactionRows([
      { target_id: "a", emoji: "wow", total: 2, mine: true },
      { target_id: "a", emoji: "top", total: 1, mine: false },
      { target_id: "b", emoji: "licorne", total: 9, mine: false },
    ]);
    expect(map.get("a")).toEqual({ counts: { wow: 2, top: 1 }, mine: "wow" });
    expect(map.has("b")).toBe(false);
  });
});

describe("réactions : la liste suit la base et les images", () => {
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  it("la contrainte de la migration autorise exactement ces emojis", () => {
    const sql = readFileSync(
      `${root}supabase/migrations/20261206150000_reactions_mascotte.sql`,
      "utf8",
    );
    const allowed = /emoji in \(([^)]*)\)/.exec(sql)?.[1] ?? "";
    expect(
      allowed
        .split(",")
        .map((s) => s.trim().replace(/'/g, ""))
        .sort(),
    ).toEqual([...REACTIONS].sort());
  });
  it("chaque emoji a ses trois tailles d'image", () => {
    const files = readdirSync(`${root}public/emojis`);
    for (const id of REACTIONS) {
      for (const size of [64, 128, 256]) expect(files).toContain(`${id}-${size}.webp`);
    }
  });
});
