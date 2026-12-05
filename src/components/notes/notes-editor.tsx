"use client";

import { useState } from "react";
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
  const [before, setBefore] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    onUpdate: ({ editor: current }) => onChange(current.getMarkdown()),
  });

  const reformat = async () => {
    if (!editor || reformatting) return;
    const text = editor.getMarkdown();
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
      setBefore(text);
      editor.commands.setContent(body.text, { contentType: "markdown", emitUpdate: true });
    } catch {
      setError(ERROR_MESSAGES.ai_unavailable);
    } finally {
      setReformatting(false);
    }
  };

  const undoReformat = () => {
    if (!editor || before === null) return;
    editor.commands.setContent(before, { contentType: "markdown", emitUpdate: true });
    setBefore(null);
  };

  return (
    <div className="notes-editor flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1 overflow-y-auto px-1 pb-2">
        {reformatting ? (
          <div className="bg-bg/80 absolute inset-0 z-10 flex items-center justify-center gap-2 text-sm font-medium">
            <Spinner />
            L&apos;IA remet ton texte en forme…
          </div>
        ) : null}
        <EditorContent editor={editor} />
      </div>
      {before !== null ? (
        <div className="bg-accent-soft mb-2 flex items-center gap-2 rounded-lg py-1 pr-1 pl-3 text-sm">
          <span className="flex-1">Texte remis en forme par l&apos;IA.</span>
          <button
            type="button"
            onClick={undoReformat}
            className="hover:bg-bg/60 inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 font-medium"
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
      {editor ? (
        <Toolbar editor={editor} onReformat={() => void reformat()} busy={reformatting} />
      ) : null}
    </div>
  );
}

function Toolbar({
  editor,
  onReformat,
  busy,
}: {
  editor: Editor;
  onReformat: () => void;
  busy: boolean;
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
    <div className="border-line flex shrink-0 items-center gap-1 border-t pt-1.5">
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
        title="Réorganiser avec l'IA : remet ton texte en forme sans le changer"
        disabled={busy || state.empty}
        className="text-accent hover:bg-accent-soft ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-[14px] font-semibold disabled:opacity-40"
      >
        {busy ? <Spinner /> : <IconSparkle size={18} />}
        Réorganiser
      </button>
    </div>
  );
}
