import { describe, expect, it } from "vitest";
import {
  extractSearchWords,
  foldForSearch,
  shouldRetitle,
  newQuestionAudience,
  threadListAuthor,
  threadSubtitle,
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
  it("aux 3 premières questions (titre encore vague), puis toutes les 4", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 9].map(shouldRetitle)).toEqual([
      false,
      true,
      true,
      true,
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
  const base = { isMine: false, shared: true, anonymous: false, authorName: "Léo" };
  it("anonyme pour la classe, jamais de prénom", () => {
    expect(threadSubtitle({ ...base, anonymous: true, authorName: null })).toBe("Question anonyme");
    expect(threadListAuthor({ ...base, anonymous: true, authorName: null })).toBe("Anonyme");
    expect(threadSubtitle(base)).toBe("Question de Léo");
  });
  it("pour l'auteur : qui peut lire sa question", () => {
    const mine = { ...base, isMine: true };
    expect(threadSubtitle({ ...mine, shared: false })).toBe("Ta question · privée");
    expect(threadSubtitle({ ...mine, anonymous: true })).toBe(
      "Ta question · anonyme pour la classe",
    );
    expect(threadListAuthor(mine)).toBe("Ta question");
    expect(newQuestionAudience(false, true)).toBe("Privée");
    expect(newQuestionAudience(true, true)).toBe("Visible par ta classe, sans ton prénom");
  });
});
