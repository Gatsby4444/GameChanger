"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  deleteChannelAction,
  moveChannelAction,
  renameChannelAction,
  renameGroupAction,
  setMemberRoleAction,
  removeMemberAvatarAction,
} from "@/app/actions/admin";
import { removeMemberAction } from "@/app/actions/groups";
import type { ActionResult } from "@/lib/errors";
import type { Member } from "@/lib/data/groups";
import { Avatar, Badge, Button, Notice, TextInput } from "@/components/ui";
import { parseSection } from "@/lib/rules/channels";
import { SectionSelect } from "./section-select";
import { IconChevronLeft, IconChevronRight, IconTrash } from "@/components/icons";

/** Lance une action serveur, affiche son erreur, rafraîchit la page en cas de succès. */
function useAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const run = (action: () => Promise<ActionResult>, onDone?: () => void, key = "default") => {
    setError(null);
    setBusyKey(key);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.message);
      else {
        onDone?.();
        router.refresh();
      }
    });
  };
  /** Vrai pour le bouton qui a lancé l'action en cours (chargeur sur lui seul). */
  const busy = (key = "default") => pending && busyKey === key;
  return { pending, error, run, busy };
}

export function GroupNameForm({ groupId, name }: { groupId: string; name: string }) {
  const [value, setValue] = useState(name);
  const { pending, error, run, busy } = useAction();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => renameGroupAction(groupId, value));
      }}
    >
      <label htmlFor="group-name" className="text-sm font-medium">
        Nom de la classe
      </label>
      <div className="flex gap-2">
        <TextInput
          id="group-name"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          maxLength={80}
          required
        />
        <Button
          type="submit"
          disabled={pending || value.trim() === name || !value.trim()}
          pending={busy()}
        >
          Enregistrer
        </Button>
      </div>
      {error ? <Notice>{error}</Notice> : null}
    </form>
  );
}

export function MembersManager({
  groupId,
  members,
  meId,
}: {
  groupId: string;
  members: Member[];
  meId: string;
}) {
  const { pending, error, run, busy } = useAction();
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      {error ? <Notice>{error}</Notice> : null}
      <ul className="divide-line border-line flex flex-col divide-y rounded-lg border">
        {members.map((member) => (
          <li key={member.userId} className="flex min-h-14 flex-wrap items-center gap-3 px-3 py-2">
            <Avatar name={member.firstName} src={member.avatarUrl} size={34} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                {member.firstName}
                {member.userId === meId ? (
                  <span className="text-muted font-normal"> (toi)</span>
                ) : null}
              </p>
              {member.role === "admin" ? <Badge>Admin</Badge> : null}
            </div>
            <div className="flex flex-wrap gap-1">
              <Button
                variant="ghost"
                size="sm"
                disabled={pending}
                pending={busy(`role:${member.userId}`)}
                onClick={() =>
                  run(
                    () =>
                      setMemberRoleAction(
                        groupId,
                        member.userId,
                        member.role === "admin" ? "member" : "admin",
                      ),
                    undefined,
                    `role:${member.userId}`,
                  )
                }
              >
                {member.role === "admin" ? "Retirer admin" : "Nommer admin"}
              </Button>
              {member.avatarUrl && member.userId !== meId ? (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  pending={busy(`avatar:${member.userId}`)}
                  onClick={() =>
                    run(
                      () => removeMemberAvatarAction(groupId, member.userId),
                      undefined,
                      `avatar:${member.userId}`,
                    )
                  }
                >
                  Retirer sa photo
                </Button>
              ) : null}
              {member.userId !== meId ? (
                confirmRemove === member.userId ? (
                  <>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={pending}
                      pending={busy(`remove:${member.userId}`)}
                      onClick={() =>
                        run(
                          () => removeMemberAction(groupId, member.userId),
                          () => setConfirmRemove(null),
                          `remove:${member.userId}`,
                        )
                      }
                    >
                      Confirmer
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirmRemove(null)}>
                      Annuler
                    </Button>
                  </>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => setConfirmRemove(member.userId)}>
                    Retirer
                  </Button>
                )
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Channel = {
  id: string;
  name: string;
  subject: string;
  section: string | null;
  notesCount: number;
};

function ChannelRow({
  groupId,
  channel,
  first,
  last,
}: {
  groupId: string;
  channel: Channel;
  first: boolean;
  last: boolean;
}) {
  const { pending, error, run, busy } = useAction();
  const [name, setName] = useState(channel.subject);
  const [section, setSection] = useState(channel.section ?? "");
  const changed = name.trim() !== channel.subject || section !== (channel.section ?? "");
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="flex flex-col gap-2 px-3 py-3">
      {/* Mobile d'abord : le nom prend toute la largeur ; groupe, ordre et
          suppression sur la ligne du dessous. */}
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          run(() => renameChannelAction(channel.id, name, parseSection(section)));
        }}
      >
        <TextInput
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={40}
          aria-label="Nom de la matière"
          required
          className="min-w-0"
        />
        <div className="flex items-center gap-1">
          <SectionSelect value={section} onChange={setSection} compact />
          <button
            type="button"
            aria-label={`Monter ${channel.name}`}
            disabled={first || pending}
            onClick={() => run(() => moveChannelAction(groupId, channel.id, "up"))}
            className="text-muted hover:bg-surface flex size-11 shrink-0 items-center justify-center rounded-md disabled:opacity-30"
          >
            <IconChevronLeft size={18} className="rotate-90" />
          </button>
          <button
            type="button"
            aria-label={`Descendre ${channel.name}`}
            disabled={last || pending}
            onClick={() => run(() => moveChannelAction(groupId, channel.id, "down"))}
            className="text-muted hover:bg-surface flex size-11 shrink-0 items-center justify-center rounded-md disabled:opacity-30"
          >
            <IconChevronRight size={18} className="rotate-90" />
          </button>
          {changed ? (
            <Button type="submit" size="sm" disabled={pending || !name.trim()} pending={busy()}>
              Enregistrer
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Supprimer ${channel.name}`}
            onClick={() => setConfirming(true)}
            className="ml-auto"
          >
            <IconTrash size={18} />
          </Button>
        </div>
      </form>
      {confirming ? (
        <div className="bg-surface flex flex-col gap-2 rounded-md p-3">
          <p className="text-sm">
            Supprimer « {channel.name} » efface ses séances et ses {channel.notesCount} fiche
            {channel.notesCount > 1 ? "s" : ""}, avec les points gagnés. C&apos;est définitif.
          </p>
          <div className="flex gap-2">
            <Button
              variant="danger"
              size="sm"
              disabled={pending}
              pending={busy("delete")}
              onClick={() => run(() => deleteChannelAction(channel.id), undefined, "delete")}
            >
              Supprimer définitivement
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
              Annuler
            </Button>
          </div>
        </div>
      ) : null}
      {error ? <Notice>{error}</Notice> : null}
    </li>
  );
}

export function ChannelsManager({ groupId, channels }: { groupId: string; channels: Channel[] }) {
  return (
    <ul className="divide-line border-line flex flex-col divide-y rounded-lg border">
      {channels.map((channel, index) => (
        <ChannelRow
          key={channel.id}
          groupId={groupId}
          channel={channel}
          first={index === 0}
          last={index === channels.length - 1}
        />
      ))}
    </ul>
  );
}
