"""Mesure le contraste WCAG 2.x entre des paires de couleurs.

Usage :
    python -I -X utf8 contraste.py "#ffffff" "#e91e63" ["#texte" "#fond" ...]
    python -I -X utf8 contraste.py --fichier paires.txt   (une paire par ligne : texte fond [nom])

Seuils WCAG AA : 4,5:1 texte normal ; 3:1 gros texte (>= 24 px, ou 19 px gras),
bordures de champ et icônes utiles. AAA : 7:1.

Hérité de NeoVibe (design/refonte/contraste.py) et des leçons de ROSE (ERREURS #31, #33) :
une couleur ne se juge jamais à l'œil.
"""
import sys


def hex_to_rgb(h: str):
    h = h.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) == 8:  # #RRGGBBAA : on ignore l'alpha (mesurer la couleur composée à la place)
        h = h[:6]
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def lin(v: float) -> float:
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def luminance(rgb) -> float:
    r, g, b = (lin(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def ratio(c1: str, c2: str) -> float:
    a, b = luminance(hex_to_rgb(c1)) + 0.05, luminance(hex_to_rgb(c2)) + 0.05
    return max(a, b) / min(a, b)


def verdict(r: float) -> str:
    if r >= 7:
        return "AAA"
    if r >= 4.5:
        return "AA"
    if r >= 3:
        return "AA gros texte / bordures seulement"
    return "ÉCHEC"


def main(args):
    paires = []
    if args[:1] == ["--fichier"]:
        with open(args[1], encoding="utf-8") as f:
            for ligne in f:
                morceaux = ligne.split()
                if len(morceaux) >= 2 and not ligne.lstrip().startswith("#"):
                    paires.append((morceaux[0], morceaux[1], " ".join(morceaux[2:])))
    else:
        if len(args) < 2 or len(args) % 2:
            print(__doc__)
            return 1
        paires = [(args[i], args[i + 1], "") for i in range(0, len(args), 2)]

    echecs = 0
    for texte, fond, nom in paires:
        r = ratio(texte, fond)
        v = verdict(r)
        echecs += v == "ÉCHEC"
        print(f"{texte} sur {fond} : {r:5.2f}:1  {v}  {nom}")
    return 1 if echecs else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
