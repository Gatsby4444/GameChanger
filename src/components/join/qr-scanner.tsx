"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Notice } from "@/components/ui";
import { IconCamera, IconClose } from "@/components/icons";

type Detector = { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type DetectorConstructor = new (options: { formats: string[] }) => Detector;

function getDetector(): DetectorConstructor | null {
  const candidate = (globalThis as { BarcodeDetector?: DetectorConstructor }).BarcodeDetector;
  return typeof candidate === "function" ? candidate : null;
}

/**
 * Scanner de QR code dans la page quand le navigateur sait le faire (Chrome
 * Android). Sinon (Safari iOS notamment), on explique d'utiliser l'appareil
 * photo du téléphone, qui ouvre directement le lien d'invitation.
 */
export function QrScanner({ onUrl }: { onUrl: (url: string) => void }) {
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!open) return;
    const Detector = getDetector();
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    void (async () => {
      try {
        if (!Detector || !navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        const video = videoRef.current;
        if (!video || stopped) return;
        video.srcObject = stream;
        await video.play();
        const detector = new Detector({ formats: ["qr_code"] });
        const scan = async () => {
          if (stopped) return;
          const codes = await detector.detect(video).catch(() => []);
          const value = codes[0]?.rawValue;
          if (value) {
            setOpen(false);
            onUrl(value);
            return;
          }
          frame = window.requestAnimationFrame(() => void scan());
        };
        void scan();
      } catch (error) {
        setOpen(false);
        setProblem(
          error instanceof Error && error.message === "unsupported"
            ? "Ton navigateur ne sait pas lire les QR codes ici. Ouvre l'appareil photo de ton téléphone et vise le QR code : le lien s'ouvrira tout seul."
            : "Impossible d'utiliser la caméra. Autorise-la, ou ouvre l'appareil photo du téléphone et vise le QR code.",
        );
      }
    })();
    return () => {
      stopped = true;
      window.cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [open, onUrl]);

  return (
    <div className="flex flex-col gap-3">
      {open ? (
        <div className="relative overflow-hidden rounded-lg bg-black">
          <video ref={videoRef} className="aspect-square w-full object-cover" playsInline muted />
          <Button
            variant="secondary"
            size="sm"
            className="absolute top-3 right-3"
            onClick={() => setOpen(false)}
            aria-label="Fermer la caméra"
          >
            <IconClose size={18} />
          </Button>
        </div>
      ) : (
        <Button
          variant="secondary"
          size="lg"
          block
          onClick={() => {
            setProblem(null);
            setOpen(true);
          }}
        >
          <IconCamera size={20} />
          Scanner le QR code de la classe
        </Button>
      )}
      {problem ? <Notice tone="info">{problem}</Notice> : null}
    </div>
  );
}
