"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { cx } from "@/components/ui";
import { squirclePath } from "@/lib/rules/squircle";

/**
 * Fond (et contour) en squircle, posé DERRIÈRE le contenu de son parent. Le parent
 * doit être `relative isolate`. La forme suit la taille réelle du parent : avant
 * la première mesure (page dessinée par le serveur), un rectangle arrondi le
 * remplace, à peine différent.
 *
 * Couleurs par classes : `fill-…` pour le fond, `stroke-…` pour le contour.
 */
export function SquircleShape({
  radius,
  stroke = 0,
  className,
}: {
  radius: number;
  /** Épaisseur du contour en px (0 : pas de contour). */
  stroke?: number;
  className?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent) return;
    const measure = () => {
      const w = parent.offsetWidth;
      const h = parent.offsetHeight;
      setSize((current) => (current && current.w === w && current.h === h ? current : { w, h }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);

  const inset = stroke / 2;
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      className={cx(
        "pointer-events-none absolute inset-0 -z-10 size-full overflow-visible transition-[fill,stroke] duration-200",
        className,
      )}
      strokeWidth={stroke || undefined}
    >
      {size ? (
        <path d={squirclePath(size.w, size.h, radius * 1.6, inset)} />
      ) : (
        <rect width="100%" height="100%" rx={radius * 0.8} />
      )}
    </svg>
  );
}
