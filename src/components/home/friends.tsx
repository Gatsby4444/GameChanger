"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  blockUserAction,
  findByHandleAction,
  removeFriendAction,
  respondFriendRequestAction,
  sendFriendRequestAction,
} from "@/app/actions/friends";
import type { FoundProfile, FriendEntry, FriendRelation } from "@/lib/data/social";
import { friendLinkPath } from "@/lib/rules/handle";
import {
  FullScreen,
  Menu,
  MenuItem,
  ScreenBar,
  iconButtonClass,
  useOverlay,
} from "@/components/overlay";
import { Avatar, Button, Notice, inputClass } from "@/components/ui";
import { IconClose, IconMore, IconSearch, IconShare } from "@/components/icons";
import { settle } from "@/lib/settle";
import { APP_NAME } from "@/config/app";

// Amis : chercher quelqu'un par son identifiant exact, demandes reçues et
// envoyées, liste d'amis (retirer, bloquer). Les règles sont tenues par la base.

export const FRIENDS_OVERLAY = "amis";

/** Ouvre l'écran « Mes amis ». */
export function FriendsTrigger({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { show } = useOverlay(FRIENDS_OVERLAY);
  return (
    <button type="button" onClick={() => show()} className={className}>
      {children}
    </button>
  );
}

/** Le bouton qui correspond à la relation avec un élève (ajouter, accepter…). */
export function FriendButton({
  userId,
  relation,
  onDone,
}: {
  userId: string;
  relation: FriendRelation;
  onDone?: (relation: FriendRelation) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useState(relation);
  const [error, setError] = useState<string | null>(null);
  const run = (action: () => Promise<{ ok: boolean; message?: string }>, next: FriendRelation) =>
    startTransition(async () => {
      setError(null);
      const result = await action();
      if (!result.ok) {
        setError(result.message ?? null);
        return;
      }
      setCurrent(next);
      onDone?.(next);
      router.refresh();
    });

  return (
    <div className="flex flex-col items-end gap-1">
      {current === "me" ? (
        <span className="text-muted text-sm">C&apos;est toi</span>
      ) : current === "friend" ? (
        <span className="text-focus-ink text-sm font-medium">Ami</span>
      ) : current === "pending_out" ? (
        <Button
          size="sm"
          variant="secondary"
          pending={pending}
          onClick={() => run(() => removeFriendAction(userId), "none")}
        >
          Demande envoyée · Annuler
        </Button>
      ) : current === "pending_in" ? (
        <Button
          size="sm"
          pending={pending}
          onClick={() => run(() => respondFriendRequestAction(userId, true), "friend")}
        >
          Accepter
        </Button>
      ) : current === "none" ? (
        <Button
          size="sm"
          pending={pending}
          onClick={() =>
            startTransition(async () => {
              setError(null);
              const result = await settle(sendFriendRequestAction(userId));
              if (!result.ok) {
                setError(result.message);
                return;
              }
              const next = result.data.status === "accepted" ? "friend" : "pending_out";
              setCurrent(next);
              onDone?.(next);
              router.refresh();
            })
          }
        >
          Ajouter en ami
        </Button>
      ) : null}
      {error ? <Notice>{error}</Notice> : null}
    </div>
  );
}

/** Une demande reçue, avec Accepter / Refuser (accueil et écran des amis). */
export function IncomingRequest({ friend }: { friend: FriendEntry }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [choice, setChoice] = useState<"accept" | "refuse" | null>(null);
  const answer = (accept: boolean) => {
    setChoice(accept ? "accept" : "refuse");
    startTransition(async () => {
      await settle(respondFriendRequestAction(friend.userId, accept));
      router.refresh();
    });
  };
  return (
    <div className="flex items-center gap-3">
      <Avatar name={friend.firstName} src={friend.avatarUrl} size={40} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{friend.firstName}</p>
        <p className="text-muted truncate text-[13px]">@{friend.handle} veut être ton ami</p>
      </div>
      <Button
        size="sm"
        variant="ghost"
        pending={pending && choice === "refuse"}
        onClick={() => answer(false)}
      >
        Refuser
      </Button>
      <Button size="sm" pending={pending && choice === "accept"} onClick={() => answer(true)}>
        Accepter
      </Button>
    </div>
  );
}

/** Écran plein « Mes amis », posé une fois dans la page d'accueil. */
export function FriendsScreen({
  myHandle,
  friends,
}: {
  myHandle: string | null;
  friends: FriendEntry[];
}) {
  const { open, hide } = useOverlay(FRIENDS_OVERLAY);
  if (!open) return null;
  return <FriendsContent myHandle={myHandle} friends={friends} onClose={() => hide()} />;
}

function FriendsContent({
  myHandle,
  friends,
  onClose,
}: {
  myHandle: string | null;
  friends: FriendEntry[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<FoundProfile | null | undefined>(undefined);
  const [copied, setCopied] = useState(false);

  const search = async () => {
    if (!query.trim()) return;
    setSearching(true);
    const found = await settle(findByHandleAction(query));
    setSearching(false);
    setResult(found.ok ? found.data : null);
  };

  const share = async () => {
    if (!myHandle) return;
    const url = `${window.location.origin}${friendLinkPath(myHandle)}`;
    if (navigator.share) {
      await navigator.share({ title: `Ajoute-moi sur ${APP_NAME}`, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setCopied(true);
  };

  const incoming = friends.filter((friend) => friend.status === "incoming");
  const outgoing = friends.filter((friend) => friend.status === "outgoing");
  const accepted = friends.filter((friend) => friend.status === "friend");

  return (
    <FullScreen label="Mes amis" onClose={onClose}>
      <ScreenBar>
        <button type="button" aria-label="Fermer" onClick={onClose} className={iconButtonClass}>
          <IconClose size={22} />
        </button>
        <p className="min-w-0 flex-1 truncate px-1 font-semibold">Mes amis</p>
      </ScreenBar>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        {myHandle ? (
          <div className="bg-surface flex items-center gap-3 rounded-xl p-3.5">
            <div className="min-w-0 flex-1">
              <p className="text-muted text-[13px]">Ton identifiant</p>
              <p className="truncate text-[17px] font-semibold">@{myHandle}</p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => void share()}>
              <IconShare size={16} />
              {copied ? "Lien copié" : "Partager"}
            </Button>
          </div>
        ) : null}

        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void search();
          }}
        >
          <label htmlFor="friend-handle" className="text-sm font-medium">
            Ajouter un ami avec son identifiant
          </label>
          <div className="flex gap-2">
            <input
              id="friend-handle"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setResult(undefined);
              }}
              placeholder="@identifiant"
              autoCapitalize="none"
              autoCorrect="off"
              className={inputClass}
            />
            <Button type="submit" aria-label="Chercher" pending={searching} className="min-w-12">
              <IconSearch size={18} />
            </Button>
          </div>
          {result === null ? (
            <p className="text-muted text-sm">
              Personne n&apos;a cet identifiant. Vérifie l&apos;orthographe.
            </p>
          ) : result ? (
            <div className="border-line flex items-center gap-3 rounded-xl border p-3">
              <Avatar name={result.firstName} src={result.avatarUrl} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{result.firstName}</p>
                <p className="text-muted truncate text-[13px]">@{result.handle}</p>
              </div>
              <FriendButton userId={result.userId} relation={result.relation} />
            </div>
          ) : null}
        </form>

        {incoming.length > 0 ? (
          <section className="flex flex-col gap-3">
            <h2 className="font-semibold">Demandes reçues ({incoming.length})</h2>
            {incoming.map((friend) => (
              <IncomingRequest key={friend.userId} friend={friend} />
            ))}
          </section>
        ) : null}

        <section className="flex flex-col gap-3">
          <h2 className="font-semibold">Mes amis ({accepted.length})</h2>
          {accepted.length === 0 ? (
            <p className="text-muted text-sm">
              Pas encore d&apos;ami. Partage ton identifiant ou cherche celui d&apos;un ami.
            </p>
          ) : (
            accepted.map((friend) => <FriendRow key={friend.userId} friend={friend} />)
          )}
        </section>

        {outgoing.length > 0 ? (
          <section className="flex flex-col gap-3">
            <h2 className="font-semibold">Demandes envoyées</h2>
            {outgoing.map((friend) => (
              <div key={friend.userId} className="flex items-center gap-3">
                <Avatar name={friend.firstName} src={friend.avatarUrl} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{friend.firstName}</p>
                  <p className="text-muted truncate text-[13px]">@{friend.handle}</p>
                </div>
                <FriendButton userId={friend.userId} relation="pending_out" />
              </div>
            ))}
          </section>
        ) : null}
      </div>
    </FullScreen>
  );
}

function FriendRow({ friend }: { friend: FriendEntry }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [gone, setGone] = useState(false);
  if (gone) return null;
  const act = (action: () => Promise<{ ok: boolean }>) =>
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setGone(true);
        router.refresh();
      }
    });
  return (
    <div className="flex items-center gap-3">
      <Avatar name={friend.firstName} src={friend.avatarUrl} size={40} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{friend.firstName}</p>
        <p className="text-muted truncate text-[13px]">@{friend.handle}</p>
      </div>
      <Menu label={`Plus d'options pour ${friend.firstName}`} trigger={<IconMore size={20} />}>
        {(close) => (
          <>
            <MenuItem
              onSelect={() => {
                close();
                act(() => removeFriendAction(friend.userId));
              }}
            >
              Retirer de mes amis
            </MenuItem>
            <MenuItem
              tone="danger"
              hint="Il ne pourra plus te trouver ni te demander en ami."
              onSelect={() => {
                close();
                act(() => blockUserAction(friend.userId));
              }}
            >
              Bloquer
            </MenuItem>
          </>
        )}
      </Menu>
    </div>
  );
}
