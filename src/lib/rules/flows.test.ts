import { describe, expect, it } from "vitest";
import {
  badgeInfo,
  daysLabel,
  foldRewardSentence,
  levelFraction,
  questLabel,
  questProgressLabel,
  weekdayLetter,
} from "./flows";

describe("Flows : présentation", () => {
  it("barre de niveau entre deux paliers, bornée", () => {
    expect(levelFraction(175, 100, 250)).toBe(0.5);
    expect(levelFraction(50, 100, 250)).toBe(0);
    expect(levelFraction(400, 100, 250)).toBe(1);
    expect(levelFraction(10, 0, 0)).toBe(1);
  });

  it("quêtes : libellé, minutes pour le focus, clé inconnue ignorée", () => {
    expect(questLabel("focus25")).toBe("25 min de focus");
    expect(questLabel("disparue")).toBeNull();
    expect(questProgressLabel("focus25", 900, 1500)).toBe("15/25 min");
    expect(questProgressLabel("thanks2", 1, 2)).toBe("1/2");
  });

  it("badges et mot plié", () => {
    expect(badgeInfo("streak_7")?.mark).toBe("7");
    expect(badgeInfo("inconnu")).toBeNull();
    expect(foldRewardSentence("item", "Cadre Océan", 10).title).toBe("Cadre Océan");
    expect(foldRewardSentence("xp", null, 30).title).toBe("+30 XP");
    expect(foldRewardSentence("freeze", null, 10).title).toBe("Un gel de série");
  });

  it("jours", () => {
    expect(weekdayLetter(1)).toBe("L");
    expect(weekdayLetter(7)).toBe("D");
    expect(daysLabel(1)).toBe("1 jour");
    expect(daysLabel(12)).toBe("12 jours");
  });
});
