import { useId } from "react";

/**
 * Soleil qui devient lune. Le dessin suit le mode AFFICHÉ par la page
 * (data-scheme sur <html>, règles .mode-icon de globals.css) et non un état React :
 * il est juste dès le premier dessin, sans se transformer au chargement.
 * En sombre : les rayons tournent et disparaissent, le disque grossit et une
 * « morsure » glisse dessus pour former le croissant.
 */
export function ModeIcon({ size = 20 }: { size?: number }) {
  const mask = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="mode-icon">
      <mask id={mask}>
        <rect width="24" height="24" fill="white" />
        <circle className="mode-icon-bite" cx="24" cy="4" r="6.5" fill="black" />
      </mask>
      <circle
        className="mode-icon-core"
        cx="12"
        cy="12"
        r="5"
        fill="currentColor"
        mask={`url(#${mask})`}
      />
      <g className="mode-icon-rays" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
      </g>
    </svg>
  );
}
