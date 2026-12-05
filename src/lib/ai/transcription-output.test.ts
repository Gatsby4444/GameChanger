import { describe, expect, it } from "vitest";
import { mainContentKind } from "./transcription-output";

describe("type d'une fiche lue en plusieurs lots", () => {
  it("prend le type majoritaire, le premier en cas d'égalité", () => {
    expect(mainContentKind([])).toBeNull();
    expect(mainContentKind([{ type: "brouillon", texte: "" }])).toBe("brouillon");
    expect(
      mainContentKind([
        { type: "cours", texte: "" },
        { type: "brouillon", texte: "" },
        { type: "brouillon", texte: "" },
      ]),
    ).toBe("brouillon");
    expect(
      mainContentKind([
        { type: "exercice", texte: "" },
        { type: "cours", texte: "" },
      ]),
    ).toBe("exercice");
  });
});
