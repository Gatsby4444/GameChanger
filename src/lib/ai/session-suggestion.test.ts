import { describe, expect, it } from "vitest";
import { resolveSessionSuggestion, suggestionOffer } from "./session-suggestion";

const s1 = { id: "id-1", title: "Intégrales généralisées", date: "2026-12-03" };
const labels = new Map([["S1", s1]]);

describe("suggestion de séance", () => {
  it("retrouve la séance existante proposée", () => {
    expect(
      resolveSessionSuggestion({ choix: "existante", seance: "s1 ", titre: "Intégrales" }, labels),
    ).toEqual({
      match: s1,
      suggestedTitle: "Intégrales",
    });
  });
  it("ignore une étiquette inventée et garde le titre proposé", () => {
    expect(
      resolveSessionSuggestion(
        { choix: "existante", seance: "S9", titre: "Suites récurrentes" },
        labels,
      ),
    ).toEqual({
      match: null,
      suggestedTitle: "Suites récurrentes",
    });
  });
  it("nouvelle séance : pas de correspondance, titre nettoyé", () => {
    expect(
      resolveSessionSuggestion(
        { choix: "nouvelle", seance: "S1", titre: "  Grafcet   :  divergences " },
        labels,
      ),
    ).toEqual({
      match: null,
      suggestedTitle: "Grafcet : divergences",
    });
    expect(
      resolveSessionSuggestion({ choix: "nouvelle", seance: "", titre: " " }, labels)
        .suggestedTitle,
    ).toBeNull();
  });
});

describe("bandeau de suggestion", () => {
  const blank = { sessionChoice: "new", newTitle: "" };
  it("aucune suggestion : rien", () => {
    expect(suggestionOffer(null, blank)).toBeNull();
  });
  it("propose la séance existante tant qu'elle n'est pas choisie", () => {
    const suggestion = { match: s1, suggestedTitle: "Intégrales" };
    expect(suggestionOffer(suggestion, blank)).toEqual({ kind: "existing", session: s1 });
    expect(suggestionOffer(suggestion, { sessionChoice: "id-1", newTitle: "" })).toBeNull();
  });
  it("propose une nouvelle séance tant que le titre n'est pas repris", () => {
    const suggestion = { match: null, suggestedTitle: "Suites récurrentes" };
    expect(suggestionOffer(suggestion, { sessionChoice: "id-1", newTitle: "" })).toEqual({
      kind: "new",
      title: "Suites récurrentes",
    });
    expect(
      suggestionOffer(suggestion, { sessionChoice: "new", newTitle: "Suites récurrentes " }),
    ).toBeNull();
  });
  it("ni séance ni titre : rien", () => {
    expect(suggestionOffer({ match: null, suggestedTitle: null }, blank)).toBeNull();
  });
});
