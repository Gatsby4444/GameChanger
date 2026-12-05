# Catalogue des skills du kit

Rassemblés le 2026-12-05 depuis les projets de `D:\projets`. Claude Code les détecte
automatiquement (chaque dossier contient un `SKILL.md` dont la `description` dit
quand le déclencher) ; on peut aussi les appeler par leur nom : `/ui`, `/think`…

Provenance et empreintes : `skills-lock.json` (emilkowalski/skills, tw93/waza).
Table de routage détaillée des skills Waza (en chinois) : `RESOLVER-waza.md`.

> Les skills ne remplacent **jamais** les règles de `CLAUDE.md` (sécurité,
> séparation, la règle vit au serveur). En cas de conflit, `CLAUDE.md` gagne.

---

## 1. Concevoir, relire, déboguer — Waza (tw93/waza) · source : NeoVibe Alpha

| Skill | Quand |
|---|---|
| `think` | **Avant un chantier** : nouvelle fonctionnalité, choix d'architecture, « comment s'y prendre », « est-ce que ça vaut le coup ». Rend un plan validé avant le code (méthode : `docs/regles/concevoir-un-plan.md`). |
| `check` | **Après** : relecture du diff, avant commit / merge / release ; audit de projet ; tri d'issues et PR. |
| `hunt` | **Quand ça casse** : erreur, crash, test qui échoue, régression, « ça marchait avant ». Trouve la cause avant de corriger. |
| `health` | Claude n'obéit pas aux instructions, hooks / MCP en panne, CLAUDE.md qui dérive, code qui pourrit. |
| `read` | Lire une URL ou un PDF et en tirer du Markdown propre. |
| `learn` | Recherche approfondie sur un domaine inconnu, en six phases, jusqu'à un texte publiable. |
| `write` | Réécrire, polir, enlever le « style IA » (anglais / chinois) ; relecture de docs. |

Enchaînement type : `/think` → implémentation → `/check`. Sur une panne : `/hunt` → correction → `/check`.

## 2. Interface et design

| Skill | Source | Quand |
|---|---|---|
| `ui` | Waza | **Toute page, écran, composant**, ou capture d'écran « pas belle / pas claire ». Direction artistique précise, tokens, pièges. |
| `ui-ux-pro-max` | ingoweb2 | Base de données de styles (67), palettes (96), associations de polices (57), graphiques, par stack (React, Next, Vue, Svelte, SwiftUI, React Native, Flutter, Tailwind, shadcn). Scripts Python : nécessite Python. |
| `break-ui` | emilkowalski | **Avant de livrer un écran** : le nourrir de données extrêmes (noms longs, vide, 500 éléments, accents, emoji). |
| `emil-design-eng` | emilkowalski | Le niveau de finition : détails invisibles, quand animer ou non. |
| `apple-design` | emilkowalski | Gestes, ressorts, balayages, feuilles : interruptible, élan, suit le doigt. |
| `prototype` | emilkowalski | Plusieurs versions **vraiment différentes** d'un élément d'interface, avec un sélecteur pour comparer (seulement sur demande explicite). |
| `pick-ui-library` | emilkowalski | Choisir la bonne bibliothèque front (graphiques, toasts, drag & drop, virtualisation…). *Web / React.* |
| `mobile-native` | emilkowalski | Faire qu'une app **web** se sente native sur téléphone (CSS, meta). *Web.* |
| `ask-sonner` | emilkowalski | La bibliothèque de toasts Sonner. *React.* |
| `write-swift` | emilkowalski | Écrire du Swift moderne (Swift 6, concurrence). *iOS.* |

## 3. Mouvement et animation — emilkowalski · source : NeoVibe Alpha

| Skill | Quand |
|---|---|
| `animate` | Créer une animation en prenant les décisions dans le bon ordre (faut-il animer ? but, outil, propriétés, courbe, durée). |
| `animate-expo` | Idem pour React Native / Expo. |
| `find-animation-opportunities` | Trouver où animer (et rejeter ce qui ne doit pas l'être). Lecture seule. |
| `review-animations` | Relire du code d'animation avec une exigence élevée. |
| `remove-animations` | Enlever les animations inutiles (clavier, haute fréquence, décoration). |
| `improve-animations` | Audit complet du mouvement + plans d'implémentation. |
| `animation-performance` | Tenir le budget d'image (60/120 fps) sur le web. |
| `animation-vocabulary` | Retrouver le nom exact d'un effet décrit vaguement. |

> Sur une app **native** (Flutter, Compose, SwiftUI) : ces skills sont écrits pour le
> web ; on garde leur **jugement** et on traduit les valeurs CSS (ressorts, durées).

## 4. Données et back-end — installés globalement sur le PC de Jay

| Skill | Quand |
|---|---|
| `supabase` | **Toute** tâche Supabase : base, Auth, Edge Functions, Realtime, Storage, RLS, CLI, MCP, `@supabase/ssr`. |
| `supabase-postgres-best-practices` | Écrire, relire, optimiser des requêtes, schémas, index Postgres. |

Voir aussi `docs/regles/base-de-donnees-postgres-supabase.md` (pièges déjà payés).

## 5. Schémas et cartes du code

| Skill | Source | Quand |
|---|---|---|
| `logigram` | ROSE / NeoVibe | Écrire un schéma d'architecture au format JSON **Logigram** (l'outil visuel de Jay : *Importer → Remplacer le schéma*). |
| `graphify` | global | Transformer un dossier (code, docs, images) en graphe de connaissances navigable (`/graphify`). Installe le paquet Python `graphifyy` au premier lancement. Version Windows (PowerShell) : sur ce Mac, adapter les commandes (Python 3.9 système disponible). |

## 6. Vidéo — Remotion · **non installés dans VBA**

Les 12 skills `remotion-*` du kit n'ont pas été copiés dans ce projet (inutiles pour
VBA, consigne du dossier projet, 2026-12-05). Les reprendre depuis le kit si besoin.

## 7. Outils

| Skill | Quand |
|---|---|
| `find-skills` | Trouver et installer un skill qui manque (« y a-t-il un skill pour… »). |

---

## Notes

- `check`, `health`, `hunt`, `learn`, `read`, `think`, `ui`, `write` lancent une fois par
  jour `scripts/check-update.sh`, qui lit un fichier de version public sur GitHub
  (aucune donnée envoyée).
- Les skills Waza marquent leur première ligne de réponse par 🥷 (convention du
  paquet).
- **Non repris** (volontairement) : `ram-led` et `relance` (WirePilot — piloter les LED
  de la RAM et relancer une session Claude de ce PC : propres à cette machine) ; les
  skills Anthropic synchronisés (`docx`, `pdf`, `pptx`, `xlsx`, `canvas-design`…),
  déjà fournis par tout compte Claude ; la copie `.agents/skills` de NeoVibe (variante
  pour Codex).
- Mettre à jour : `npx skills update` (skills installés par `skills.sh`), ou recopier
  depuis les dépôts d'origine (`skills-lock.json`).
