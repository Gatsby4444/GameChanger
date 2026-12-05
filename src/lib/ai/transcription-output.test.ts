import { describe, expect, it } from "vitest";
import { isTeacherDocument, mainContentKind } from "./transcription-output";

describe("type d'une fiche lue en plusieurs lots", () => {
  it("prend le type majoritaire, le premier en cas d'égalité", () => {
    expect(mainContentKind([])).toBeNull();
    expect(mainContentKind([{ type: "brouillon", texte: "", polycopie: false }])).toBe("brouillon");
    expect(
      mainContentKind([
        { type: "cours", texte: "", polycopie: false },
        { type: "brouillon", texte: "", polycopie: false },
        { type: "brouillon", texte: "", polycopie: false },
      ]),
    ).toBe("brouillon");
    expect(
      mainContentKind([
        { type: "exercice", texte: "", polycopie: false },
        { type: "cours", texte: "", polycopie: false },
      ]),
    ).toBe("exercice");
  });
});

describe("polycopié du prof reconnu par l'IA", () => {
  const part = (polycopie: boolean) => ({ type: "cours" as const, texte: "", polycopie });
  it("vrai seulement si la majorité des lots le disent", () => {
    expect(isTeacherDocument([])).toBe(false);
    expect(isTeacherDocument([part(true)])).toBe(true);
    expect(isTeacherDocument([part(true), part(false)])).toBe(false);
    expect(isTeacherDocument([part(true), part(true), part(false)])).toBe(true);
  });
});
