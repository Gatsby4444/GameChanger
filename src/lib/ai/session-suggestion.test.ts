import { describe, expect, it } from "vitest";
import { resolveSessionSuggestion } from "./session-suggestion";

const s1 = { id: "id-1", title: "Intégrales généralisées", date: "2026-12-03" };
const labels = new Map([["S1", s1]]);

describe("suggestion de séance", () => {
  it("retrouve la séance existante proposée", () => {
    expect(
      resolveSessionSuggestion(
        { choix: "existante", seance: "s1 ", titre: "Intégrales", fiche: "TD 3" },
        labels,
      ),
    ).toEqual({
      match: s1,
      suggestedTitle: "Intégrales",
      noteTitle: "TD 3",
    });
  });
  it("ignore une étiquette inventée et garde le titre proposé", () => {
    expect(
      resolveSessionSuggestion(
        { choix: "existante", seance: "S9", titre: "Suites récurrentes", fiche: "TD 3" },
        labels,
      ),
    ).toEqual({
      match: null,
      suggestedTitle: "Suites récurrentes",
      noteTitle: "TD 3",
    });
  });
  it("nouvelle séance : pas de correspondance, titre nettoyé", () => {
    expect(
      resolveSessionSuggestion(
        { choix: "nouvelle", seance: "S1", titre: "  Grafcet   :  divergences ", fiche: "TD 3" },
        labels,
      ),
    ).toEqual({
      match: null,
      suggestedTitle: "Grafcet : divergences",
      noteTitle: "TD 3",
    });
    expect(
      resolveSessionSuggestion({ choix: "nouvelle", seance: "", titre: " ", fiche: "TD 3" }, labels)
        .suggestedTitle,
    ).toBeNull();
  });
});
