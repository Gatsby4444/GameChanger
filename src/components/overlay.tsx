"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { cx } from "./ui";

// Écrans plein écran ouverts PAR-DESSUS la page (ajout de fiche, questions à
// l'IA) : pas de changement de page, donc pas de flash de chargement.
// L'ouverture est inscrite dans l'adresse (?vue=…) : le bouton « retour » du
// téléphone referme l'écran, et un lien partagé rouvre le même écran.

const PARAM = "vue";

/** Écrans ouverts par un geste dans cette page (on peut alors revenir en arrière). */
const openedHere = new Set<string>();

/** L'écran a été remplacé par une autre page (navigation) : il n'y a plus d'entrée à dépiler. */
export function forgetOverlay(name: string): void {
  openedHere.delete(name);
}

export function useOverlay(name: string) {
  const params = useSearchParams();
  const open = params.get(PARAM) === name;

  const show = useCallback(
    (extra: Record<string, string> = {}) => {
      const url = new URL(window.location.href);
      url.searchParams.set(PARAM, name);
      for (const [key, value] of Object.entries(extra)) url.searchParams.set(key, value);
      openedHere.add(name);
      window.history.pushState(null, "", url);
    },
    [name],
  );

  const hide = useCallback(
    (removeParams: string[] = []) => {
      if (openedHere.has(name)) {
        openedHere.delete(name);
        window.history.back();
        return;
      }
      // Arrivé directement sur l'écran (lien, rechargement) : on retire seulement le paramètre.
      const url = new URL(window.location.href);
      url.searchParams.delete(PARAM);
      for (const key of removeParams) url.searchParams.delete(key);
      window.history.replaceState(null, "", url);
    },
    [name],
  );

  return { open, show, hide, params };
}

const noop = () => () => undefined;

/** Vrai côté navigateur après l'hydratation (un portail ne s'affiche pas côté serveur). */
function useMounted(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

/**
 * Hauteur réellement visible : sur iPhone, le clavier recouvre la page sans la
 * raccourcir ; un écran plein suit donc la zone visible pour garder la saisie
 * au-dessus du clavier.
 */
function subscribeViewport(onChange: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", onChange);
  viewport?.addEventListener("scroll", onChange);
  return () => {
    viewport?.removeEventListener("resize", onChange);
    viewport?.removeEventListener("scroll", onChange);
  };
}
function viewportSnapshot(): string {
  const viewport = window.visualViewport;
  return viewport ? `${Math.round(viewport.height)}:${Math.round(viewport.offsetTop)}` : "";
}

/**
 * Le clavier du téléphone est ouvert quand un champ de saisie a la main sur un
 * écran tactile. On ne le déduit PAS de la taille de la zone visible : sur
 * l'iPhone de Jay (Safari, 2026-12-06), cette mesure n'a pas vu le clavier
 * s'ouvrir, et la barre du bas a recouvert la saisie (ERREURS I9).
 */
const NO_KEYBOARD_INPUTS = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);
function opensKeyboard(element: Element | null): boolean {
  if (!(element instanceof HTMLElement)) return false;
  if (element.isContentEditable || element instanceof HTMLTextAreaElement) return true;
  return element instanceof HTMLInputElement && !NO_KEYBOARD_INPUTS.has(element.type);
}
function subscribeFocus(onChange: () => void) {
  document.addEventListener("focusin", onChange);
  document.addEventListener("focusout", onChange);
  return () => {
    document.removeEventListener("focusin", onChange);
    document.removeEventListener("focusout", onChange);
  };
}
function keyboardSnapshot(): boolean {
  return window.matchMedia("(pointer: coarse)").matches && opensKeyboard(document.activeElement);
}

/** Vrai quand le clavier du téléphone est ouvert (iPhone et Android). */
export function useKeyboardOpen(): boolean {
  return useSyncExternalStore(subscribeFocus, keyboardSnapshot, () => false);
}

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Écran plein, au-dessus de tout (barre du bas comprise). */
export function FullScreen({
  label,
  onClose,
  children,
  tone = "light",
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  /** « dark » : fond noir (visionneuse de photos). Un ton plutôt qu'une classe libre (ERREURS I6). */
  tone?: "light" | "dark";
}) {
  const mounted = useMounted();
  const viewport = useSyncExternalStore(subscribeViewport, viewportSnapshot, () => "");
  const [height, top] = viewport ? viewport.split(":").map(Number) : [null, 0];
  const keyboard = useKeyboardOpen();

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  if (!mounted) return null;
  const background = tone === "dark" ? "bg-black" : "bg-bg";
  return createPortal(
    <>
      {/* Fond fixe sur tout l'écran : si la zone visible et l'écran plein ne
          coïncident pas exactement (clavier qui s'ouvre), on voit ce fond, jamais
          la page du dessous. */}
      <div aria-hidden className={cx("fixed inset-0 z-50", background)} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={cx(
          "fixed inset-x-0 z-50 flex flex-col pt-[env(safe-area-inset-top)]",
          background,
          tone === "dark" ? "text-white" : null,
        )}
        style={
          {
            top: top ?? 0,
            height: height ? `${height}px` : "100dvh",
            // Marge du bas pour la barre d'accueil de l'iPhone, inutile clavier ouvert
            // (le clavier la recouvre) : les pieds d'écran lisent cette variable.
            "--sheet-bottom": keyboard ? "0px" : "env(safe-area-inset-bottom)",
          } as CSSProperties
        }
      >
        {children}
      </div>
    </>,
    document.body,
  );
}

/** Barre du haut d'un écran plein : une seule ligne. */
export function ScreenBar({ children }: { children: ReactNode }) {
  return (
    <div className="border-line flex h-14 shrink-0 items-center gap-1 border-b px-1.5">
      {children}
    </div>
  );
}

export const iconButtonClass =
  "text-ink hover:bg-surface flex size-11 shrink-0 items-center justify-center rounded-full disabled:text-subtle";

/** Petit menu « ⋯ » : réglages rares, rangés hors de l'écran principal. */
export function Menu({
  label,
  trigger,
  children,
  align = "right",
  side = "bottom",
  triggerClassName,
}: {
  label: string;
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right";
  /** « top » : le menu s'ouvre au-dessus du bouton (barre d'outils en bas d'écran). */
  side?: "bottom" | "top";
  /** Bouton déclencheur en texte (par défaut : bouton rond à icône). */
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Échap ferme le menu seulement, pas l'écran plein qui le contient.
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={triggerClassName ?? iconButtonClass}
      >
        {trigger}
      </button>
      {open ? (
        <div
          role="menu"
          className={cx(
            "border-line bg-bg absolute z-50 flex w-72 max-w-[calc(100vw-1.5rem)] flex-col rounded-lg border p-1.5 shadow-lg",
            align === "right" ? "right-0" : "left-0",
            side === "top" ? "bottom-12" : "top-12",
          )}
        >
          {children(close)}
        </div>
      ) : null}
    </div>
  );
}

/** Ligne de menu : une action. */
export function MenuItem({
  onSelect,
  children,
  tone = "default",
  hint,
  disabled = false,
}: {
  onSelect: () => void;
  children: ReactNode;
  tone?: "default" | "danger";
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onSelect}
      className={cx(
        "hover:bg-surface flex min-h-11 w-full flex-col justify-center rounded-md px-3 py-2 text-left text-[15px] disabled:opacity-50",
        tone === "danger" ? "text-danger-ink" : "text-ink",
      )}
    >
      {children}
      {hint ? <span className="text-muted text-[13px]">{hint}</span> : null}
    </button>
  );
}

/** Ligne de menu : un réglage oui / non, avec son explication. */
export function MenuSwitch({
  checked,
  onChange,
  children,
  hint,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={cx(
        "hover:bg-surface flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-2",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[15px]">{children}</span>
        {hint ? <span className="text-muted text-[13px]">{hint}</span> : null}
      </span>
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span
        aria-hidden="true"
        className={cx(
          "relative h-7 w-12 shrink-0 rounded-full transition-colors",
          // Piste foncée dans les deux états : contraste ≥ 3:1 sur fond blanc (WCAG 1.4.11).
          checked ? "bg-accent" : "bg-subtle",
          "peer-focus-visible:outline-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2",
        )}
      >
        <span
          className={cx(
            "bg-bg absolute top-1 size-5 rounded-full shadow transition-transform",
            checked ? "translate-x-6" : "translate-x-1",
          )}
        />
      </span>
    </label>
  );
}
