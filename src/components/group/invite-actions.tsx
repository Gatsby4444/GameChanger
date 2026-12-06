"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { regenerateInviteAction, removeMemberAction } from "@/app/actions/groups";
import { Button, Notice } from "@/components/ui";
import { IconCheck, IconCopy, IconLink, IconRefresh } from "@/components/icons";
import { settle } from "@/lib/settle";
import { APP_NAME } from "@/config/app";

const noSubscription = () => () => undefined;

export function CopyLinkButton({ url, groupName }: { url: string; groupName: string }) {
  const [copied, setCopied] = useState(false);
  // Le partage natif n'existe que dans certains navigateurs : décidé après
  // l'affichage, pour que le serveur et le navigateur produisent le même HTML.
  const canShare = useSyncExternalStore(
    noSubscription,
    () => typeof navigator.share === "function",
    () => false,
  );
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <Button
        size="lg"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2500);
          } catch {
            window.prompt("Copie ce lien :", url);
          }
        }}
      >
        {copied ? <IconCheck size={18} /> : <IconCopy size={18} />}
        {copied ? "Lien copié" : "Copier le lien"}
      </Button>
      {canShare ? (
        <Button
          variant="secondary"
          size="lg"
          onClick={() =>
            void navigator
              .share({ title: `Rejoins ${groupName} sur ${APP_NAME}`, url })
              .catch(() => undefined)
          }
        >
          <IconLink size={18} />
          Partager
        </Button>
      ) : null}
    </div>
  );
}

export function RegenerateInviteButton({ groupId }: { groupId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!confirming) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
        <IconRefresh size={16} />
        Nouveau lien et nouveau code
      </Button>
    );
  }
  return (
    <div className="bg-surface flex flex-col gap-2 rounded-md p-3">
      <p className="text-sm">
        L&apos;ancien lien, l&apos;ancien QR code et l&apos;ancien code ne marcheront plus. Les
        membres actuels restent.
      </p>
      <div className="flex gap-2">
        <Button
          size="sm"
          pending={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await settle(regenerateInviteAction(groupId));
              if (result.ok) {
                setConfirming(false);
                router.refresh();
              } else setError(result.message);
            })
          }
        >
          Confirmer
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
          Annuler
        </Button>
      </div>
      {error ? <Notice>{error}</Notice> : null}
    </div>
  );
}

export function RemoveMemberButton({
  groupId,
  userId,
  label,
  redirectTo,
}: {
  groupId: string;
  userId: string;
  label: string;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      {confirming ? (
        <div className="flex gap-1">
          <Button
            variant="danger"
            size="sm"
            pending={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await settle(removeMemberAction(groupId, userId));
                if (!result.ok) setError(result.message);
                else if (redirectTo) router.push(redirectTo);
                else router.refresh();
              })
            }
          >
            Confirmer
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
            Annuler
          </Button>
        </div>
      ) : (
        <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
          {label}
        </Button>
      )}
      {error ? <p className="text-danger-ink text-xs">{error}</p> : null}
    </div>
  );
}
