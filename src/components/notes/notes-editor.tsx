"use client";

import { useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import { ERROR_MESSAGES } from "@/lib/errors";
import { Menu, MenuItem } from "@/components/overlay";
import { Notice, Spinner, cx } from "@/components/ui";
import { IconChecklist, IconListBullet, IconSparkle, IconUndo } from "@/components/icons";

// Écrire une fiche comme dans l'app Notes : styles de paragraphe (bouton « Aa »),
// gras / italique / barré, listes, listes à cocher, et « Réorganiser avec l'IA »
// qui remet en forme un texte collé (Word…) sans rien ajouter ni retirer.
// « Réorganiser » ne sert qu'une fois par version du texte : remettre en forme un
// texte déjà remis en forme ne change rien et consomme le quota. Ensuite :
// « Réessayer » repart du texte d'ORIGINE, « Annuler » le rend. Dès que l'élève
// modifie le texte, c'est un nouveau texte : le bouton « Réorganiser » revient.
// Le texte est gardé en Markdown : c'est ce que le salon affiche et ce que l'IA lit.

const toolButton =
  "flex size-11 shrink-0 items-center justify-center rounded-lg text-ink hover:bg-surface aria-pressed:bg-ink aria-pressed:text-white disabled:opacity-40";

export function NotesEditor({
  initialMarkdown,
  onChange,
}: {
  initialMarkdown: string;
  onChange: (markdown: string) => void;
}) {
  const [reformatting, setReformatting] = useState(false);
  /** Texte de l'élève avant la première remise en forme (null : jamais remis en forme). */
  const [original, setOriginal] = useState<string | null>(null);
  /** Le bandeau « Réessayer / Annuler » : tant que l'élève n'a pas retouché le résultat. */
  const [offerRetry, setOfferRetry] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Vrai pendant que l'éditeur reçoit un texte de l'IA (pas une frappe de l'élève). */
  const applying = useRef(false);

  const editor = useEditor({
    // Rendu seulement dans le navigateur (évite un décalage avec le HTML du serveur).
    immediatelyRender: false,
    extensions: [
      // Pas de souligné ni de lien : le Markdown affiché dans le salon ne les garde pas.
      StarterKit.configure({ underline: false, link: false }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: "Écris tes notes… (formules : $x^2$)" }),
      Markdown,
    ],
    content: initialMarkdown,
    contentType: "markdown",
    editorProps: { attributes: { class: "md tiptap", "aria-label": "Tes notes" } },
    onUpdate: ({ editor: current }) => {
      onChange(current.getMarkdown());
      // L'élève modifie le texte : « Réessayer » et « Annuler » effaceraient ses
      // modifications (ils disparaissent), et ce nouveau texte peut être réorganisé.
      if (!applying.current) {
        setOfferRetry(false);
        setOriginal(null);
      }
    },
  });

  const replaceText = (markdown: string) => {
    if (!editor) return;
    applying.current = true;
    editor.commands.setContent(markdown, { contentType: "markdown", emitUpdate: true });
    applying.current = false;
  };

  /** Remet en forme `text` (le texte affiché, ou l'original pour « Réessayer »). */
  const reformat = async (text: string) => {
    if (!editor || reformatting) return;
    setError(null);
    setReformatting(true);
    try {
      const response = await fetch("/api/notes/reformat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const body = (await response.json().catch(() => null)) as {
        text?: unknown;
        message?: unknown;
      } | null;
      if (!response.ok || typeof body?.text !== "string") {
        setError(typeof body?.message === "string" ? body.message : ERROR_MESSAGES.ai_unavailable);
        return;
      }
      setOriginal((previous) => previous ?? text);
      replaceText(body.text);
      setOfferRetry(true);
    } catch {
      setError(ERROR_MESSAGES.ai_unavailable);
    } finally {
      setReformatting(false);
    }
  };

  const undoReformat = () => {
    if (original === null) return;
    replaceText(original);
    setOriginal(null);
    setOfferRetry(false);
  };

  return (
    <div className="notes-editor flex min-h-0 flex-1 flex-col">
      {/* Les styles en haut : toujours à portée, même quand le clavier couvre le bas. */}
      {editor ? (
        <Toolbar
          editor={editor}
          onReformat={() => void reformat(editor.getMarkdown())}
          busy={reformatting}
          done={original !== null}
        />
      ) : null}
      <div className="relative min-h-0 flex-1 overflow-y-auto px-1 pb-2">
        {reformatting ? (
          <div className="bg-bg/80 absolute inset-0 z-10 flex items-center justify-center gap-2 text-sm font-medium">
            <Spinner />
            L&apos;IA remet ton texte en forme…
          </div>
        ) : null}
        <EditorContent editor={editor} />
      </div>
      {offerRetry && original !== null ? (
        <div className="bg-accent-soft mb-2 flex items-center gap-1 rounded-lg py-1 pr-1 pl-3 text-sm">
          <span className="min-w-0 flex-1">Remis en forme par l&apos;IA.</span>
          <button
            type="button"
            disabled={reformatting}
            onClick={() => void reformat(original)}
            className="hover:bg-bg/60 inline-flex min-h-11 items-center rounded-md px-2.5 font-medium disabled:opacity-40"
          >
            Réessayer
          </button>
          <button
            type="button"
            disabled={reformatting}
            onClick={undoReformat}
            className="hover:bg-bg/60 inline-flex min-h-11 items-center gap-1.5 rounded-md px-2.5 font-medium disabled:opacity-40"
          >
            <IconUndo size={16} />
            Annuler
          </button>
        </div>
      ) : null}
      {error ? (
        <div className="mb-2">
          <Notice>{error}</Notice>
        </div>
      ) : null}
    </div>
  );
}

function Toolbar({
  editor,
  onReformat,
  busy,
  done,
}: {
  editor: Editor;
  onReformat: () => void;
  busy: boolean;
  /** Déjà remis en forme : le bouton ne resservirait à rien. */
  done: boolean;
}) {
  // Relu à chaque changement de sélection : les boutons montrent le style actif.
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bullet: current.isActive("bulletList"),
      ordered: current.isActive("orderedList"),
      task: current.isActive("taskList"),
      empty: current.isEmpty,
    }),
  });
  const chain = () => editor.chain().focus();

  return (
    <div className="border-line -mx-1 mb-1 flex shrink-0 items-center gap-1 border-b pb-1">
      <Menu
        label="Styles du texte"
        side="top"
        align="left"
        triggerClassName={cx(toolButton, "w-12 text-[17px] font-semibold")}
        trigger={<span aria-hidden="true">Aa</span>}
      >
        {(close) => (
          <>
            <div className="grid grid-cols-4 gap-1 p-1">
              {(
                [
                  ["Gras", "font-bold", () => chain().toggleBold().run(), "bold"],
                  ["Italique", "italic", () => chain().toggleItalic().run(), "italic"],
                  ["Barré", "line-through", () => chain().toggleStrike().run(), "strike"],
                  ["Code", "font-mono", () => chain().toggleCode().run(), "code"],
                ] as const
              ).map(([label, style, run, mark]) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label}
                  aria-pressed={editor.isActive(mark)}
                  onClick={() => run()}
                  className={cx(
                    "border-line aria-pressed:bg-ink flex min-h-11 items-center justify-center rounded-md border text-[15px] aria-pressed:text-white",
                    style,
                  )}
                >
                  {label === "Code" ? "</>" : label[0]}
                </button>
              ))}
            </div>
            {(
              [
                ["Titre", "text-[20px] font-bold", () => chain().toggleHeading({ level: 1 }).run()],
                [
                  "En-tête",
                  "text-[17px] font-semibold",
                  () => chain().toggleHeading({ level: 2 }).run(),
                ],
                [
                  "Sous-en-tête",
                  "text-[15px] font-semibold",
                  () => chain().toggleHeading({ level: 3 }).run(),
                ],
                ["Corps", "text-[15px]", () => chain().setParagraph().run()],
                ["Citation", "text-[15px] italic", () => chain().toggleBlockquote().run()],
              ] as const
            ).map(([label, style, run]) => (
              <MenuItem
                key={label}
                onSelect={() => {
                  run();
                  close();
                }}
              >
                <span className={style}>{label}</span>
              </MenuItem>
            ))}
          </>
        )}
      </Menu>
      <button
        type="button"
        aria-label="Liste à cocher"
        aria-pressed={state.task}
        onClick={() => chain().toggleTaskList().run()}
        className={toolButton}
      >
        <IconChecklist size={20} />
      </button>
      <button
        type="button"
        aria-label="Liste à puces"
        aria-pressed={state.bullet}
        onClick={() => chain().toggleBulletList().run()}
        className={toolButton}
      >
        <IconListBullet size={20} />
      </button>
      <button
        type="button"
        aria-label="Liste numérotée"
        aria-pressed={state.ordered}
        onClick={() => chain().toggleOrderedList().run()}
        className={cx(toolButton, "text-[15px] font-semibold")}
      >
        1.
      </button>
      <button
        type="button"
        onClick={onReformat}
        aria-label="Réorganiser avec l'IA"
        title={
          done
            ? "Déjà réorganisé. Modifie ton texte pour pouvoir le réorganiser à nouveau."
            : "Réorganiser avec l'IA : remet ton texte en forme sans le changer"
        }
        disabled={busy || done || state.empty}
        className="text-accent hover:bg-accent-soft ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-[14px] font-semibold disabled:opacity-40"
      >
        {busy ? <Spinner /> : <IconSparkle size={18} />}
        Réorganiser
      </button>
    </div>
  );
}
