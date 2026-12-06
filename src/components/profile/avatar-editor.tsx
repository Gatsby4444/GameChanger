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
import { AvatarCropper } from "./avatar-cropper";
import { FrameRing } from "@/components/flows/item-art";
import { settle } from "@/lib/settle";

/**
 * Remet la photo à l'endroit (orientation du téléphone) et la réduit : c'est
 * cette version que l'élève recadre (voir AvatarCropper), puis qui part à 256 px.
 */
async function uprightJpeg(file: File): Promise<Blob> {
  return imageCompression(file, {
    maxWidthOrHeight: AVATAR.side * 3,
    maxSizeMB: 2,
    useWebWorker: true,
    fileType: "image/jpeg",
  });
}

export function AvatarEditor({
  userId,
  name,
  avatarUrl,
  frame = null,
}: {
  userId: string;
  name: string;
  avatarUrl: string | null;
  /** Cadre porté (Flows). */
  frame?: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  /** Photo choisie, en attente de recadrage. */
  const [toCrop, setToCrop] = useState<Blob | null>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError(ERROR_MESSAGES.unsupported_file);
      return;
    }
    setBusy("upload");
    try {
      setToCrop(await uprightJpeg(file));
    } catch {
      setError(ERROR_MESSAGES.upload_failed);
      setBusy(null);
    }
  };

  const upload = async (blob: Blob) => {
    setToCrop(null);
    try {
      setPreview(URL.createObjectURL(blob));
      const path = `${userId}/${crypto.randomUUID()}.jpg`;
      const { error: uploadError } = await getBrowserClient()
        .storage.from(AVATAR_BUCKET)
        .upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (uploadError) throw new Error("upload");
      const result = await settle(setAvatarAction(path));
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
    const result = await settle(setAvatarAction(null));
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
      <FrameRing item={frame} size={72}>
        <Avatar name={name} src={shown} size={72} />
      </FrameRing>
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
              void pick(event.target.files?.[0]);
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
      {toCrop ? (
        <AvatarCropper
          source={toCrop}
          onCancel={() => {
            setToCrop(null);
            setBusy(null);
          }}
          onDone={(square) => void upload(square)}
        />
      ) : null}
    </div>
  );
}
