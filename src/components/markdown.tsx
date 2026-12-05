import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { cx } from "./ui";

/**
 * Affiche du Markdown avec formules LaTeX ($…$, $$…$$). Le HTML brut est
 * ignoré (comportement par défaut de react-markdown) : un texte d'élève ou de
 * l'IA ne peut pas injecter de code dans la page.
 */
export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cx("md", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
