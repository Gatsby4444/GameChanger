import { describe, expect, it } from "vitest";
import { ficheTitle, isTeacherDocument, mainContentKind } from "./transcription-output";

describe("type d'une fiche lue en plusieurs lots", () => {
  it("prend le type majoritaire, le premier en cas d'égalité", () => {
    expect(mainContentKind([])).toBeNull();
    expect(mainContentKind([{ type: "brouillon", texte: "", titre: "", polycopie: false }])).toBe(
      "brouillon",
    );
    expect(
      mainContentKind([
        { type: "cours", texte: "", titre: "", polycopie: false },
        { type: "brouillon", texte: "", titre: "", polycopie: false },
        { type: "brouillon", texte: "", titre: "", polycopie: false },
      ]),
    ).toBe("brouillon");
    expect(
      mainContentKind([
        { type: "exercice", texte: "", titre: "", polycopie: false },
        { type: "cours", texte: "", titre: "", polycopie: false },
      ]),
    ).toBe("exercice");
  });
});

describe("polycopié du prof reconnu par l'IA", () => {
  const part = (polycopie: boolean) => ({
    type: "cours" as const,
    texte: "",
    titre: "",
    polycopie,
  });
  it("vrai seulement si la majorité des lots le disent", () => {
    expect(isTeacherDocument([])).toBe(false);
    expect(isTeacherDocument([part(true)])).toBe(true);
    expect(isTeacherDocument([part(true), part(false)])).toBe(false);
    expect(isTeacherDocument([part(true), part(true), part(false)])).toBe(true);
  });
});

describe("titre d'une fiche donné par l'IA", () => {
  const part = (titre: string) => ({ type: "cours" as const, texte: "", titre, polycopie: false });
  it("celui du premier lot, nettoyé ; vide = pas de titre", () => {
    expect(ficheTitle([part(" « Grafcet : divergences en OU ». "), part("Autre")])).toBe(
      "Grafcet : divergences en OU",
    );
    expect(ficheTitle([part(" ")])).toBeNull();
    expect(ficheTitle([])).toBeNull();
  });
});
