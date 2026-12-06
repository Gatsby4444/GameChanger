import type { CSSProperties, ReactNode } from "react";
import { cx } from "@/components/ui";

// Le dessin des objets des Flows, par identifiant (le catalogue et ses règles
// vivent en base : table reward_items). Un identifiant inconnu retombe sur le
// dessin par défaut de son genre. Les emojis sont provisoires : ils seront
// remplacés par les images de Jay (Gemini), au même identifiant.

const FLAMES: Record<string, [string, string, string]> = {
  // [bas, haut, cœur]
  flame_classic: ["#ff3d00", "#ffb21a", "#fff3c4"],
  flame_jade: ["#0f9d58", "#7be3a7", "#e8fff1"],
  flame_glacier: ["#1c7ed6", "#74e0ff", "#f0fbff"],
  flame_violette: ["#7c3aed", "#f0abfc", "#fdf4ff"],
  flame_comete: ["#1e40af", "#a5b4fc", "#ffffff"],
};

/** Une flamme de série, à l'apparence choisie. */
export function FlameArt({
  item,
  size = 24,
  animated = false,
  dim = false,
}: {
  item: string | null;
  size?: number;
  animated?: boolean;
  /** Pas encore travaillé aujourd'hui : flamme éteinte. */
  dim?: boolean;
}) {
  const [low, high, core] = FLAMES[item ?? ""] ?? FLAMES.flame_classic!;
  const id = `flame-${item ?? "classic"}-${size}`;
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={cx(animated && !dim && "flows-flicker", dim && "opacity-35 grayscale")}
      style={{ transformOrigin: "50% 90%" }}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={low} />
          <stop offset="1" stopColor={high} />
        </linearGradient>
      </defs>
      <path
        d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z"
        fill={`url(#${id})`}
      />
      <path
        d="M12 12c.5 2 3 3 3 5a3 3 0 0 1-6 0c0-1.5 1-2.5 1.5-3 0 1 .5 1.5 1 1.5 0-1.5-.5-2.5.5-3.5z"
        fill={core}
      />
      {item === "flame_comete" ? (
        <path d="M18 3l.8 1.7L20.5 5.5l-1.7.8L18 8l-.8-1.7-1.7-.8 1.7-.8z" fill="#ffffff" />
      ) : null}
    </svg>
  );
}

const FRAMES: Record<string, string> = {
  frame_aurore: "conic-gradient(#ff6b6b, #ffd23f, #4ade80, #38bdf8, #a78bfa, #ff6b6b)",
  frame_ocean: "conic-gradient(#0ea5e9, #14b8a6, #22d3ee, #0ea5e9)",
  frame_braise: "conic-gradient(#ef4444, #f97316, #facc15, #ef4444)",
  frame_menthe: "conic-gradient(#34d399, #a7f3d0, #10b981, #34d399)",
  frame_or: "conic-gradient(#b45309, #fde68a, #f59e0b, #fff7d6, #b45309)",
};

/** Un cadre autour d'une photo de profil (rien si aucun cadre). */
export function FrameRing({
  item,
  size,
  children,
}: {
  item: string | null;
  size: number;
  children: ReactNode;
}) {
  const ring = item ? FRAMES[item] : undefined;
  if (!ring) return <>{children}</>;
  const pad = Math.max(3, Math.round(size * 0.07));
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size + pad * 2, height: size + pad * 2 }}
    >
      <span
        aria-hidden="true"
        className="flows-spin absolute inset-0 rounded-full"
        style={{ background: ring }}
      />
      <span className="bg-bg relative rounded-full p-[2px]">{children}</span>
    </span>
  );
}

const EMOJIS: Record<string, { bg: string; draw: ReactNode }> = {
  emoji_eureka: {
    bg: "#ffd23f",
    draw: (
      <>
        <circle cx="42" cy="50" r="7" fill="#3d2600" />
        <circle cx="78" cy="50" r="7" fill="#3d2600" />
        <path
          d="M38 74c8 14 36 14 44 0"
          stroke="#3d2600"
          strokeWidth="6"
          fill="none"
          strokeLinecap="round"
        />
        <path d="M60 2l6 16h-12z" fill="#fff6c7" />
      </>
    ),
  },
  emoji_cerveau: {
    bg: "#ff9ec4",
    draw: (
      <>
        <path
          d="M30 62c-8-20 10-34 30-30 20-4 38 10 30 30-4 12-56 12-60 0z"
          fill="#ffc8dd"
          stroke="#9d174d"
          strokeWidth="4"
        />
        <path
          d="M60 34v40M44 46c6 4 6 10 0 14M76 46c-6 4-6 10 0 14"
          stroke="#9d174d"
          strokeWidth="4"
          fill="none"
        />
        <path d="M50 92c4-8 16-8 20 0" stroke="#f97316" strokeWidth="5" fill="none" />
      </>
    ),
  },
  emoji_cafe: {
    bg: "#c08457",
    draw: (
      <>
        <rect x="32" y="44" width="48" height="40" rx="8" fill="#fff" />
        <path d="M80 52h8a8 8 0 0 1 0 16h-8" stroke="#fff" strokeWidth="6" fill="none" />
        <path
          d="M44 30c4-6-4-8 0-14M58 30c4-6-4-8 0-14"
          stroke="#fff"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
      </>
    ),
  },
  emoji_fusee: {
    bg: "#6366f1",
    draw: (
      <>
        <path d="M60 18c16 10 20 34 12 54H48c-8-20-4-44 12-54z" fill="#fff" />
        <circle cx="60" cy="46" r="8" fill="#38bdf8" />
        <path d="M48 72l-10 12h18zM72 72l10 12H64z" fill="#f97316" />
        <path d="M54 84h12l-6 16z" fill="#facc15" />
      </>
    ),
  },
  emoji_cent: {
    bg: "#ef4444",
    draw: (
      <text
        x="60"
        y="74"
        textAnchor="middle"
        fontSize="40"
        fontWeight="900"
        fill="#fff"
        fontFamily="Inter, sans-serif"
      >
        100
      </text>
    ),
  },
  emoji_zen: {
    bg: "#86efac",
    draw: (
      <>
        <path
          d="M36 52c4 4 10 4 14 0M70 52c4 4 10 4 14 0"
          stroke="#14532d"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M48 76c8 6 16 6 24 0"
          stroke="#14532d"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
      </>
    ),
  },
};

/** Un emoji (dessin provisoire en attendant les images de Jay). */
export function EmojiArt({ item, size = 48 }: { item: string; size?: number }) {
  const emoji = EMOJIS[item] ?? EMOJIS.emoji_eureka!;
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 120 120">
      <circle cx="60" cy="60" r="56" fill={emoji.bg} />
      {emoji.draw}
    </svg>
  );
}

/** Fond de l'en-tête d'une classe : bannière, texture et thème débloqués. */
export function classDecorStyle(decor: {
  banner: string | null;
  texture: string | null;
  theme: string | null;
}): CSSProperties {
  const base =
    decor.theme === "theme_nuit"
      ? "linear-gradient(160deg, #0b1026, #1e1b4b 60%, #312e81)"
      : decor.banner === "banner_aurore"
        ? "linear-gradient(135deg, #4f46e5, #db2777)"
        : decor.banner === "banner_ardoise"
          ? "linear-gradient(135deg, #1e3a8a, #475569)"
          : // Aucun bandeau gagné : la couleur de bandeau du thème de l'élève, foncée
            // en clair comme en sombre (texte blanc dessus, contraste vérifié par
            // themes.test.ts : on-banner / banner).
            "linear-gradient(var(--color-banner), var(--color-banner))";
  const layers: string[] = [];
  const sizes: string[] = [];
  if (decor.theme === "theme_nuit") {
    layers.push(
      "radial-gradient(1.5px 1.5px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 20%, #fff, transparent), radial-gradient(1.5px 1.5px at 45% 70%, #fde68a, transparent)",
    );
    sizes.push("120px 80px");
  }
  if (decor.texture === "texture_points") {
    layers.push("radial-gradient(rgba(255,255,255,.2) 1px, transparent 1px)");
    sizes.push("14px 14px");
  } else if (decor.texture === "texture_quadrille") {
    layers.push(
      "linear-gradient(rgba(255,255,255,.14) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.14) 1px, transparent 1px)",
    );
    sizes.push("16px 16px, 16px 16px");
  }
  return {
    backgroundImage: [...layers, base].join(", "),
    backgroundSize: [...sizes, "auto"].join(", "),
  };
}

/** Aperçu de n'importe quel objet (collection, récompenses, mot plié). */
export function ItemPreview({ id, kind, size = 56 }: { id: string; kind: string; size?: number }) {
  if (kind === "flame") return <FlameArt item={id} size={size} animated />;
  if (kind === "emoji") return <EmojiArt item={id} size={size} />;
  if (kind === "frame") {
    return (
      <FrameRing item={id} size={size - 10}>
        <span
          className="bg-surface-2 text-muted flex items-center justify-center rounded-full font-semibold"
          style={{ width: size - 14, height: size - 14 }}
        >
          ?
        </span>
      </FrameRing>
    );
  }
  if (kind === "banner" || kind === "texture" || kind === "theme") {
    const style = classDecorStyle({
      banner: kind === "banner" ? id : "banner_ardoise",
      texture: kind === "texture" ? id : null,
      theme: kind === "theme" ? id : null,
    });
    return (
      <span className="block rounded-lg" style={{ ...style, width: size, height: size * 0.66 }} />
    );
  }
  if (kind === "emoji_pack") {
    return (
      <span className="flex -space-x-3">
        <EmojiArt item="emoji_fusee" size={size * 0.6} />
        <EmojiArt item="emoji_cerveau" size={size * 0.6} />
        <EmojiArt item="emoji_eureka" size={size * 0.6} />
      </span>
    );
  }
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24">
      <path d="M12 2l3 6 6 1-4.5 4.5L18 20l-6-3-6 3 1.5-6.5L3 9l6-1z" fill="#f59e0b" />
    </svg>
  );
}
