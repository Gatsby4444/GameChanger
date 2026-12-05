"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import imageCompression from "browser-image-compression";
import { setAvatarAction } from "@/app/actions/auth";
import { getBrowserClient } from "@/lib/supabase/browser";
import { ERROR_MESSAGES } from "@/lib/errors";
import { AVATAR, AVATAR_BUCKET } from "@/config/app";
import { Avatar, Button, Notice } from "@/components/ui";
import { IconCamera } from "@/components/icons";

/**
 * Recadre la photo choisie en carré (centre de l'image), à 256 px : léger à
 * envoyer et à afficher partout où le prénom apparaît.
 */
async function squareJpeg(file: File): Promise<Blob> {
  // La compression remet d'abord la photo à l'endroit (orientation du téléphone).
  const upright = await imageCompression(file, {
    maxWidthOrHeight: AVATAR.side * 3,
    maxSizeMB: 2,
    useWebWorker: true,
    fileType: "image/jpeg",
  });
  const bitmap = await createImageBitmap(upright);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR.side;
  canvas.height = AVATAR.side;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    AVATAR.side,
    AVATAR.side,
  );
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("blob"))), "image/jpeg", 0.85),
  );
}

export function AvatarEditor({
  userId,
  name,
  avatarUrl,
}: {
  userId: string;
  name: string;
  avatarUrl: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy("upload");
    try {
      const blob = await squareJpeg(file);
      setPreview(URL.createObjectURL(blob));
      const path = `${userId}/${crypto.randomUUID()}.jpg`;
      const { error: uploadError } = await getBrowserClient()
        .storage.from(AVATAR_BUCKET)
        .upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (uploadError) throw new Error("upload");
      const result = await setAvatarAction(path);
      if (!result.ok) throw new Error(result.code);
      router.refresh();
    } catch {
      setPreview(null);
      setError(ERROR_MESSAGES.upload_failed);
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setError(null);
    setBusy("remove");
    const result = await setAvatarAction(null);
    setBusy(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setPreview(null);
    router.refresh();
  };

  const shown = preview ?? avatarUrl;
  return (
    <div className="flex items-center gap-4">
      <Avatar name={name} src={shown} size={72} />
      <div className="flex flex-col items-start gap-1">
        <label className="border-line hover:bg-surface inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-4 text-[15px] font-medium">
          <IconCamera size={18} />
          {busy === "upload" ? "Envoi…" : shown ? "Changer la photo" : "Ajouter une photo"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy !== null}
            onChange={(event) => {
              void upload(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        {shown ? (
          <Button
            variant="ghost"
            size="sm"
            pending={busy === "remove"}
            onClick={() => void remove()}
          >
            Retirer la photo
          </Button>
        ) : null}
        {error ? <Notice>{error}</Notice> : null}
      </div>
    </div>
  );
}
