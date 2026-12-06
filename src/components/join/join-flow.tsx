"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createGroupAction,
  joinGroupAction,
  listEstablishmentGroupsAction,
  searchEstablishmentsAction,
  type EstablishmentGroup,
  type EstablishmentHit,
} from "@/app/actions/groups";
import { formatInviteCodeInput, isValidInviteCode } from "@/lib/rules/invite-code";
import { Button, Card, Field, Notice, Spinner, TextInput, cx, inputClass } from "@/components/ui";
import { IconSearch } from "@/components/icons";
import { QrScanner } from "./qr-scanner";
import { settle } from "@/lib/settle";
import { APP_NAME } from "@/config/app";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </Card>
  );
}

export function JoinFlow() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const join = (input: Parameters<typeof joinGroupAction>[0]) => {
    setError(null);
    startTransition(async () => {
      const result = await settle(joinGroupAction(input));
      if (result.ok) router.push(`/g/${result.data.groupId}`);
      else setError(result.message);
    });
  };

  const onScannedUrl = useCallback(
    (value: string) => {
      const match = /\/j\/([A-Za-z0-9_-]{10,100})(?:[?#].*)?$/.exec(value.trim());
      if (match?.[1]) router.push(`/j/${match[1]}`);
      else setError(`Ce QR code n'est pas une invitation ${APP_NAME}.`);
    },
    [router],
  );

  return (
    <div className="flex flex-col gap-4">
      {error ? <Notice>{error}</Notice> : null}
      <QrScanner onUrl={onScannedUrl} />
      <CodeSection pending={pending} onJoin={(code) => join({ kind: "code", value: code })} />
      <SearchSection pending={pending} onJoin={(groupId) => join({ kind: "id", value: groupId })} />
      <CreateSection />
    </div>
  );
}

function CodeSection({ pending, onJoin }: { pending: boolean; onJoin: (code: string) => void }) {
  const [code, setCode] = useState("");
  const valid = isValidInviteCode(code);
  return (
    <Section title="J'ai un code">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) onJoin(code);
        }}
      >
        <label htmlFor="invite-code" className="sr-only">
          Code de la classe
        </label>
        <TextInput
          id="invite-code"
          value={code}
          onChange={(event) => setCode(formatInviteCodeInput(event.target.value))}
          placeholder="ABC-DEF"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          className="flex-1 font-mono tracking-[0.2em] uppercase"
        />
        <Button type="submit" disabled={!valid} pending={pending}>
          Rejoindre
        </Button>
      </form>
    </Section>
  );
}

function SearchSection({
  pending,
  onJoin,
}: {
  pending: boolean;
  onJoin: (groupId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<EstablishmentHit[]>([]);
  const [selected, setSelected] = useState<EstablishmentHit | null>(null);
  const [groups, setGroups] = useState<EstablishmentGroup[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [joining, setJoining] = useState<string | null>(null);

  useEffect(() => {
    if (selected) return;
    const text = query.trim();
    if (text.length < 2) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      const results = await searchEstablishmentsAction(text).catch(() => []);
      if (!cancelled) {
        setHits(results);
        setSearching(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, selected]);

  // Les résultats ne valent que pour une saisie d'au moins 2 caractères.
  const visibleHits = query.trim().length >= 2 ? hits : [];

  const choose = async (hit: EstablishmentHit) => {
    setSelected(hit);
    setGroups(null);
    setGroups(await listEstablishmentGroupsAction(hit.id).catch(() => []));
  };

  return (
    <Section title="Chercher mon établissement">
      {selected ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 text-sm">
              <span className="font-medium">{selected.name}</span>{" "}
              <span className="text-muted">· {selected.city}</span>
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelected(null);
                setGroups(null);
              }}
            >
              Changer
            </Button>
          </div>
          {groups === null ? (
            <Spinner />
          ) : groups.length === 0 ? (
            <p className="text-muted text-sm">
              Aucune classe ici pour l&apos;instant. Crée la tienne juste en dessous.
            </p>
          ) : (
            <ul className="divide-line border-line flex flex-col divide-y rounded-md border">
              {groups.map((group) => (
                <li key={group.id} className="flex items-center gap-3 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{group.name}</p>
                    <p className="text-muted text-[13px]">
                      {group.memberCount} membre{group.memberCount > 1 ? "s" : ""}
                    </p>
                  </div>
                  {group.isMember ? (
                    <span className="text-muted text-sm">Déjà membre</span>
                  ) : (
                    <Button
                      size="sm"
                      disabled={pending}
                      pending={pending && joining === group.id}
                      onClick={() => {
                        setJoining(group.id);
                        onJoin(group.id);
                      }}
                    >
                      Rejoindre
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="relative">
            <IconSearch
              className="text-subtle pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
              size={18}
            />
            <label htmlFor="establishment-search" className="sr-only">
              Nom ou ville de l&apos;établissement
            </label>
            <input
              id="establishment-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Nom ou ville du lycée, de l'école…"
              className={cx(inputClass, "pl-10")}
              autoComplete="off"
            />
          </div>
          {searching ? <Spinner className="text-subtle" /> : null}
          {visibleHits.length > 0 ? (
            <ul className="divide-line border-line flex flex-col divide-y rounded-md border">
              {visibleHits.map((hit) => (
                <li key={hit.id}>
                  <button
                    type="button"
                    onClick={() => void choose(hit)}
                    className="hover:bg-surface flex min-h-12 w-full items-center gap-2 px-3 text-left"
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {hit.name} <span className="text-muted">· {hit.city}</span>
                    </span>
                    <span className="text-subtle text-[13px]">
                      {hit.groupsCount} classe{hit.groupsCount > 1 ? "s" : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : query.trim().length >= 2 && !searching ? (
            <p className="text-muted text-sm">
              Aucun établissement trouvé. Crée ta classe juste en dessous.
            </p>
          ) : null}
        </div>
      )}
    </Section>
  );
}

function CreateSection() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [establishment, setEstablishment] = useState<EstablishmentHit | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<EstablishmentHit[]>([]);

  useEffect(() => {
    if (establishment || query.trim().length < 2) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const results = await searchEstablishmentsAction(query).catch(() => []);
      if (!cancelled) setHits(results);
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, establishment]);

  const visibleHits = establishment || query.trim().length < 2 ? [] : hits;

  if (!open) {
    return (
      <Button variant="ghost" size="lg" block onClick={() => setOpen(true)}>
        Ma classe n&apos;existe pas encore : la créer
      </Button>
    );
  }

  const submit = (formData: FormData) => {
    setError(null);
    const name = String(formData.get("name") ?? "");
    const input = establishment
      ? { name, establishmentId: establishment.id }
      : {
          name,
          establishmentName: String(formData.get("establishmentName") ?? ""),
          establishmentCity: String(formData.get("establishmentCity") ?? ""),
        };
    startTransition(async () => {
      const result = await settle(createGroupAction(input));
      if (result.ok) router.push(`/g/${result.data.groupId}/inviter?nouvelle=1`);
      else setError(result.message);
    });
  };

  return (
    <Section title="Créer ma classe">
      <form action={submit} className="flex flex-col gap-4">
        {establishment ? (
          <div className="bg-surface flex items-center justify-between gap-3 rounded-md px-3 py-2">
            <p className="min-w-0 truncate text-sm">
              {establishment.name} <span className="text-muted">· {establishment.city}</span>
            </p>
            <Button variant="ghost" size="sm" onClick={() => setEstablishment(null)}>
              Changer
            </Button>
          </div>
        ) : (
          <>
            <Field
              label="Établissement"
              htmlFor="establishmentName"
              hint="S'il existe déjà, choisis-le dans la liste."
            >
              <TextInput
                id="establishmentName"
                name="establishmentName"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Lycée Jean-Moulin"
                required
                minLength={2}
                maxLength={120}
                autoComplete="off"
              />
            </Field>
            {visibleHits.length > 0 ? (
              <ul className="divide-line border-line -mt-2 flex flex-col divide-y rounded-md border">
                {visibleHits.map((hit) => (
                  <li key={hit.id}>
                    <button
                      type="button"
                      onClick={() => setEstablishment(hit)}
                      className="hover:bg-surface flex min-h-11 w-full items-center px-3 text-left text-sm"
                    >
                      {hit.name} <span className="text-muted ml-1">· {hit.city}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <Field label="Ville" htmlFor="establishmentCity">
              <TextInput
                id="establishmentCity"
                name="establishmentCity"
                required
                maxLength={80}
                placeholder="Lyon"
              />
            </Field>
          </>
        )}
        <Field
          label="Nom de la classe"
          htmlFor="group-name"
          hint="Par exemple « IE1 — Groupe A » ou « Terminale 3 »."
        >
          <TextInput id="group-name" name="name" required maxLength={80} />
        </Field>
        {error ? <Notice>{error}</Notice> : null}
        <Button type="submit" size="lg" block pending={pending}>
          Créer la classe
        </Button>
      </form>
    </Section>
  );
}
