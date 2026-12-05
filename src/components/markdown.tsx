import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import rehypeKatex from "rehype-katex";
import { prepareMarkdown } from "@/lib/rules/markdown";
import { cx } from "./ui";

// Tous les vecteurs sont dessinés comme \overrightarrow : la petite flèche de \vec
// s'affichait mal sur iPhone (capture de Jay, 2026-12-05), la grande s'affichait bien.
const KATEX_OPTIONS = {
  throwOnError: false,
  strict: false,
  macros: { "\\vec": "\\overrightarrow{#1}" },
};

/**
 * Affiche du Markdown avec formules LaTeX ($…$, $$…$$). Chaque retour à la ligne
 * est gardé (les élèves écrivent un calcul par ligne). Le HTML brut est ignoré
 * (comportement par défaut de react-markdown) : un texte d'élève ou de l'IA ne
 * peut pas injecter de code dans la page.
 */
export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cx("md", className)}>
      <ReactMarkdown
        // GFM : listes à cocher, texte barré, tableaux (éditeur de texte des fiches).
        remarkPlugins={[remarkGfm, remarkMath, remarkBreaks]}
        rehypePlugins={[[rehypeKatex, KATEX_OPTIONS]]}
      >
        {prepareMarkdown(children)}
      </ReactMarkdown>
    </div>
  );
}
