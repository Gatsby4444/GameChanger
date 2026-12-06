"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import imageCompression from "browser-image-compression";
import { createNoteAction, createSessionAction } from "@/app/actions/notes";
import { getBrowserClient } from "@/lib/supabase/browser";
import { ERROR_MESSAGES } from "@/lib/errors";
import { UPLOAD, POINTS_COPY, SUGGESTION } from "@/config/app";
import {
  requestSessionSuggestion,
  type SuggestionInput,
} from "@/lib/ai/session-suggestion-request";
import type { SessionSuggestion } from "@/lib/ai/session-suggestion";
import { formatSessionDate } from "@/lib/rules/time";
import {
  FullScreen,
  MenuSwitch,
  ScreenBar,
  forgetOverlay,
  iconButtonClass,
  useKeyboardOpen,
  useOverlay,
} from "@/components/overlay";
import { NotesEditor } from "./notes-editor";
import { Badge, Button, Field, Notice, Spinner, TextArea, TextInput, cx } from "@/components/ui";
import { IconCamera, IconChevronLeft, IconClose, IconFile, IconText } from "@/components/icons";
import { settle } from "@/lib/settle";

// Ajouter une fiche, en plein écran et en 2 étapes (conseil de mentor, choix de Jay) :
//   1. le contenu (photos, PDF ou texte) ;
//   2. où le ranger : la séance proposée par l'IA est déjà cochée, l'élève a le
//      dernier mot ; pour une nouvelle séance, le titre est proposé par l'IA.
// Pendant l'étape 1, l'IA lit déjà la 1re photo (ou le texte) en arrière-plan.

export const ADD_NOTE_OVERLAY = "ajouter";

type SessionOption = { id: string; title: string; date: string };
type Mode = "photo" | "pdf" | "text";

const MODES: { value: Mode; label: string; Icon: typeof IconCamera }[] = [
  { value: "photo", label: "Photos", Icon: IconCamera },
  { value: "pdf", label: "PDF", Icon: IconFile },
  { value: "text", label: "Texte", Icon: IconText },
];

/** Séances montrées à l'étape 2 (les plus récentes), plus celle qui est cochée. */
const VISIBLE_SESSIONS = 5;

class UploadError extends Error {
  constructor(readonly code: keyof typeof ERROR_MESSAGES) {
    super(code);
  }
}

async function prepareImage(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new UploadError("unsupported_file");
  try {
    return await imageCompression(file, {
      maxSizeMB: UPLOAD.maxImageMb,
      maxWidthOrHeight: UPLOAD.maxImageWidthOrHeight,
      useWebWorker: true,
      fileType: "image/jpeg",
      initialQuality: 0.85,
    });
  } catch {
    // Format que le navigateur ne sait pas décoder (HEIC sur ordinateur, par exemple).
    throw new UploadError("unsupported_file");
  }
}

/** Petite version d'une photo pour les éventails du salon ; null si impossible. */
async function prepareThumbnail(file: File): Promise<Blob | null> {
  try {
    return await imageCompression(file, {
      maxSizeMB: UPLOAD.thumbnailMaxMb,
      maxWidthOrHeight: UPLOAD.thumbnailMaxSide,
      useWebWorker: true,
      fileType: "image/jpeg",
      initialQuality: 0.75,
    });
  } catch {
    return null;
  }
}

/** Bouton qui ouvre l'écran d'ajout (l'écran lui-même est posé une fois dans la page). */
export function AddNoteTrigger({
  children,
  className,
  variant = "primary",
  size = "md",
  label,
}: {
  children: ReactNode;
  className?: string;
  variant?: "primary" | "secondary";
  size?: "sm" | "md" | "lg";
  /** Nom lu par les lecteurs d'écran quand le bouton n'a qu'une icône. */
  label?: string;
}) {
  const { show } = useOverlay(ADD_NOTE_OVERLAY);
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      aria-label={label}
      onClick={() => show()}
    >
      {children}
    </Button>
  );
}

export function AddNoteFlow(props: {
  groupId: string;
  channelId: string;
  channelName: string;
  sessions: SessionOption[];
  /** Séance cochée au départ (`null` = « Nouvelle séance »), décidée par la page. */
  defaultSessionId: string | null;
  /** Faux quand l'élève vient d'une séance précise : on ne lui propose rien. */
  suggestSession: boolean;
  today: string;
  /** Séance affichée par la page (pour simplement la rafraîchir après l'ajout). */
  currentSessionId?: string;
}) {
  const { open, hide } = useOverlay(ADD_NOTE_OVERLAY);
  if (!open) return null;
  // Monté à chaque ouverture : le formulaire repart de zéro.
  return <AddNoteScreen {...props} onClose={hide} />;
}

function AddNoteScreen({
  groupId,
  channelId,
  channelName,
  sessions,
  defaultSessionId,
  suggestSession,
  today,
  currentSessionId,
  onClose,
}: Parameters<typeof AddNoteFlow>[0] & { onClose: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [mode, setMode] = useState<Mode>("photo");
  const [photos, setPhotos] = useState<File[]>([]);
  const [pdf, setPdf] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [context, setContext] = useState("");
  const [noteTitle, setNoteTitle] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [showContext, setShowContext] = useState(false);
  const [sessionChoice, setSessionChoice] = useState<string>(defaultSessionId ?? "new");
  const [newDate, setNewDate] = useState(today);
  const [newTitle, setNewTitle] = useState("");
  const [suggestion, setSuggestion] = useState<SessionSuggestion | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // L'élève a lui-même choisi la séance ou tapé un titre : la suggestion ne l'écrase plus.
  const touched = useRef({ session: false, title: false, noteTitle: false });
  const asked = useRef(!suggestSession);
  // « Mode écriture » (comme l'app Notes) : clavier ouvert, on ne garde que le
  // champ en cours de saisie, sa barre d'outils juste au-dessus du clavier. Le reste
  // (onglets, autre champ, bouton Suivant) revient quand le clavier se ferme.
  const keyboard = useKeyboardOpen();
  const [typingIn, setTypingIn] = useState<"editor" | "context" | null>(null);
  const writing = step === 1 && keyboard ? typingIn : null;
  const writingText = writing === "editor" && mode === "text";

  const previews = useMemo(
    () => photos.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [photos],
  );
  useEffect(
    () => () => previews.forEach((preview) => URL.revokeObjectURL(preview.url)),
    [previews],
  );

  const applySuggestion = useCallback((result: SessionSuggestion | null) => {
    setSuggestion(result);
    setSuggesting(false);
    if (!result) return;
    if (!touched.current.title && result.suggestedTitle) setNewTitle(result.suggestedTitle);
    if (!touched.current.noteTitle && result.noteTitle) setNoteTitle(result.noteTitle);
    if (touched.current.session) return;
    if (result.match) setSessionChoice(result.match.id);
    else if (result.suggestedTitle) setSessionChoice("new");
  }, []);

  const askSuggestion = (input: SuggestionInput) => {
    if (asked.current) return;
    asked.current = true;
    setSuggesting(true);
    void requestSessionSuggestion(input).then(applySuggestion);
  };

  const addPhotos = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    const next = [...photos, ...Array.from(files)];
    if (next.length > UPLOAD.maxPages) setError(ERROR_MESSAGES.too_many_pages);
    setPhotos(next.slice(0, UPLOAD.maxPages));
    if (next[0]) askSuggestion({ channelId, kind: "photo", file: next[0] });
  };

  const changeText = (value: string) => {
    setText(value);
    if (value.trim().length >= SUGGESTION.textTriggerChars) {
      askSuggestion({ channelId, kind: "text", text: value });
    }
  };

  const contentReady =
    mode === "photo" ? photos.length > 0 : mode === "pdf" ? pdf !== null : text.trim().length >= 20;
  const sessionReady = sessionChoice !== "new" || newTitle.trim().length > 0;

  const goToStep2 = () => {
    if (!contentReady) return;
    // Texte court (sous le seuil de lecture express) : on demande au passage à l'étape 2.
    if (mode === "text" && text.trim().length >= SUGGESTION.textMinChars) {
      askSuggestion({ channelId, kind: "text", text });
    }
    setStep(2);
  };

  const chooseSession = (id: string) => {
    touched.current.session = true;
    setSessionChoice(id);
  };

  const submit = async () => {
    if (!contentReady || !sessionReady || progress) return;
    setError(null);
    const uploaded: string[] = [];
    const supabase = getBrowserClient();
    try {
      let sessionId = sessionChoice;
      if (sessionChoice === "new") {
        setProgress("Création de la séance…");
        const created = await settle(
          createSessionAction({ channelId, date: newDate, title: newTitle }),
        );
        if (!created.ok) throw new UploadError(created.code);
        sessionId = created.data.sessionId;
        setSessionChoice(sessionId);
      }
      const noteId = crypto.randomUUID();
      const folder = `${groupId}/${sessionId}/${noteId}`;
      const precisions = context.trim() || undefined;

      if (mode === "text") {
        setProgress("Publication…");
        const result = await settle(
          createNoteAction({
            source: "text",
            noteId,
            sessionId,
            context: precisions,
            title: noteTitle.trim() || undefined,
            anonymous,
            text,
          }),
        );
        if (!result.ok) throw new UploadError(result.code);
      } else {
        const files: { name: string; blob: Blob; type: string }[] = [];
        // Miniatures des photos (éventails du salon) : envoyées à côté, hors de la liste
        // des pages ; une miniature ratée n'empêche pas la publication.
        const thumbnails: { name: string; blob: Blob }[] = [];
        if (mode === "pdf" && pdf) {
          if (pdf.type !== "application/pdf") throw new UploadError("unsupported_file");
          if (pdf.size > UPLOAD.maxPdfBytes) throw new UploadError("file_too_large");
          files.push({ name: "1.pdf", blob: pdf, type: "application/pdf" });
        } else {
          for (const [index, photo] of photos.entries()) {
            setProgress(`Préparation de la photo ${index + 1}/${photos.length}…`);
            files.push({
              name: `${index + 1}.jpg`,
              blob: await prepareImage(photo),
              type: "image/jpeg",
            });
            const thumbnail = await prepareThumbnail(photo);
            if (thumbnail) thumbnails.push({ name: `${index + 1}.thumb.jpg`, blob: thumbnail });
          }
        }
        for (const [index, file] of files.entries()) {
          setProgress(`Envoi ${index + 1}/${files.length}…`);
          const path = `${folder}/${file.name}`;
          const { error: uploadError } = await supabase.storage
            .from(UPLOAD.bucket)
            .upload(path, file.blob, { contentType: file.type, upsert: false });
          if (uploadError) throw new UploadError("upload_failed");
          uploaded.push(path);
        }
        for (const thumbnail of thumbnails) {
          const path = `${folder}/${thumbnail.name}`;
          const { error: thumbError } = await supabase.storage
            .from(UPLOAD.bucket)
            .upload(path, thumbnail.blob, { contentType: "image/jpeg", upsert: false });
          if (!thumbError) uploaded.push(path);
        }
        setProgress("Publication…");
        const result = await settle(
          createNoteAction({
            source: mode,
            noteId,
            sessionId,
            context: precisions,
            title: noteTitle.trim() || undefined,
            anonymous,
            fileNames: files.map((file) => file.name),
          }),
        );
        if (!result.ok) throw new UploadError(result.code);
      }
      if (sessionId === currentSessionId) {
        onClose();
        router.refresh();
      } else {
        // Remplace l'écran d'ajout dans l'historique : « retour » ne le rouvre pas.
        forgetOverlay(ADD_NOTE_OVERLAY);
        router.replace(`/g/${groupId}/${channelId}/s/${sessionId}`);
      }
    } catch (caught) {
      if (uploaded.length > 0) await supabase.storage.from(UPLOAD.bucket).remove(uploaded);
      const code = caught instanceof UploadError ? caught.code : "upload_failed";
      setError(ERROR_MESSAGES[code]);
      setProgress(null);
    }
  };

  const suggestedId = suggestion?.match?.id ?? null;
  const visibleSessions = sessions.slice(0, VISIBLE_SESSIONS);
  for (const id of [sessionChoice, suggestedId]) {
    const extra = sessions.find((session) => session.id === id);
    if (extra && !visibleSessions.includes(extra)) visibleSessions.push(extra);
  }
  const newSuggested =
    suggestion !== null && !suggestion.match && Boolean(suggestion.suggestedTitle);

  return (
    <FullScreen label="Ajouter mes notes" onClose={onClose}>
      <ScreenBar>
        {step === 1 ? (
          <button type="button" aria-label="Fermer" onClick={onClose} className={iconButtonClass}>
            <IconClose size={22} />
          </button>
        ) : (
          <button
            type="button"
            aria-label="Retour au contenu"
            onClick={() => setStep(1)}
            disabled={progress !== null}
            className={iconButtonClass}
          >
            <IconChevronLeft size={22} />
          </button>
        )}
        <div className="min-w-0 flex-1 px-1">
          <p className="truncate font-semibold">
            {step === 1 ? "Ajouter mes notes" : "Où ranger ta fiche ?"}
          </p>
          <p className="text-muted truncate text-[13px]">
            Étape {step}/2 · {channelName}
          </p>
        </div>
      </ScreenBar>

      {/* En écriture, l'éditeur défile lui-même ; sinon toute la zone défile (jamais
          d'éléments dessinés les uns sur les autres quand la place manque). */}
      <div
        className={cx(
          "flex min-h-0 flex-1 flex-col gap-4 px-4 py-4",
          writingText ? null : "overflow-y-auto",
        )}
      >
        {step === 1 ? (
          <>
            <div
              hidden={writing !== null}
              role="tablist"
              aria-label="Type de notes"
              className="bg-surface grid shrink-0 grid-cols-3 rounded-md p-1"
            >
              {MODES.map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={mode === value}
                  onClick={() => setMode(value)}
                  className={cx(
                    "flex min-h-11 items-center justify-center gap-1.5 rounded-[8px] text-sm font-medium",
                    mode === value ? "bg-bg text-ink shadow-sm" : "text-muted",
                  )}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>

            {mode === "photo" ? (
              <div hidden={writing === "context"} className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-2">
                  <label className="bg-ink flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-md px-3 text-[15px] font-medium text-white">
                    <IconCamera size={18} />
                    Prendre une photo
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="sr-only"
                      onChange={(event) => {
                        addPhotos(event.target.files);
                        event.target.value = "";
                      }}
                    />
                  </label>
                  <label className="border-line flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-md border px-3 text-[15px] font-medium">
                    Galerie
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      onChange={(event) => {
                        addPhotos(event.target.files);
                        event.target.value = "";
                      }}
                    />
                  </label>
                </div>
                {previews.length > 0 ? (
                  <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {previews.map((preview, index) => (
                      <li
                        key={preview.url}
                        className="border-line bg-surface relative aspect-[3/4] overflow-hidden rounded-md border"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:), pas d'optimisation possible */}
                        <img
                          src={preview.url}
                          alt={`Page ${index + 1}`}
                          className="size-full object-cover"
                        />
                        <span className="bg-ink/80 absolute bottom-1 left-1 rounded px-1.5 text-xs text-white">
                          p. {index + 1}
                        </span>
                        <button
                          type="button"
                          aria-label={`Retirer la page ${index + 1}`}
                          onClick={() => setPhotos(photos.filter((_, i) => i !== index))}
                          className="bg-bg/90 text-ink absolute top-1 right-1 flex size-9 items-center justify-center rounded-full"
                        >
                          <IconClose size={16} />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted text-sm">
                    Une photo par page, bien à plat, avec de la lumière. {UPLOAD.maxPages} pages au
                    plus.
                  </p>
                )}
              </div>
            ) : mode === "pdf" ? (
              <label
                hidden={writing === "context"}
                className="border-line flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed px-3 text-[15px]"
              >
                <IconFile size={18} />
                {pdf ? <span className="truncate">{pdf.name}</span> : "Choisir un PDF (10 Mo max)"}
                <input
                  type="file"
                  accept="application/pdf"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    setPdf(file);
                    // Titre proposé : le nom du fichier, sans extension ni tirets.
                    if (file && !touched.current.noteTitle) {
                      setNoteTitle(
                        file.name
                          .replace(/\.pdf$/i, "")
                          .replace(/[_-]+/g, " ")
                          .trim()
                          .slice(0, 120),
                      );
                    }
                  }}
                />
              </label>
            ) : (
              <div
                hidden={writing === "context"}
                onFocusCapture={() => setTypingIn("editor")}
                className="flex min-h-56 flex-1 flex-col"
              >
                <NotesEditor initialMarkdown={text} onChange={changeText} />
              </div>
            )}

            {writingText ? null : showContext || context ? (
              <div onFocusCapture={() => setTypingIn("context")}>
                <Field
                  label="Précisions pour l'IA (facultatif)"
                  htmlFor="note-context"
                  hint={`Ex. : « la page 2 est l'exercice corrigé au tableau ». ${300 - context.length} caractères restants.`}
                >
                  <TextArea
                    id="note-context"
                    value={context}
                    onChange={(event) => setContext(event.target.value.slice(0, 300))}
                    maxLength={300}
                    className="min-h-24"
                  />
                </Field>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowContext(true)}
                className="text-accent flex min-h-11 items-center self-start text-[15px] font-medium"
              >
                + Précisions pour l&apos;IA (facultatif)
              </button>
            )}
          </>
        ) : (
          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Séance">
            {suggesting ? (
              <p className="text-muted flex min-h-11 items-center gap-2 text-sm" role="status">
                <Spinner />
                L&apos;IA cherche la bonne séance…
              </p>
            ) : null}
            {visibleSessions.map((session) => (
              <SessionChoiceRow
                key={session.id}
                checked={sessionChoice === session.id}
                onSelect={() => chooseSession(session.id)}
                suggested={session.id === suggestedId}
              >
                <span className="block truncate font-medium">{session.title}</span>
                <span className="text-muted block text-[13px]">
                  {formatSessionDate(session.date)}
                </span>
              </SessionChoiceRow>
            ))}
            <SessionChoiceRow
              checked={sessionChoice === "new"}
              onSelect={() => chooseSession("new")}
              suggested={newSuggested}
            >
              <span className="font-medium">Nouvelle séance</span>
            </SessionChoiceRow>
            {sessionChoice === "new" ? (
              <div className="grid grid-cols-[1fr_auto] gap-2 pt-1">
                <Field
                  label="Titre"
                  htmlFor="session-title"
                  hint={
                    suggestion?.suggestedTitle
                      ? "Proposé par l'IA : modifie-le si besoin."
                      : undefined
                  }
                >
                  <TextInput
                    id="session-title"
                    value={newTitle}
                    onChange={(event) => {
                      touched.current.title = true;
                      setNewTitle(event.target.value);
                    }}
                    placeholder="Intégrales généralisées"
                    maxLength={120}
                  />
                </Field>
                <Field label="Date" htmlFor="session-date">
                  <TextInput
                    id="session-date"
                    type="date"
                    value={newDate}
                    max={today}
                    onChange={(event) => setNewDate(event.target.value)}
                    className="w-40"
                  />
                </Field>
              </div>
            ) : null}
            <div className="border-line mt-3 flex flex-col gap-3 border-t pt-4">
              <Field
                label="Titre de ta fiche (facultatif)"
                htmlFor="note-title"
                hint={
                  suggestion?.noteTitle ? "Proposé par l'IA : modifie-le si besoin." : undefined
                }
              >
                <TextInput
                  id="note-title"
                  value={noteTitle}
                  onChange={(event) => {
                    touched.current.noteTitle = true;
                    setNoteTitle(event.target.value);
                  }}
                  placeholder={mode === "pdf" ? "Cours SED — Séance 1" : "TD 3 corrigé"}
                  maxLength={120}
                />
              </Field>
              <MenuSwitch
                checked={anonymous}
                onChange={setAnonymous}
                hint="Ta classe ne verra pas ton prénom. Tu gardes les points."
              >
                Publier en anonyme
              </MenuSwitch>
            </div>
          </div>
        )}
        {error ? <Notice>{error}</Notice> : null}
      </div>

      <div
        hidden={writing !== null}
        className="border-line shrink-0 border-t px-4 pt-3 pb-[calc(0.75rem+var(--sheet-bottom))]"
      >
        {step === 1 ? (
          <Button size="lg" block disabled={!contentReady} onClick={goToStep2}>
            Suivant
          </Button>
        ) : (
          <>
            <Button
              size="lg"
              block
              disabled={!sessionReady}
              pending={progress !== null}
              onClick={() => void submit()}
            >
              Publier ma fiche · +{POINTS_COPY.noteReady} pts
            </Button>
            <p className="text-subtle mt-2 text-center text-[13px]" role="status">
              {progress ??
                "L'IA lit ta fiche en arrière-plan. Les points arrivent quand elle est lisible."}
            </p>
          </>
        )}
      </div>
    </FullScreen>
  );
}

function SessionChoiceRow({
  checked,
  onSelect,
  suggested,
  children,
}: {
  checked: boolean;
  onSelect: () => void;
  suggested: boolean;
  children: ReactNode;
}) {
  return (
    <label
      className={cx(
        "flex min-h-14 cursor-pointer items-center gap-3 rounded-md border px-3 py-2",
        checked ? "border-ink" : "border-line",
      )}
    >
      <input
        type="radio"
        name="session"
        className="size-4 accent-[var(--color-ink)]"
        checked={checked}
        onChange={onSelect}
      />
      <span className="min-w-0 flex-1">{children}</span>
      {suggested ? <Badge tone="accent">Suggestion IA</Badge> : null}
    </label>
  );
}
