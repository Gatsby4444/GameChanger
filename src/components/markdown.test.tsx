import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Markdown } from "./markdown";

// Défauts vus sur les captures de Jay (2026-12-05) : calculs recollés sur une
// seule ligne, repère « <!-- page 1 --> » affiché en clair, vecteurs mal dessinés.
describe("affichage Markdown des transcriptions", () => {
  const html = renderToStaticMarkup(
    <Markdown>{"<!-- page 1 -->\n$3-5+5-3=0$\n$-3-5-5-3$\n\n$\\vec{x_0}$"}</Markdown>,
  );

  it("garde un calcul par ligne", () => {
    expect(html).toContain("<br/>");
  });
  it("affiche un intertitre « Page 1 » au lieu du repère", () => {
    expect(html).toContain("<h6>Page 1</h6>");
    expect(html).not.toContain("&lt;!--");
  });
  it("dessine les vecteurs avec la grande flèche (dessin SVG)", () => {
    expect(html).toContain("<svg");
  });
});
