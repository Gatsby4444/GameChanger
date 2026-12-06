"use client";

import { useState, useTransition } from "react";
import { regenerateCourseAction } from "@/app/actions/notes";
import { Button } from "@/components/ui";
import { IconRefresh } from "@/components/icons";
import { settle } from "@/lib/settle";

export function RegenerateButton({ sessionId }: { sessionId: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        size="sm"
        pending={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await settle(regenerateCourseAction(sessionId));
            setMessage(
              result.ok
                ? "Régénération lancée : la nouvelle version arrive dans une à deux minutes."
                : result.message,
            );
          })
        }
      >
        <IconRefresh size={16} />
        Régénérer
      </Button>
      {message ? <span className="text-muted text-[13px]">{message}</span> : null}
    </div>
  );
}
