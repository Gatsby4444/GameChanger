import { describe, expect, it } from "vitest";
import {
  formatInviteCode,
  formatInviteCodeInput,
  isValidInviteCode,
  normalizeInviteCode,
} from "./invite-code";
import {
  dayInTimeZone,
  formatClock,
  formatDuration,
  formatRelative,
  formatSessionDate,
} from "./time";
import { onPageReturn, presenceTargets } from "./focus-clock";
import { UNREADABLE_MARKER, classifyTranscription } from "./transcription";
import { safeNextPath } from "./redirect";
import { formatSources, noteLabel } from "./sources";
import { pickDefaultSession } from "./session-default";
import { noteFileBase, noteFileName, thumbnailPathOf } from "./files";
import { SECTION_LETTERS, parseSection } from "./channels";
import { reformatKeepsContent, unwrapMarkdown } from "./reformat";
import { friendLinkPath, normalizeHandle } from "./handle";

describe("séance présélectionnée à l'ajout d'une fiche", () => {
  const sessions = [
    { id: "s-today-late", date: "2026-12-05" },
    { id: "s-today-early", date: "2026-12-05" },
    { id: "s-old", date: "2026-12-03" },
  ];
  it("la séance demandée dans l'adresse gagne, et rien n'est suggéré", () => {
    expect(pickDefaultSession(sessions, "2026-12-05", "s-old")).toEqual({
      sessionId: "s-old",
      chosenByStudent: true,
    });
  });
  it("sinon la séance du jour la plus récente", () => {
    expect(pickDefaultSession(sessions, "2026-12-05", undefined)).toEqual({
      sessionId: "s-today-late",
      chosenByStudent: false,
    });
  });
  it("une séance demandée inconnue est ignorée", () => {
    expect(pickDefaultSession(sessions, "2026-12-05", "autre-salon")).toEqual({
      sessionId: "s-today-late",
      chosenByStudent: false,
    });
  });
  it("pas de séance aujourd'hui (minuit passé) : nouvelle séance", () => {
    expect(pickDefaultSession(sessions, "2026-12-06", undefined)).toEqual({
      sessionId: null,
      chosenByStudent: false,
    });
  });
});

describe("code d'invitation", () => {
  it("normalise la casse, les tirets et les espaces", () => {
    expect(normalizeInviteCode(" abc-def ")).toBe("ABCDEF");
    expect(normalizeInviteCode("vba 234")).toBe("VBA234");
  });
  it("refuse les caractères ambigus et les mauvaises longueurs", () => {
    expect(isValidInviteCode("VBA-234")).toBe(true);
    expect(isValidInviteCode("VB0-234")).toBe(false);
    expect(isValidInviteCode("OIL-234")).toBe(false);
    expect(isValidInviteCode("VBA-23")).toBe(false);
  });
  it("affiche XXX-XXX, y compris pendant la saisie", () => {
    expect(formatInviteCode("vba234")).toBe("VBA-234");
    expect(formatInviteCodeInput("vb")).toBe("VB");
    expect(formatInviteCodeInput("vba2")).toBe("VBA-2");
    expect(formatInviteCodeInput("vba-2345678")).toBe("VBA-234");
  });
});

describe("temps", () => {
  it("chrono HH:MM:SS", () => {
    expect(formatClock(0)).toBe("00:00:00");
    expect(formatClock(3_725_999)).toBe("01:02:05");
    expect(formatClock(-5)).toBe("00:00:00");
    expect(formatClock(100 * 3600 * 1000)).toBe("100:00:00");
  });
  it("durées lisibles", () => {
    expect(formatDuration(59)).toBe("0 min");
    expect(formatDuration(45 * 60)).toBe("45 min");
    expect(formatDuration(2 * 3600)).toBe("2 h");
    expect(formatDuration(2 * 3600 + 5 * 60)).toBe("2 h 05");
  });
  it("jour dans le fuseau de Paris, autour de minuit et au changement d'heure", () => {
    // 23 h 30 UTC le 31 décembre = 0 h 30 le 1er janvier à Paris (UTC+1).
    expect(dayInTimeZone(new Date("2026-12-31T23:30:00Z"), "Europe/Paris")).toBe("2027-01-01");
    expect(dayInTimeZone(new Date("2026-12-31T22:30:00Z"), "Europe/Paris")).toBe("2026-12-31");
    // Heure d'été : 22 h 30 UTC le 30 juin = 0 h 30 le 1er juillet à Paris (UTC+2).
    expect(dayInTimeZone(new Date("2026-06-30T22:30:00Z"), "Europe/Paris")).toBe("2026-07-01");
    // 29 février.
    expect(dayInTimeZone(new Date("2028-02-29T12:00:00Z"), "Europe/Paris")).toBe("2028-02-29");
  });
  it("date de séance en français", () => {
    expect(formatSessionDate("2026-12-01")).toBe("Mar. 1 déc.");
    expect(formatSessionDate("2028-02-29")).toBe("Mar. 29 févr.");
    expect(formatSessionDate("pas une date")).toBe("pas une date");
  });
  it("temps relatif", () => {
    const now = new Date("2026-12-05T12:00:00Z");
    expect(formatRelative(new Date("2026-12-05T11:59:30Z"), now)).toBe("à l'instant");
    expect(formatRelative(new Date("2026-12-05T11:57:00Z"), now)).toBe("il y a 3 min");
    expect(formatRelative(new Date("2026-12-05T09:00:00Z"), now)).toBe("il y a 3 h");
    expect(formatRelative(new Date("2026-12-01T12:00:00Z"), now)).toBe("il y a 4 j");
  });
});

describe("mode focus : retour sur la page", () => {
  const limit = 60_000;
  it("continue si l'absence dure 60 s ou moins", () => {
    expect(onPageReturn(1_000, 61_000, limit)).toEqual({ kind: "continue" });
  });
  it("termine la session à l'instant du départ au-delà de 60 s", () => {
    expect(onPageReturn(1_000, 61_001, limit)).toEqual({ kind: "ended", endedAt: 1_000 });
  });
  it("annonce la présence selon la visibilité choisie", () => {
    expect(presenceTargets("class", "g1", ["g1", "g2"])).toEqual(["g1"]);
    expect(presenceTargets("groups", "g1", ["g1", "g2"])).toEqual(["g1", "g2"]);
    expect(presenceTargets("nobody", "g1", ["g1", "g2"])).toEqual([]);
    expect(presenceTargets("contacts", "g1", ["g1", "g2"])).toEqual(["g1", "g2"]);
  });
});

describe("transcription lisible ou non", () => {
  it("accepte un texte normal, même avec un passage illisible", () => {
    const text =
      "## Définition\nSoit $f$ continue sur un intervalle. On dit que l'intégrale converge si la limite existe. [illisible] fin.";
    expect(classifyTranscription(text)).toBe("ready");
  });
  it("refuse le marqueur, le vide, le trop court et le majoritairement illisible", () => {
    expect(classifyTranscription(UNREADABLE_MARKER)).toBe("unreadable");
    expect(classifyTranscription("   ")).toBe("unreadable");
    expect(classifyTranscription("Bonjour")).toBe("unreadable");
    expect(
      classifyTranscription(
        "mot un deux trois quatre cinq six sept huit [illisible] [illisible] [illisible]",
      ),
    ).toBe("unreadable");
  });
});

describe("redirection après connexion", () => {
  it("n'accepte que les chemins du site", () => {
    expect(safeNextPath("/g/123")).toBe("/g/123");
    expect(safeNextPath("/j/abc?x=1")).toBe("/j/abc?x=1");
    expect(safeNextPath("//evil.com")).toBe("/");
    expect(safeNextPath("/\\evil.com")).toBe("/");
    expect(safeNextPath("https://evil.com")).toBe("/");
    expect(safeNextPath("/login")).toBe("/");
    expect(safeNextPath(null)).toBe("/");
  });
});

describe("sources du cours", () => {
  const notes = new Map([
    ["n1", { authorName: "Léo", isTeacherDoc: false }],
    ["n2", { authorName: "Inès", isTeacherDoc: false }],
    ["n3", { authorName: "Yanis", isTeacherDoc: true }],
  ]);
  it("élide devant une voyelle, pas devant Y", () => {
    expect(noteLabel({ authorName: "Inès", isTeacherDoc: false })).toBe("fiche d'Inès");
    expect(noteLabel({ authorName: "Yanis", isTeacherDoc: false })).toBe("fiche de Yanis");
  });
  it("liste les fiches et pages, ignore les fiches inconnues", () => {
    expect(
      formatSources(
        [
          { noteId: "n1", pages: [2, 1, 2] },
          { noteId: "n2", pages: [] },
          { noteId: "inconnue", pages: [1] },
          { noteId: "n3", pages: [1] },
        ],
        notes,
      ),
    ).toBe("fiche de Léo p. 1, 2 · fiche d'Inès · polycopié du prof p. 1");
  });
});

describe("préparation du Markdown", () => {
  it("transforme les repères de page en intertitres, sans toucher au reste", async () => {
    const { prepareMarkdown } = await import("./markdown");
    expect(prepareMarkdown("<!-- page 1 -->\n$a=1$\n<!--page 12-->\ntexte")).toBe(
      "\n###### Page 1\n\n$a=1$\n\n###### Page 12\n\ntexte",
    );
    expect(prepareMarkdown("pas de <!-- page 1 --> au milieu d'une ligne")).toBe(
      "pas de <!-- page 1 --> au milieu d'une ligne",
    );
  });
});

describe("filtre du charabia", () => {
  it("écarte le charabia évident", async () => {
    const { isGibberish } = await import("./guard");
    for (const text of ["", "ok", "????", "fjdkslqmp", "aaaaaaa", "qsdfghjklm zxcvbnmqwr", "   "]) {
      expect(isGibberish(text), text).toBe(true);
    }
  });
  it("laisse passer les vraies questions, courtes ou mathématiques", async () => {
    const { isGibberish } = await import("./guard");
    for (const text of [
      "c'est quoi le critère de Riemann ?",
      "et pour vendredi ?",
      "x^2 + 1 = 0 ?",
      "pourquoi α > 1",
      "Grafcet : c'est quoi une divergence en ET ?",
      "ex 3",
    ]) {
      expect(isGibberish(text), text).toBe(false);
    }
  });
});

describe("noms des fichiers téléchargés", () => {
  it("lisibles, sans accents ni espaces", () => {
    expect(
      noteFileBase({
        authorName: "Inès",
        sessionTitle: "Intégrales généralisées",
        isTeacherDoc: false,
      }),
    ).toBe("fiche-ines-integrales-generalisees");
    expect(noteFileBase({ authorName: "Léo", sessionTitle: "SED", isTeacherDoc: true })).toBe(
      "polycopie-sed",
    );
    expect(noteFileBase({ authorName: "", sessionTitle: "!!!", isTeacherDoc: false })).toBe(
      "fiche",
    );
  });
  it("fiche anonyme : jamais de prénom dans le nom du fichier", () => {
    expect(noteFileBase({ authorName: null, sessionTitle: "SED", isTeacherDoc: false })).toBe(
      "fiche-anonyme-sed",
    );
  });
  it("miniature rangée à côté de la page", () => {
    expect(thumbnailPathOf("g/s/n/2.jpg")).toBe("g/s/n/2.thumb.jpg");
    expect(thumbnailPathOf("g.1/s/n/10.jpeg")).toBe("g.1/s/n/10.thumb.jpg");
  });
  it("numéro de page seulement s'il y en a plusieurs", () => {
    expect(noteFileName("fiche-leo-sed", 2, 7, "jpg")).toBe("fiche-leo-sed-page-2.jpg");
    expect(noteFileName("fiche-leo-sed", 1, 1, "pdf")).toBe("fiche-leo-sed.pdf");
  });
});

describe("réorganiser un texte avec l'IA", () => {
  const before =
    "Grafcet\nune etape est active ou inactive\ntransition franchie si etape active et receptivite vraie";
  it("accepte une remise en forme qui garde le contenu", () => {
    const after =
      "# Grafcet\n\n- Une **étape** est active ou inactive.\n- Une transition est franchie si l'étape est active et la réceptivité vraie.";
    expect(reformatKeepsContent(before, after)).toBe(true);
  });
  it("refuse un texte raccourci ou allongé par l'IA", () => {
    expect(reformatKeepsContent(before, "# Grafcet\n\nRésumé : étapes et transitions.")).toBe(
      false,
    );
    expect(reformatKeepsContent(before, `${before}\n\n${before}`)).toBe(false);
    expect(reformatKeepsContent("", "x")).toBe(false);
  });
  it("retire l'emballage de code autour du texte", () => {
    expect(unwrapMarkdown("```markdown\n# Titre\n\ntexte\n```")).toBe("# Titre\n\ntexte");
    expect(unwrapMarkdown("  # Titre  ")).toBe("# Titre");
  });
});

describe("identifiant @", () => {
  it("met en forme ce que l'élève tape", () => {
    expect(normalizeHandle("@Chloé_4821")).toBe("chloe_4821");
    expect(normalizeHandle("  leo.m  ")).toBe("leo.m");
  });
  it("refuse ce qui n'est pas un identifiant", () => {
    expect(normalizeHandle("ab")).toBeNull();
    expect(normalizeHandle("_leo")).toBeNull();
    expect(normalizeHandle("léo martin")).toBeNull();
    expect(normalizeHandle("a".repeat(21))).toBeNull();
  });
  it("lien à partager", () => {
    expect(friendLinkPath("chloe_4821")).toBe("/ami/chloe_4821");
  });
});

describe("groupe d'une matière", () => {
  it("lettres de A à Z, rien d'autre", () => {
    expect(SECTION_LETTERS).toHaveLength(26);
    expect(SECTION_LETTERS[0]).toBe("A");
    expect(SECTION_LETTERS[25]).toBe("Z");
    expect(parseSection("b")).toBe("B");
    expect(parseSection("")).toBeNull();
    expect(parseSection("AA")).toBeNull();
    expect(parseSection("é")).toBeNull();
  });
});
