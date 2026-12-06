"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FOCUS } from "@/config/app";
import { focusHeartbeatAction, focusStartAction, focusStopAction } from "@/app/actions/focus";
import { setFocusVisibilityAction } from "@/app/actions/auth";
import { onPageReturn, presenceTargets, type FocusVisibility } from "@/lib/rules/focus-clock";
import { formatClock, formatDuration } from "@/lib/rules/time";
import { Avatar, Button, Card, Notice, cx } from "@/components/ui";
import { Menu, MenuItem } from "@/components/overlay";
import { IconCheck, IconChevronDown } from "@/components/icons";
import { useFocusPresence, type PresencePayload } from "./use-focus-presence";
import { settle } from "@/lib/settle";

export type FocusGroup = {
  id: string;
  name: string;
  channels: { id: string; name: string }[];
  todaySeconds: number;
};

type Running = {
  sessionId: string;
  groupId: string;
  channelId: string | null;
  startedAtMs: number;
};

/** Un libellé par option de la base : une option sans libellé ne compile pas. */
const VISIBILITY_LABELS: Record<FocusVisibility, string> = {
  contacts: "Mes classes et mes amis",
  groups: "Mes classes",
  class: "Seulement cette classe",
  nobody: "Personne",
};
const VISIBILITY_OPTIONS = (Object.keys(VISIBILITY_LABELS) as FocusVisibility[]).map((value) => ({
  value,
  label: VISIBILITY_LABELS[value],
}));

export function FocusPanel({
  me,
  groups,
  openSession,
  resumable,
}: {
  me: { id: string; firstName: string; visibility: FocusVisibility; avatarUrl: string | null };
  groups: FocusGroup[];
  openSession: {
    id: string;
    groupId: string;
    channelId: string | null;
    startedAt: string;
    lastHeartbeatAt: string;
  } | null;
  /** Vrai si la session ouverte a reçu un heartbeat récent (calculé par le serveur). */
  resumable: boolean;
}) {
  const router = useRouter();
  const [running, setRunning] = useState<Running | null>(() =>
    openSession && resumable
      ? {
          sessionId: openSession.id,
          groupId: openSession.groupId,
          channelId: openSession.channelId,
          startedAtMs: Date.parse(openSession.startedAt),
        }
      : null,
  );
  const [groupId, setGroupId] = useState(openSession?.groupId ?? groups[0]?.id ?? "");
  const [channelId, setChannelId] = useState<string | null>(openSession?.channelId ?? null);
  const [visibility, setVisibility] = useState<FocusVisibility>(me.visibility);
  const [present, setPresent] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [message, setMessage] = useState<{
    tone: "error" | "info" | "success";
    text: string;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  const awaySince = useRef<number | null>(null);
  const resumed = useRef(false);

  const group = groups.find((item) => item.id === (running?.groupId ?? groupId));
  const channel =
    group?.channels.find((item) => item.id === (running?.channelId ?? channelId)) ?? null;

  const stop = useCallback(
    (endedAt: Date | null, reason: "user" | "away") => {
      if (!running) return;
      const sessionId = running.sessionId;
      setRunning(null);
      startTransition(async () => {
        const result = await settle(
          focusStopAction(sessionId, endedAt ? endedAt.toISOString() : null),
        );
        if (!result.ok) setMessage({ tone: "error", text: result.message });
        else {
          const validated = formatDuration(result.data.validatedSeconds);
          setMessage(
            reason === "away"
              ? {
                  tone: "info",
                  text: `Tu as quitté la page plus d'1 minute : session terminée (${validated} validées).`,
                }
              : { tone: "success", text: `Session enregistrée : ${validated} validées.` },
          );
        }
        router.refresh();
      });
    },
    [running, router],
  );

  // Page rechargée pendant un focus trop longtemps quittée (décidé par le
  // serveur avec son heure) : on clôt la session à son dernier heartbeat.
  useEffect(() => {
    if (resumed.current || !openSession || resumable) return;
    resumed.current = true;
    startTransition(async () => {
      await settle(focusStopAction(openSession.id, openSession.lastHeartbeatAt));
      setMessage({
        tone: "info",
        text: "Ta dernière session de focus s'est terminée quand tu as quitté la page.",
      });
      router.refresh();
    });
  }, [openSession, resumable, router]);

  // Présence sur la page : onglet caché, fenêtre quittée ou page de l'app
  // quittée (démontage) = absent. Au retour, règle des 60 s.
  useEffect(() => {
    if (!running) return;
    const sessionId = running.sessionId;
    const markAway = () => {
      if (awaySince.current === null) awaySince.current = Date.now();
      setPresent(false);
    };
    const markBack = () => {
      const since = awaySince.current;
      awaySince.current = null;
      if (since !== null) {
        const verdict = onPageReturn(since, Date.now(), FOCUS.awayLimitMs);
        if (verdict.kind === "ended") {
          stop(new Date(verdict.endedAt), "away");
          return;
        }
      }
      setPresent(true);
      // Un battement perdu (réseau, page quittée) n'est pas grave : le serveur ne
      // compte que le temps couvert par les battements reçus.
      void focusHeartbeatAction(sessionId).catch(() => undefined);
    };
    const onVisibility = () => (document.visibilityState === "hidden" ? markAway() : markBack());
    const onFocus = () => {
      if (document.visibilityState === "visible") markBack();
    };

    if (awaySince.current !== null || document.visibilityState === "hidden") {
      if (document.visibilityState === "hidden") markAway();
      else markBack();
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", markAway);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", markAway);
      window.removeEventListener("focus", onFocus);
      markAway();
    };
  }, [running, stop]);

  // Heartbeats toutes les 20 s quand la page est visible. On ne compte pas sur
  // les minuteries en arrière-plan : le serveur ne retient que les heartbeats reçus.
  useEffect(() => {
    if (!running || !present) return;
    const sessionId = running.sessionId;
    const timer = window.setInterval(async () => {
      const result = await settle(focusHeartbeatAction(sessionId));
      if (result.ok && !result.data.active) {
        setRunning(null);
        setMessage({ tone: "info", text: "Session de focus terminée." });
      }
    }, FOCUS.heartbeatMs);
    return () => window.clearInterval(timer);
  }, [running, present]);

  // Chrono affiché (et dans le titre de l'onglet).
  useEffect(() => {
    if (!running) return;
    const original = document.title;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      document.title = `${formatClock(current - running.startedAtMs)} · Focus`;
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearInterval(timer);
      document.title = original;
    };
  }, [running]);

  // Hors focus, la liste « En train de bosser » se met à jour toutes les 30 s.
  useEffect(() => {
    if (running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [running]);

  const start = () => {
    if (!groupId) return;
    setMessage(null);
    startTransition(async () => {
      const result = await settle(focusStartAction(groupId, channelId));
      if (!result.ok) {
        setMessage({ tone: "error", text: result.message });
        return;
      }
      awaySince.current = null;
      setPresent(true);
      setRunning({ sessionId: result.data.sessionId, groupId, channelId, startedAtMs: Date.now() });
    });
  };

  const changeVisibility = (value: FocusVisibility) => {
    const previous = visibility;
    setVisibility(value);
    startTransition(async () => {
      const result = await settle(setFocusVisibilityAction(value));
      if (!result.ok) {
        setVisibility(previous);
        setMessage({ tone: "error", text: result.message });
      }
    });
  };

  const payload: PresencePayload | null =
    running && present && group
      ? {
          user_id: me.id,
          name: me.firstName,
          avatar_url: me.avatarUrl,
          status: "focus",
          started_at: new Date(running.startedAtMs).toISOString(),
          group_name: group.name,
          channel_label: channel?.name ?? null,
        }
      : null;
  const trackIn = running
    ? presenceTargets(
        visibility,
        running.groupId,
        groups.map((item) => item.id),
      )
    : [];
  const people = useFocusPresence(
    groups.map((item) => item.id),
    me.id,
    trackIn,
    payload,
  );

  const elapsed = running ? now - running.startedAtMs : 0;

  return (
    <div className="flex flex-col gap-5">
      <Card className="flex flex-col items-center gap-5 px-5 py-8 text-center">
        <span
          className={cx(
            "inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium",
            running
              ? present
                ? "bg-focus-soft text-focus-ink"
                : "bg-warn-soft text-warn-ink"
              : "bg-surface-2 text-muted",
          )}
        >
          <span
            className={cx(
              "size-2 rounded-full",
              running ? (present ? "bg-focus" : "bg-warn-ink") : "bg-subtle",
            )}
          />
          {running
            ? present
              ? visibility === "nobody"
                ? "En focus · visible par personne"
                : "En focus · visible par ta classe"
              : "Absent · reviens avant 1 min"
            : "Hors focus"}
        </span>

        <p
          className="font-mono text-5xl font-semibold tracking-tight tabular-nums sm:text-6xl"
          aria-live="off"
        >
          {formatClock(elapsed)}
        </p>

        {running ? (
          <p className="text-muted text-sm">
            {group?.name}
            {channel ? ` · ${channel.name}` : ""}
          </p>
        ) : groups.length > 0 ? (
          <div className="grid w-full max-w-sm grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="sr-only" htmlFor="focus-group">
              Classe
            </label>
            <select
              id="focus-group"
              value={groupId}
              onChange={(event) => {
                setGroupId(event.target.value);
                setChannelId(null);
              }}
              className="border-line bg-bg min-h-11 rounded-md border px-3 text-base"
            >
              {groups.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="focus-channel">
              Matière
            </label>
            <select
              id="focus-channel"
              value={channelId ?? ""}
              onChange={(event) => setChannelId(event.target.value || null)}
              className="border-line bg-bg min-h-11 rounded-md border px-3 text-base"
            >
              <option value="">Toutes matières</option>
              {(group?.channels ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {running ? (
          <Button
            variant="secondary"
            size="lg"
            className="w-full max-w-sm"
            pending={pending}
            onClick={() => stop(null, "user")}
          >
            Arrêter la session
          </Button>
        ) : (
          <Button
            size="lg"
            squircle
            className="focus-cta w-full max-w-sm"
            disabled={!groupId}
            pending={pending}
            onClick={start}
          >
            Lancer le focus
          </Button>
        )}
        <p className="text-subtle max-w-xs text-[13px] leading-relaxed">
          Garde cette page ouverte. Plus d&apos;1 min ailleurs et tu repasses hors ligne.
        </p>
        {/* Réglage rare : rangé dans un petit menu plutôt qu'affiché en grand. */}
        <Menu
          label="Qui me voit (en ligne et en focus)"
          align="left"
          triggerClassName="text-muted hover:text-ink inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-sm"
          trigger={
            <>
              Qui me voit :{" "}
              <span className="text-ink font-medium">
                {VISIBILITY_OPTIONS.find((option) => option.value === visibility)?.label}
              </span>
              <IconChevronDown size={16} />
            </>
          }
        >
          {(close) =>
            VISIBILITY_OPTIONS.map((option) => (
              <MenuItem
                key={option.value}
                onSelect={() => {
                  close();
                  changeVisibility(option.value);
                }}
              >
                <span className="flex items-center justify-between gap-2">
                  {option.label}
                  {visibility === option.value ? <IconCheck size={18} /> : null}
                </span>
              </MenuItem>
            ))
          }
        </Menu>
      </Card>

      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}

      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">En train de bosser</h2>
          <span className="text-muted text-sm">{people.length} en ligne</span>
        </div>
        {people.length === 0 ? (
          <p className="text-muted text-sm">
            Personne pour l&apos;instant. Lance le focus : ta classe te verra.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {people.map((person) => (
              <li key={person.user_id} className="flex items-center gap-3">
                <Avatar name={person.name} src={person.avatar_url ?? null} online />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium">
                    {person.user_id === me.id ? `${person.name} (toi)` : person.name}
                  </p>
                  <p className="text-muted truncate text-[13px]">
                    {person.group_name}
                    {person.channel_label ? ` · ${person.channel_label}` : ""}
                  </p>
                </div>
                <span className="text-muted font-mono text-sm tabular-nums">
                  {formatDuration(Math.max(0, (now - Date.parse(person.started_at)) / 1000))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {group ? (
        <Card className="bg-surface p-4">
          <p className="text-muted text-sm">{group.name} aujourd&apos;hui</p>
          <p className="mt-1 text-lg font-semibold">
            {formatDuration(group.todaySeconds)} de focus cumulées
          </p>
        </Card>
      ) : null}
    </div>
  );
}
