"use client";

import { useState, type ReactNode } from "react";
import { cx } from "@/components/ui";

type TabKey = "course" | "notes" | "chat";

/**
 * Mobile : trois onglets (Cours IA · Fiches · Questions).
 * Desktop (≥ 1024 px) : cours et fiches au centre, questions dans le panneau de droite.
 */
export function SessionTabs({
  course,
  notes,
  chat,
  notesCount,
}: {
  course: ReactNode;
  notes: ReactNode;
  chat: ReactNode;
  notesCount: number;
}) {
  const [tab, setTab] = useState<TabKey>("course");
  const tabs: { key: TabKey; label: string }[] = [
    { key: "course", label: "Cours IA" },
    { key: "notes", label: `Fiches (${notesCount})` },
    { key: "chat", label: "Questions" },
  ];
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-6">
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
            className={cx(
              "min-h-12 border-b-2 text-sm font-medium",
              tab === item.key ? "border-ink text-ink" : "text-muted border-transparent",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="flex min-w-0 flex-col gap-8">
        <div className={cx(tab === "course" ? "block" : "hidden", "lg:block")}>{course}</div>
        <div className={cx(tab === "notes" ? "block" : "hidden", "lg:block")}>{notes}</div>
      </div>
      <aside
        className={cx(
          tab === "chat" ? "flex" : "hidden",
          "lg:border-line h-[calc(100dvh-12rem)] flex-col lg:sticky lg:top-22 lg:flex lg:h-[calc(100dvh-7rem)] lg:border-l lg:pl-6",
        )}
      >
        {chat}
      </aside>
    </div>
  );
}
