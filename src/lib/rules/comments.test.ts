import { describe, expect, it } from "vitest";
import {
  activitySentence,
  buildCommentThreads,
  commentAuthorLabel,
  commentCountLabel,
  replyMention,
  type CommentData,
} from "./comments";

function comment(
  id: string,
  parentId: string | null,
  at: string,
  extra: Partial<CommentData> = {},
): CommentData {
  return {
    id,
    parentId,
    body: id,
    createdAt: at,
    authorName: "Inès",
    authorAvatarUrl: null,
    authorAnonymous: false,
    isNoteAuthor: false,
    isMine: false,
    canDelete: false,
    replyToName: null,
    replyToAnonymous: false,
    helpedMe: false,
    reactions: { counts: {}, mine: null },
    ...extra,
  };
}

describe("fils de commentaires", () => {
  it("range les réponses sous leur commentaire de tête, dans l'ordre d'arrivée", () => {
    const threads = buildCommentThreads([
      comment("r2", "c1", "2026-12-06T10:05:00Z"),
      comment("c2", null, "2026-12-06T10:02:00Z"),
      comment("c1", null, "2026-12-06T10:00:00Z"),
      comment("r1", "c1", "2026-12-06T10:01:00Z"),
    ]);
    expect(threads.map((t) => [t.comment.id, t.replies.map((r) => r.id)])).toEqual([
      ["c1", ["r1", "r2"]],
      ["c2", []],
    ]);
  });

  it("une réponse dont le commentaire de tête a disparu n'est pas montrée", () => {
    expect(buildCommentThreads([comment("r1", "absent", "2026-12-06T10:00:00Z")])).toEqual([]);
  });
});

describe("libellés des commentaires", () => {
  it("auteur anonyme : jamais de prénom", () => {
    expect(commentAuthorLabel({ authorName: null, authorAnonymous: true, isMine: false })).toBe(
      "Anonyme",
    );
    expect(commentAuthorLabel({ authorName: null, authorAnonymous: true, isMine: true })).toBe(
      "Toi · anonyme",
    );
    expect(commentAuthorLabel({ authorName: "Léo", authorAnonymous: false, isMine: false })).toBe(
      "Léo",
    );
  });

  it("mention en tête d'une réponse", () => {
    expect(
      replyMention({ parentId: null, replyToName: "Léo", replyToAnonymous: false }),
    ).toBeNull();
    expect(replyMention({ parentId: "c1", replyToName: "Léo", replyToAnonymous: false })).toBe(
      "@Léo",
    );
    expect(replyMention({ parentId: "c1", replyToName: null, replyToAnonymous: true })).toBe(
      "@Anonyme",
    );
  });

  it("nombre de commentaires", () => {
    expect(commentCountLabel(0)).toBe("Commenter");
    expect(commentCountLabel(1)).toBe("1 commentaire");
    expect(commentCountLabel(3)).toBe("3 commentaires");
  });

  it("phrase de l'Activité, sans prénom pour l'auteur anonyme", () => {
    expect(activitySentence("note_comment", { name: "Inès", anonymous: false })).toEqual({
      actor: "Inès",
      action: "a commenté ta fiche",
    });
    expect(activitySentence("comment_reply", { name: null, anonymous: true }).actor).toBe(
      "L'auteur anonyme de la fiche",
    );
  });
});

describe("Activité : « ça m'a aidé »", () => {
  it("ne promet pas d'XP (la base peut ne rien donner au-delà des plafonds)", () => {
    const sentence = activitySentence("comment_helpful", { name: "Inès", anonymous: false });
    expect(sentence.action).toBe("a trouvé ta réponse utile");
    expect(sentence.action).not.toMatch(/XP/);
  });
});
