"use client";

import { useState, useTransition } from "react";
import { setHandleAction } from "@/app/actions/friends";
import { friendLinkPath } from "@/lib/rules/handle";
import { Button, Notice, cx, inputClass } from "@/components/ui";
import { IconShare } from "@/components/icons";
import { settle } from "@/lib/settle";
import { APP_NAME } from "@/config/app";

/** Identifiant @ : le modifier, et partager son lien pour être ajouté en ami. */
export function HandleForm({ handle }: { handle: string | null }) {
  const [value, setValue] = useState(handle ?? "");
  const [saved, setSaved] = useState(handle);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const share = async () => {
    if (!saved) return;
    const url = `${window.location.origin}${friendLinkPath(saved)}`;
    if (navigator.share) {
      await navigator.share({ title: `Ajoute-moi sur ${APP_NAME}`, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setMessage({ tone: "success", text: "Lien copié." });
  };

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await settle(setHandleAction(value));
          if (!result.ok) {
            setMessage({ tone: "error", text: result.message });
            return;
          }
          setSaved(result.data.handle);
          setValue(result.data.handle);
          setMessage({ tone: "success", text: "Identifiant enregistré." });
        });
      }}
    >
      <label htmlFor="handle" className="text-sm font-medium">
        Ton identifiant (pour être ajouté en ami)
      </label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="text-muted pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2">
            @
          </span>
          <input
            id="handle"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setMessage(null);
            }}
            autoCapitalize="none"
            autoCorrect="off"
            maxLength={21}
            className={cx(inputClass, "pl-8")}
          />
        </div>
        <Button type="submit" pending={pending} disabled={!value.trim() || value === saved}>
          Enregistrer
        </Button>
      </div>
      {saved ? (
        <Button
          type="button"
          variant="secondary"
          className="self-start"
          onClick={() => void share()}
        >
          <IconShare size={16} />
          Partager mon lien
        </Button>
      ) : null}
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
    </form>
  );
}
