// Côté navigateur : enregistrer les pages d'une fiche sur l'appareil.
// - Téléphone (iPhone, Android) : la feuille de partage du système, qui propose
//   « Enregistrer l'image » (dans Photos) pour une ou plusieurs images à la fois.
// - Sinon : téléchargement classique ; plusieurs fichiers partent dans un .zip.
// Les fichiers sont gardés en mémoire dès que la photo est affichée : au toucher,
// la feuille de partage s'ouvre tout de suite (le système refuse de l'ouvrir si
// le geste de l'élève est trop ancien).

export type DownloadItem = { url: string; name: string };

const cache = new Map<string, Promise<File>>();

/**
 * Récupère (une seule fois) le fichier derrière une adresse signée. `low` : en
 * arrière-plan, après ce que l'élève est en train de regarder.
 */
export function prefetchFile(item: DownloadItem, priority: "low" | "auto" = "auto"): Promise<File> {
  const key = `${item.url}#${item.name}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = fetch(item.url, { priority }).then(async (response) => {
      if (!response.ok) throw new Error("download_failed");
      const blob = await response.blob();
      return new File([blob], item.name, { type: blob.type || "application/octet-stream" });
    });
    pending.catch(() => cache.delete(key));
    cache.set(key, pending);
  }
  return pending;
}

/**
 * Prépare tous les fichiers d'une fiche en arrière-plan, UN PAR UN et en priorité
 * basse : 7 photos d'environ 1 Mo demandées d'un coup passaient avant la photo
 * que l'élève voulait voir (affichée à moitié sur 4G).
 */
export async function prefetchInBackground(items: DownloadItem[]): Promise<void> {
  for (const item of items) {
    await prefetchFile(item, "low").catch(() => undefined);
  }
}

function triggerDownload(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export type SaveResult = "shared" | "downloaded" | "cancelled" | "failed";

/**
 * Enregistre un ou plusieurs fichiers. `zipName` : nom de l'archive quand il
 * faut regrouper plusieurs fichiers (ordinateur).
 */
export async function saveFiles(items: DownloadItem[], zipName: string): Promise<SaveResult> {
  let files: File[];
  try {
    files = await Promise.all(items.map((item) => prefetchFile(item)));
  } catch {
    return "failed";
  }
  if (files.length === 0) return "failed";

  const touch = window.matchMedia("(pointer: coarse)").matches;
  if (touch && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      // Partage refusé (geste trop ancien, type non accepté) : on télécharge à la place.
    }
  }

  const [first] = files;
  if (files.length === 1 && first) {
    triggerDownload(first, first.name);
    return "downloaded";
  }
  const { zipSync } = await import("fflate");
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const file of files) {
    // Photos et PDF sont déjà compressés : on les range sans recompresser (plus rapide).
    entries[file.name] = [new Uint8Array(await file.arrayBuffer()), { level: 0 }];
  }
  const zipped = zipSync(entries);
  triggerDownload(new Blob([zipped.buffer as ArrayBuffer], { type: "application/zip" }), zipName);
  return "downloaded";
}
