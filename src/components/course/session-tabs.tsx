"use client";

import { useState, type ReactNode } from "react";
import { cx } from "@/components/ui";
import { useOpenQuestions } from "./questions-view";

type TabKey = "course" | "notes";

/**
 * Mobile : onglets Cours IA · Fiches, et « Questions IA » qui ouvre l'écran plein
 * des questions (par-dessus la séance, sans changer de page).
 * Desktop (≥ 1024 px) : cours et fiches au centre, questions dans le panneau de droite.
 */
export function SessionTabs({
  course,
  notes,
  questions,
  notesCount,
  questionsCount,
}: {
  course: ReactNode;
  notes: ReactNode;
  questions: ReactNode;
  notesCount: number;
  questionsCount: number;
}) {
  const [tab, setTab] = useState<TabKey>("course");
  const openQuestions = useOpenQuestions();
  const tabs: { key: TabKey; label: string }[] = [
    { key: "course", label: "Cours IA" },
    { key: "notes", label: `Fiches (${notesCount})` },
  ];
  const tabClass = (active: boolean) =>
    cx(
      "min-h-12 border-b-2 text-sm font-medium",
      active ? "border-ink text-ink" : "text-muted border-transparent",
    );
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-6">
      <div
        role="tablist"
        aria-label="Séance"
        className="border-line bg-bg sticky top-0 z-10 -mx-4 mb-4 grid grid-cols-3 border-b px-4 lg:hidden"
      >
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={tabClass(tab === item.key)}
          >
            {item.label}
          </button>
        ))}
        <button type="button" onClick={() => openQuestions()} className={tabClass(false)}>
          Questions IA{questionsCount > 0 ? ` (${questionsCount})` : ""}
        </button>
      </div>
      <div className="flex min-w-0 flex-col gap-8">
        <div className={cx(tab === "course" ? "block" : "hidden", "lg:block")}>{course}</div>
        <div className={cx(tab === "notes" ? "block" : "hidden", "lg:block")}>{notes}</div>
      </div>
      <aside className="lg:border-line hidden lg:sticky lg:top-22 lg:flex lg:h-[calc(100dvh-7rem)] lg:flex-col lg:border-l lg:pl-2">
        {questions}
      </aside>
    </div>
  );
}
