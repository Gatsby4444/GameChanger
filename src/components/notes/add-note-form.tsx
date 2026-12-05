"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
import { suggestionOffer, type SessionSuggestion } from "@/lib/ai/session-suggestion";
import { formatSessionDate } from "@/lib/rules/time";
import { Button, Card, Field, Notice, Spinner, TextArea, TextInput, cx } from "@/components/ui";
import { IconCamera, IconClose, IconFile, IconText } from "@/components/icons";

type SessionOption = { id: string; title: string; date: string };
type Mode = "photo" | "pdf" | "text";

const MODES: { value: Mode; label: string; Icon: typeof IconCamera }[] = [
  { value: "photo", label: "Photos", Icon: IconCamera },
  { value: "pdf", label: "PDF", Icon: IconFile },
  { value: "text", label: "Texte", Icon: IconText },
];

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

export function AddNoteForm({
  groupId,
  channelId,
  sessions,
  defaultSessionId,
  suggestSession,
  today,
}: {
  groupId: string;
  channelId: string;
  sessions: SessionOption[];
  /** Séance présélectionnée (`null` = « Nouvelle séance »), décidée par la page. */
  defaultSessionId: string | null;
  /** Faux quand l'élève vient d'une séance précise : on ne lui propose rien. */
  suggestSession: boolean;
  today: string;
}) {
  const router = useRouter();
  const [sessionChoice, setSessionChoice] = useState<string>(defaultSessionId ?? "new");
  const [newDate, setNewDate] = useState(today);
  const [newTitle, setNewTitle] = useState("");
  const [mode, setMode] = useState<Mode>("photo");
  const [photos, setPhotos] = useState<File[]>([]);
  const [pdf, setPdf] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [teacherDoc, setTeacherDoc] = useState(false);
  const [context, setContext] = useState("");
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<SessionSuggestion | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestionDismissed, setSuggestionDismissed] = useState(false);
  /** Titre de la séance retenue depuis le bandeau (confirmation affichée à l'élève). */
  const [applied, setApplied] = useState<string | null>(null);
  // Une seule lecture express par formulaire : à la 1re photo ou au texte assez long.
  const suggestionAsked = useRef(!suggestSession);

  const askSuggestion = (input: SuggestionInput) => {
    if (suggestionAsked.current) return;
    suggestionAsked.current = true;
    setSuggesting(true);
    void requestSessionSuggestion(input).then((result) => {
      setSuggestion(result);
      setSuggesting(false);
    });
  };

  const offer = suggestionDismissed
    ? null
    : suggestionOffer(suggestion, { sessionChoice, newTitle });
  // La séance choisie reste visible même si elle n'est pas parmi les 6 plus récentes
  // (choisie depuis le bandeau de suggestion).
  const visibleSessions = sessions.slice(0, 6);
  const chosen = sessions.find((session) => session.id === sessionChoice);
  if (chosen && !visibleSessions.includes(chosen)) visibleSessions.push(chosen);

  const previews = useMemo(
    () => photos.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [photos],
  );
  useEffect(
    () => () => previews.forEach((preview) => URL.revokeObjectURL(preview.url)),
    [previews],
  );

  const addPhotos = (files: FileList | null) => {
    if (!files) return;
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

  const ready =
    (sessionChoice !== "new" || newTitle.trim().length > 0) &&
    (mode === "photo"
      ? photos.length > 0
      : mode === "pdf"
        ? pdf !== null
        : text.trim().length >= 20);

  const submit = async () => {
    if (!ready || progress) return;
    setError(null);
    const uploaded: string[] = [];
    const supabase = getBrowserClient();
    try {
      let sessionId = sessionChoice;
      if (sessionChoice === "new") {
        setProgress("Création de la séance…");
        const created = await createSessionAction({ channelId, date: newDate, title: newTitle });
        if (!created.ok) throw new UploadError(created.code);
        sessionId = created.data.sessionId;
        setSessionChoice(sessionId);
      }
      const noteId = crypto.randomUUID();
      const folder = `${groupId}/${sessionId}/${noteId}`;

      if (mode === "text") {
        setProgress("Publication…");
        const result = await createNoteAction({
          source: "text",
          noteId,
          sessionId,
          isTeacherDoc: teacherDoc,
          context: context.trim() || undefined,
          text,
        });
        if (!result.ok) throw new UploadError(result.code);
      } else {
        const files: { name: string; blob: Blob; type: string }[] = [];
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
          }
        }
        for (const [index, file] of files.entries()) {
          setProgress(`Envoi ${index + 1}/${files.length}…`);
          const path = `${folder}/${file.name}`;
          const { error: uploadError } = await supabase.storage
            .from(UPLOAD.bucket)
            .upload(path, file.blob, {
              contentType: file.type,
              upsert: false,
            });
          if (uploadError) throw new UploadError("upload_failed");
          uploaded.push(path);
        }
        setProgress("Publication…");
        const result = await createNoteAction({
          source: mode,
          noteId,
          sessionId,
          isTeacherDoc: teacherDoc,
          context: context.trim() || undefined,
          fileNames: files.map((file) => file.name),
        });
        if (!result.ok) throw new UploadError(result.code);
      }
      router.push(`/g/${groupId}/${channelId}/s/${sessionId}`);
    } catch (caught) {
      if (uploaded.length > 0) await supabase.storage.from(UPLOAD.bucket).remove(uploaded);
      const code = caught instanceof UploadError ? caught.code : "upload_failed";
      setError(ERROR_MESSAGES[code]);
      setProgress(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Card className="flex flex-col gap-3 p-4">
        <h2 className="font-semibold">1. La séance</h2>
        <div className="flex flex-col gap-2" role="radiogroup" aria-label="Séance">
          {visibleSessions.map((session) => (
            <label
              key={session.id}
              className={cx(
                "flex min-h-12 cursor-pointer items-center gap-3 rounded-md border px-3",
                sessionChoice === session.id ? "border-ink" : "border-line",
              )}
            >
              <input
                type="radio"
                name="session"
                className="size-4 accent-[var(--color-ink)]"
                checked={sessionChoice === session.id}
                onChange={() => setSessionChoice(session.id)}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{session.title}</span>
                <span className="text-muted block text-[13px]">
                  {formatSessionDate(session.date)}
                </span>
              </span>
            </label>
          ))}
          <label
            className={cx(
              "flex min-h-12 cursor-pointer items-center gap-3 rounded-md border px-3",
              sessionChoice === "new" ? "border-ink" : "border-line",
            )}
          >
            <input
              type="radio"
              name="session"
              className="size-4 accent-[var(--color-ink)]"
              checked={sessionChoice === "new"}
              onChange={() => setSessionChoice("new")}
            />
            <span className="font-medium">Nouvelle séance</span>
          </label>
        </div>
        {sessionChoice === "new" ? (
          <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
            <Field label="Date" htmlFor="session-date">
              <TextInput
                id="session-date"
                type="date"
                value={newDate}
                max={today}
                onChange={(event) => setNewDate(event.target.value)}
              />
            </Field>
            <Field label="Titre" htmlFor="session-title">
              <TextInput
                id="session-title"
                value={newTitle}
                onChange={(event) => setNewTitle(event.target.value)}
                placeholder="Intégrales généralisées"
                maxLength={120}
              />
            </Field>
          </div>
        ) : null}
      </Card>

      <Card className="flex flex-col gap-3 p-4">
        <h2 className="font-semibold">2. Tes notes</h2>
        <div
          role="tablist"
          aria-label="Type de notes"
          className="bg-surface grid grid-cols-3 rounded-md p-1"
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
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2">
              <label className="bg-ink flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-md px-3 text-[15px] font-medium text-white">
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
              <label className="border-line flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-md border px-3 text-[15px] font-medium">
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
          <label className="border-line flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed px-3 text-[15px]">
            <IconFile size={18} />
            {pdf ? <span className="truncate">{pdf.name}</span> : "Choisir un PDF (10 Mo max)"}
            <input
              type="file"
              accept="application/pdf"
              className="sr-only"
              onChange={(event) => setPdf(event.target.files?.[0] ?? null)}
            />
          </label>
        ) : (
          <Field
            label="Tes notes"
            htmlFor="note-text"
            hint="Formules possibles en LaTeX : $x^2$. 20 caractères minimum."
          >
            <TextArea
              id="note-text"
              value={text}
              onChange={(event) => changeText(event.target.value)}
              maxLength={50_000}
            />
          </Field>
        )}

        {suggesting ? (
          <p className="text-muted flex min-h-11 items-center gap-2 text-sm" role="status">
            <Spinner />
            L&apos;IA cherche la bonne séance…
          </p>
        ) : offer ? (
          <div
            className="border-accent/30 bg-accent-soft flex items-start gap-2 rounded-md border py-2 pr-1 pl-3"
            role="status"
          >
            <p className="min-w-0 flex-1 py-1.5 text-[15px]">
              {offer.kind === "existing" ? (
                <>
                  Ça ressemble à{" "}
                  <strong className="break-words">«&nbsp;{offer.session.title}&nbsp;»</strong>{" "}
                  <span className="text-muted">({formatSessionDate(offer.session.date)})</span>
                </>
              ) : (
                <>
                  Nouvelle séance proposée :{" "}
                  <strong className="break-words">«&nbsp;{offer.title}&nbsp;»</strong>
                </>
              )}
            </p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (offer.kind === "existing") {
                  setSessionChoice(offer.session.id);
                  setApplied(offer.session.title);
                } else {
                  setSessionChoice("new");
                  setNewTitle(offer.title);
                  setApplied(offer.title);
                }
              }}
            >
              {offer.kind === "existing" ? "Choisir" : "Utiliser"}
            </Button>
            <button
              type="button"
              aria-label="Ignorer la suggestion"
              onClick={() => setSuggestionDismissed(true)}
              className="text-muted flex size-11 shrink-0 items-center justify-center rounded-md"
            >
              <IconClose size={16} />
            </button>
          </div>
        ) : applied ? (
          <Notice tone="success">
            Ta fiche ira dans «&nbsp;{applied}&nbsp;». Tu peux changer la séance en haut.
          </Notice>
        ) : null}

        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="size-5 accent-[var(--color-ink)]"
            checked={teacherDoc}
            onChange={(event) => setTeacherDoc(event.target.checked)}
          />
          <span className="text-[15px]">C&apos;est le polycopié du prof</span>
        </label>

        <details className="group" open={context.length > 0}>
          <summary className="text-accent flex min-h-11 cursor-pointer list-none items-center text-[15px] font-medium">
            + Précisions pour l&apos;IA (facultatif)
          </summary>
          <Field
            label="Précisions"
            htmlFor="note-context"
            hint={`Ex. : « la page 2 est l'exercice corrigé au tableau », « j'ai raté le début ». ${300 - context.length} caractères restants.`}
          >
            <TextArea
              id="note-context"
              value={context}
              onChange={(event) => setContext(event.target.value.slice(0, 300))}
              maxLength={300}
              className="min-h-24"
            />
          </Field>
        </details>
      </Card>

      {error ? <Notice>{error}</Notice> : null}

      <Button size="lg" block disabled={!ready || progress !== null} onClick={() => void submit()}>
        {progress ? (
          <>
            <Spinner />
            {progress}
          </>
        ) : (
          `Publier ma fiche · +${POINTS_COPY.noteReady} pts`
        )}
      </Button>
      <p className="text-subtle text-center text-[13px]">
        L&apos;IA lit ta fiche en arrière-plan. Les points arrivent quand elle est lisible.
      </p>
    </div>
  );
}
