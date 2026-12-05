import { describe, expect, it } from "vitest";
import {
  extractSearchWords,
  foldForSearch,
  shouldRetitle,
  threadAuthorLabel,
  threadDisplayTitle,
} from "./threads";

describe("modules : mots de recherche", () => {
  it("sans accents ni majuscules, sans mots vides, sans doublons", () => {
    expect(
      extractSearchWords("C'est quoi le CRITÈRE de Riemann ? Et le critère de d'Alembert"),
    ).toEqual(["critere", "riemann", "alembert"]);
  });
  it("garde les nombres et limite le nombre de mots", () => {
    expect(extractSearchWords("exercice 12 page 345")).toEqual(["exercice", "page", "345"]);
    expect(extractSearchWords("un deux trois quatre cinq six sept huit neuf dix onze", 3)).toEqual([
      "deux",
      "trois",
      "quatre",
    ]);
  });
  it("une question faite de mots vides ne donne rien", () => {
    expect(extractSearchWords("pourquoi ? comment ?")).toEqual([]);
  });
  it("minuscules, accents retirés", () => {
    expect(foldForSearch("Équation DÉRIVÉE")).toBe("equation derivee");
  });
});

describe("modules : titre", () => {
  it("après la 1re question, puis toutes les 4", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 9].map(shouldRetitle)).toEqual([
      false,
      true,
      false,
      false,
      false,
      true,
      false,
      true,
    ]);
  });
  it("titre de l'IA, sinon début de la 1re question", () => {
    expect(threadDisplayTitle("Critère de Riemann", "x")).toBe("Critère de Riemann");
    expect(threadDisplayTitle(null, "  Pourquoi   a > 1 ? ")).toBe("Pourquoi a > 1 ?");
    expect(threadDisplayTitle(null, "a".repeat(200))).toHaveLength(80);
    expect(threadDisplayTitle("  ", null)).toBe("Question sans titre");
  });
});

describe("modules : auteur affiché", () => {
  it("anonyme pour la classe, jamais de prénom", () => {
    expect(threadAuthorLabel({ isMine: false, anonymous: true, authorName: null })).toBe("Anonyme");
    expect(threadAuthorLabel({ isMine: false, anonymous: false, authorName: "Léo" })).toBe("Léo");
    expect(threadAuthorLabel({ isMine: true, anonymous: true, authorName: null })).toBe(
      "Toi (anonyme pour la classe)",
    );
  });
});
