"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createChannelAction } from "@/app/actions/groups";
import { Button, Notice, TextInput, cx } from "@/components/ui";
import { parseSection } from "@/lib/rules/channels";
import { SectionSelect } from "./section-select";
import { IconPlus } from "@/components/icons";
import { settle } from "@/lib/settle";

type Channel = { id: string; name: string; notesCount: number };

function useActiveChannel(groupId: string) {
  const pathname = usePathname();
  const match = new RegExp(`^/g/${groupId}/([0-9a-f-]{36})`).exec(pathname);
  return match?.[1] ?? null;
}

export function NewChannel({ groupId, compact }: { groupId: string; compact: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  if (!open) {
    return (
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className={compact ? "shrink-0" : "justify-start"}
      >
        <IconPlus size={16} />
        Salon
      </Button>
    );
  }
  return (
    <form
      className={cx("flex gap-2", compact ? "shrink-0" : "flex-col")}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const name = String(form.get("name") ?? "");
        const section = parseSection(String(form.get("section") ?? ""));
        startTransition(async () => {
          const result = await settle(createChannelAction({ groupId, name, section }));
          if (result.ok) {
            setOpen(false);
            router.push(`/g/${groupId}/${result.data.channelId}`);
          } else setError(result.message);
        });
      }}
    >
      <TextInput
        name="name"
        placeholder="Matière"
        maxLength={40}
        required
        autoFocus
        className={compact ? "min-h-11 w-36!" : ""}
        aria-label="Nom de la matière"
      />
      <SectionSelect name="section" compact={compact} />
      <Button type="submit" size="sm" pending={pending}>
        Créer
      </Button>
      {error && !compact ? <Notice>{error}</Notice> : null}
    </form>
  );
}

/** Desktop : liste des salons dans la barre latérale, avec le nombre de fiches. */
export function ChannelSidebar({ groupId, channels }: { groupId: string; channels: Channel[] }) {
  const active = useActiveChannel(groupId);
  return (
    <nav aria-label="Salons" className="flex flex-col gap-0.5">
      {channels.map((channel) => (
        <Link
          key={channel.id}
          href={`/g/${groupId}/${channel.id}`}
          aria-current={active === channel.id ? "page" : undefined}
          className={cx(
            "flex min-h-11 items-center justify-between gap-2 rounded-md px-3 text-[15px]",
            active === channel.id
              ? "bg-vivid text-on-vivid font-semibold"
              : "text-muted hover:bg-surface hover:text-ink",
          )}
        >
          <span className="truncate"># {channel.name}</span>
          <span className="text-subtle text-xs tabular-nums">{channel.notesCount}</span>
        </Link>
      ))}
      <NewChannel groupId={groupId} compact={false} />
    </nav>
  );
}

/** Mobile : pastilles défilantes en haut. */
export function ChannelPills({ groupId, channels }: { groupId: string; channels: Channel[] }) {
  const active = useActiveChannel(groupId);
  return (
    <nav
      aria-label="Salons"
      className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1 lg:hidden"
    >
      {channels.map((channel) => (
        <Link
          key={channel.id}
          href={`/g/${groupId}/${channel.id}`}
          aria-current={active === channel.id ? "page" : undefined}
          className={cx(
            "inline-flex min-h-11 shrink-0 items-center rounded-full border-[1.5px] px-4 text-[15px] font-semibold",
            active === channel.id
              ? "border-vivid bg-vivid text-on-vivid"
              : "border-line bg-surface text-ink",
          )}
        >
          {channel.name}
        </Link>
      ))}
      <NewChannel groupId={groupId} compact />
    </nav>
  );
}
