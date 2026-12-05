import type { Course, CourseProgress } from "@/lib/data/course";
import type { NoteCard } from "@/lib/data/notes";
import { Markdown } from "@/components/markdown";
import { formatSessionDate } from "@/lib/rules/time";
import { formatSources, noteLabel } from "@/lib/rules/sources";
import { POINTS_COPY } from "@/config/app";
import { Card, LinkButton, Spinner } from "@/components/ui";
import { IconAlert } from "@/components/icons";
import { RegenerateButton } from "./regenerate-button";

export function CourseView({
  course,
  progress,
  notes,
  sessionDate,
  sessionId,
  addHref,
  isAdmin,
}: {
  course: Course | null;
  progress: CourseProgress;
  notes: NoteCard[];
  sessionDate: string;
  sessionId: string;
  addHref: string;
  isAdmin: boolean;
}) {
  const labels = new Map(
    notes.map((note) => [
      note.id,
      { authorName: note.authorName, isTeacherDoc: note.isTeacherDoc },
    ]),
  );

  if (!course) {
    if (progress.missing > 0) {
      const target = progress.readyCount + progress.missing;
      return (
        <div className="border-line flex flex-col gap-3 rounded-lg border-2 border-dashed p-5">
          <p className="font-semibold">
            Encore {progress.missing} fiche{progress.missing > 1 ? "s" : ""} pour générer le cours
            IA
          </p>
          <div
            className="bg-surface-2 h-2 overflow-hidden rounded-full"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={target}
            aria-valuenow={progress.readyCount}
          >
            <div
              className="bg-accent h-full rounded-full"
              style={{ width: `${Math.round((progress.readyCount / target) * 100)}%` }}
            />
          </div>
          <p className="text-muted text-sm">
            {progress.readyCount} fiche{progress.readyCount > 1 ? "s" : ""} lisible
            {progress.readyCount > 1 ? "s" : ""} sur {target}
            {progress.pendingCount > 0 ? ` · ${progress.pendingCount} en cours de lecture` : ""}.
            Une photo de tes notes : +{POINTS_COPY.noteReady} pts.
          </p>
          <LinkButton href={addHref} className="self-start">
            Ajouter mes notes
          </LinkButton>
        </div>
      );
    }
    if (progress.generationFailed) {
      return (
        <Card className="flex items-start gap-3 p-5">
          <IconAlert className="text-warn-ink mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">La génération du cours a échoué</p>
            <p className="text-muted text-sm">
              Un nouvel essai se lance tout seul dans quelques minutes, à la prochaine visite de la
              séance. Les fiches restent consultables dans l&apos;onglet « Fiches ».
            </p>
          </div>
        </Card>
      );
    }
    return (
      <Card className="flex items-center gap-3 p-5">
        <Spinner className="text-accent" />
        <div>
          <p className="font-medium">L&apos;IA fusionne les fiches…</p>
          <p className="text-muted text-sm">Le cours apparaîtra ici dans une à deux minutes.</p>
        </div>
      </Card>
    );
  }

  const { payload } = course;
  return (
    <article className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <p className="text-muted text-[13px]">
          Fusion de {course.notesCount} fiche{course.notesCount > 1 ? "s" : ""} · séance du{" "}
          {formatSessionDate(sessionDate)}
        </p>
        <h2 className="text-xl leading-tight font-semibold tracking-tight">{payload.title}</h2>
        {isAdmin ? (
          <div className="mt-1">
            <RegenerateButton sessionId={sessionId} />
          </div>
        ) : null}
      </header>

      {payload.outline.length > 1 ? (
        <nav aria-label="Plan du cours" className="bg-surface rounded-md p-4">
          <p className="mb-2 text-sm font-semibold">Plan</p>
          <ol className="text-muted list-decimal space-y-1 pl-5 text-sm">
            {payload.outline.map((item, index) => (
              <li key={`${index}-${item}`}>{item}</li>
            ))}
          </ol>
        </nav>
      ) : null}

      {payload.divergences.length > 0 ? (
        <section className="border-warn-line bg-warn-soft text-warn-ink flex flex-col gap-3 rounded-lg border p-4">
          <p className="flex items-center gap-2 font-semibold">
            <IconAlert size={18} />
            Les notes divergent — à vérifier avec le prof
          </p>
          {payload.divergences.map((divergence, index) => (
            <div key={`${index}-${divergence.topic}`} className="flex flex-col gap-1.5">
              <Markdown className="text-sm font-medium">{divergence.topic}</Markdown>
              <ul className="flex flex-col gap-1.5">
                {divergence.versions.map((version, versionIndex) => (
                  <li key={versionIndex} className="bg-bg/70 rounded-md px-3 py-2 text-sm">
                    <Markdown className="text-sm">{version.text}</Markdown>
                    <p className="mt-1 text-xs opacity-80">
                      {version.note_ids
                        .flatMap((id) => {
                          const info = labels.get(id);
                          return info ? [noteLabel(info)] : [];
                        })
                        .join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ) : null}

      {payload.sections.map((section, index) => {
        const sources = formatSources(
          section.sources.map((source) => ({ noteId: source.note_id, pages: source.pages })),
          labels,
        );
        return (
          <section key={`${index}-${section.heading}`} className="flex flex-col gap-2">
            <h3 className="text-lg font-semibold">{section.heading}</h3>
            <Markdown>{section.content_md}</Markdown>
            {sources ? <p className="text-subtle text-[13px]">Sources : {sources}</p> : null}
          </section>
        );
      })}

      {payload.complement_md ? (
        <aside className="border-line bg-surface rounded-lg border p-4">
          <p className="mb-2 text-sm font-semibold">Complément IA (hors cours)</p>
          <Markdown className="text-muted">{payload.complement_md}</Markdown>
        </aside>
      ) : null}
    </article>
  );
}
