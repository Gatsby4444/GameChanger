// Primitives d'interface communes. Couleurs par rôle (thèmes, globals.css) :
// boutons principaux dans la couleur d'action foncée (accent), boutons vifs dans
// la couleur vive (vivid). Zones tactiles d'au moins 44 px, champs en 16 px
// (pas de zoom iOS).
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LinkPending } from "./link-pending";
import { SquircleShape } from "./shape/squircle";

export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "accent" | "ghost" | "danger";
type Size = "md" | "lg" | "sm";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-accent text-on-accent hover:bg-accent-hover disabled:bg-accent/40",
  secondary: "border border-line bg-bg text-ink hover:bg-surface disabled:text-subtle",
  accent: "bg-vivid text-on-vivid font-semibold hover:brightness-95 disabled:opacity-50",
  ghost: "text-ink hover:bg-surface disabled:text-subtle",
  danger: "border border-line bg-bg text-danger-ink hover:bg-danger-soft disabled:text-subtle",
};

const SIZES: Record<Size, string> = {
  sm: "min-h-11 px-3 text-sm",
  md: "min-h-11 px-4 text-[15px]",
  lg: "min-h-13 px-5 text-base",
};

/**
 * Bouton en squircle (coins continus) : le fond devient une forme dessinée derrière
 * le contenu ; la couleur passe du fond CSS au remplissage de la forme.
 */
const SQUIRCLE_FILL: Partial<Record<Variant, string>> = {
  primary: "fill-accent group-hover:fill-accent-hover group-disabled:opacity-40",
  accent: "fill-vivid group-hover:brightness-95 group-disabled:opacity-50",
};
const SQUIRCLE_BUTTON = "group relative isolate !bg-transparent hover:!brightness-100";

function squircleOf(variant: Variant, squircle: boolean) {
  const fill = squircle ? SQUIRCLE_FILL[variant] : undefined;
  return fill ? <SquircleShape radius={16} className={fill} /> : null;
}

export function buttonClass(
  variant: Variant = "primary",
  size: Size = "md",
  block = false,
): string {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-[color,background-color,border-color,transform,filter] duration-150 select-none active:scale-[0.97] disabled:active:scale-100",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed",
    VARIANTS[variant],
    SIZES[size],
    block && "w-full",
  );
}

/**
 * Bouton. `pending` : l'action est partie — le contenu s'efface derrière un petit
 * chargeur (même largeur, pas de saut) et le bouton ne peut plus être touché.
 */
export function Button({
  variant = "primary",
  size = "md",
  block = false,
  pending = false,
  className,
  children,
  disabled,
  squircle = false,
  ...props
}: ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  /** Coins continus façon iOS (variantes primary et accent). */
  squircle?: boolean;
  pending?: boolean;
}) {
  return (
    <button
      type="button"
      className={cx(
        buttonClass(variant, size, block),
        squircle && SQUIRCLE_FILL[variant] && SQUIRCLE_BUTTON,
        className,
      )}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...props}
    >
      {squircleOf(variant, squircle)}
      <PendingContent pending={pending}>{children}</PendingContent>
    </button>
  );
}

/**
 * Contenu d'un bouton qui laisse place à un chargeur centré, sans changer de taille.
 * Le chargeur est empilé sur le texte dans une même case de grille : aucune
 * position « relative » n'est imposée au bouton (elle écraserait un bouton
 * flottant « fixed » : ERREURS I6).
 */
export function PendingContent({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <span className="grid place-items-center">
      <span
        className={cx(
          "col-start-1 row-start-1 inline-flex items-center justify-center gap-2",
          pending && "invisible",
        )}
      >
        {children}
      </span>
      {pending ? (
        <span className="col-start-1 row-start-1 inline-flex">
          <Spinner />
        </span>
      ) : null}
    </span>
  );
}

/** Lien en forme de bouton : un chargeur apparaît dès qu'on le touche (navigation en cours). */
export function LinkButton({
  variant = "primary",
  size = "md",
  block = false,
  className,
  children,
  squircle = false,
  ...props
}: ComponentProps<typeof Link> & {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  /** Coins continus façon iOS (variantes primary et accent). */
  squircle?: boolean;
}) {
  return (
    <Link
      className={cx(
        buttonClass(variant, size, block),
        squircle && SQUIRCLE_FILL[variant] && SQUIRCLE_BUTTON,
        className,
      )}
      {...props}
    >
      {squircleOf(variant, squircle)}
      <LinkPending>{children}</LinkPending>
    </Link>
  );
}

/**
 * Sélecteur à onglets (Infos / Flows, Cours / Chat…) : un rail de la couleur vive
 * claire, l'onglet choisi en blanc. Le nombre de colonnes se donne à l'appel.
 */
export const segmentTrackClass = "bg-vivid-soft grid rounded-[14px] p-1";

export function segmentClass(active: boolean, size: "md" | "sm" = "md"): string {
  return cx(
    "flex items-center justify-center gap-1.5 transition-colors",
    size === "md" ? "min-h-11 rounded-[10px] text-[15px]" : "min-h-10 rounded-[8px] text-[13px]",
    active ? "bg-bg text-ink font-semibold shadow-sm" : "text-on-vivid-soft font-medium",
  );
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cx("border-line bg-bg rounded-lg border", className)} {...props} />;
}

export function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-ink text-sm font-medium">
        {label}
      </label>
      {children}
      {hint ? <p className="text-subtle text-[13px]">{hint}</p> : null}
    </div>
  );
}

export const inputClass =
  "min-h-12 w-full rounded-md border border-line bg-bg px-3.5 text-base text-ink placeholder:text-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";

export function TextInput({ className, ...props }: ComponentProps<"input">) {
  return <input className={cx(inputClass, className)} {...props} />;
}

export function TextArea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea className={cx(inputClass, "min-h-40 py-3 leading-relaxed", className)} {...props} />
  );
}

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "accent" | "focus" | "warn";
  children: ReactNode;
}) {
  const tones = {
    neutral: "bg-surface-2 text-muted",
    accent: "bg-accent-soft text-accent",
    focus: "bg-focus-soft text-focus-ink",
    warn: "bg-warn-soft text-warn-ink",
  };
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function Notice({
  tone = "error",
  children,
}: {
  tone?: "error" | "info" | "success";
  children: ReactNode;
}) {
  const tones = {
    error: "border-danger-line bg-danger-soft text-danger-ink",
    info: "border-line bg-surface text-muted",
    success: "border-focus/30 bg-focus-soft text-focus-ink",
  };
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cx("rounded-md border px-3.5 py-2.5 text-sm", tones[tone])}
    >
      {children}
    </p>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent",
        className,
      )}
    />
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="border-line flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-10 text-center">
      <p className="text-ink font-medium">{title}</p>
      {children ? <div className="text-muted max-w-sm text-sm">{children}</div> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function PageTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[22px] leading-tight font-semibold tracking-tight break-words">
          {title}
        </h1>
        {subtitle ? <p className="text-muted mt-1 text-sm">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("bg-surface-2 animate-pulse rounded-md", className)} />;
}

export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Chargement">
      <Skeleton className="h-7 w-2/3" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  );
}

/** Photo de profil d'un élève, ou son initiale s'il n'en a pas mis. */
export function Avatar({
  name,
  src = null,
  size = 36,
  online = false,
}: {
  name: string;
  /** Adresse signée de la photo de profil ; null = initiale. */
  src?: string | null;
  size?: number;
  online?: boolean;
}) {
  const initial = (name.trim()[0] ?? "?").toUpperCase();
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL signée temporaire du stockage privé
        <img
          src={src}
          alt=""
          className="bg-surface-2 size-full rounded-full object-cover"
          loading="lazy"
        />
      ) : (
        <span
          className="bg-surface-2 text-ink flex size-full items-center justify-center rounded-full font-semibold"
          style={{ fontSize: Math.max(11, Math.round(size * 0.4)) }}
        >
          {initial}
        </span>
      )}
      {online ? (
        <span
          className="border-bg bg-focus absolute right-0 bottom-0 size-3 rounded-full border-2"
          aria-label="en focus"
        />
      ) : null}
    </span>
  );
}
