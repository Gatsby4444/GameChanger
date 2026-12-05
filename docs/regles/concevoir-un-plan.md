# Concevoir un plan — la méthode

*Rassemblée le 2026-12-05 à partir de ROSE (« plan d'abord, validé par Jay »),
password-manager (« ne pas coder sans plan validé »), 3bodyquant (« un résultat
mesuré avant chaque nouvelle brique »), NeoVibe (« s'inspirer de ceux qui ont déjà
résolu », étapes d'une refonte) et du skill `think`.*

Le skill **`think`** applique cette méthode automatiquement (« planifie… »,
« comment construire… », « est-ce que ça vaut le coup… »). Ce document dit ce que
Jay attend du résultat.

---

## 1. Les étapes, dans l'ordre

### Étape 1 — Comprendre la demande (questions de clarification)

- Relire la première partie de `CLAUDE.md` (produit, grille de décision, décisions
  verrouillées, hors périmètre), `RAPPELS.md` et les derniers rapports.
- **Lister les ambiguïtés** et les poser **en une seule fois**, chacune avec une
  proposition par défaut (« je propose X, sauf avis contraire »). Les questions
  dont la réponse change le plan d'abord ; les détails ensuite.
- **Deux sources qui se contredisent, deux lectures possibles au coût différent** :
  nommer le conflit en une phrase, demander laquelle prime. Ne jamais choisir en
  silence.

### Étape 2 — Vérifier l'état réel (pas les documents)

- Dérouler le code existant concerné, interroger la base, lire la vraie
  configuration (`package.json`, `.env.example`, fichiers de config) — jamais une
  valeur par défaut de mémoire.
- Ce qui n'a pas pu être vérifié s'écrit « supposé, à confirmer ».

### Étape 3 — Regarder comment font les autres

- **Solution officielle d'abord** : la brique du framework, le motif documenté, le
  standard de l'écosystème. Elle est la recommandation par défaut, sauf raison
  précise.
- **Problème difficile** : étudier 2-3 projets mûrs ou concurrents qui l'ont résolu,
  **dans leur code source** quand il est public. Nommer les projets étudiés et ce
  qu'on en retient.
- Passer leur solution au filtre du projet (grille de décision, sécurité, décisions
  verrouillées).

### Étape 4 — Proposer, avec une recommandation

- **Une approche recommandée**, avec sa raison, son effort, son risque, et le code
  existant sur lequel elle s'appuie.
- **Une alternative** seulement si le choix est vraiment serré. **Toujours une
  version minimale.**
- **Les inconvénients de la recommandation** (règle « être objectif »).
- **L'hypothèse la plus fragile**, écrite : « Ce plan suppose X. Si X est faux, Y
  arrive. » Si elle porte tout le plan, déformer le plan pour qu'il y survive.
- Selon le sujet, les angles d'attaque : *un service externe tombe ?* *10× plus de
  données ou d'utilisateurs ?* *on s'est trompé de direction après la mise en
  ligne : que coûte le retour arrière ?*

### Étape 5 — Écrire `PLAN.md` (modèle plus bas) et obtenir l'accord de Jay

Rien ne se code avant. L'accord se donne sur le plan écrit, pas sur un résumé oral.

### Étape 6 — Construire tout d'un coup

- Une fois le plan validé, **les jalons s'enchaînent en autonomie**, chacun avec ses
  tests, son commit (et son push si la CI est en place). On ne s'arrête que pour une
  information indispensable ou une décision produit.
- Pas de nouveau débat sur la direction. Si le dépôt a changé au point de rendre le
  plan dangereux, nommer la dérive précise et s'arrêter **avant** de modifier.
- Les jalons sont des étapes internes : la livraison à Jay est la **première version
  complète**, avec la liste « à vérifier ».

### Étape 7 — Garder le plan vivant

- **Après un changement d'architecture, rejouer les décisions qui en dépendaient**
  au lieu de dérouler un plan écrit avant.
- `PLAN.md` se met à jour (jalon fait ✅, décision changée ✏️ datée).

---

## 2. Les qualités d'un bon plan

- **Chaque jalon est utilisable seul** : après le jalon N, le système marche, même si
  N+1 n'arrive jamais. Un plan dont les jalons ne servent à rien tant que le dernier
  n'est pas fini est fragile.
- **Pas de « jalon 0 : étudier »** : l'étude se fait **avant** le plan, pas dedans.
- **Plus de 8 fichiers ou un nouveau service** : le dire explicitement.
- **Plus de 3 composants qui échangent des données** : un schéma (texte ASCII ou
  skill `logigram`), en cherchant les cycles.
- **Chaque chemin de test listé** : cas normal, erreurs, cas limites.
- **Retour arrière possible sans toucher aux données ?** Sinon, le dire.
- **Tous les comptes, clés et services tiers nécessaires listés au début**, avec une
  ligne d'explication chacun — pas de demande de clé en plein milieu.
- **Exécutable par quelqu'un d'autre** (un autre dev, une autre IA) sans redécider
  la direction.
- **Un résultat mesuré avant chaque nouvelle brique** : chaque jalon dit comment on
  saura qu'il marche *pour de vrai* (sur l'appareil, sur de vraies données).

---

## 3. Modèle de `PLAN.md`

```markdown
# PLAN — <chantier> — AAAA-MM-JJ

> Statut : brouillon | validé par Jay le AAAA-MM-JJ | en cours | terminé

## Objectif
<ce que l'utilisateur pourra faire à la fin, en une ou deux phrases de tous les jours>

## Passe la grille de décision parce que
<critère de la grille de CLAUDE.md>

## Hors périmètre
- <ce qu'on ne fait PAS dans ce chantier>

## Ce qui a été simplifié
- <ce qu'on a coupé pour aller plus vite, et ce que ça coûte>

## Ce qu'on a regardé ailleurs
- <projet / app> : <ce qu'on en retient> (source : code / doc / mesure)

## Architecture — qui fait quoi
| Rôle | Où (dossier / module) | Ce qu'il fait | Ce qu'il ne fait jamais |
|---|---|---|---|
| Cuisine (acquisition) | | | |
| Moteur (règles, vues dérivées) | | | |
| Écran | | | |
| Serveur (droits) | | | |

<schéma si plus de 3 composants>

## Données
- Nouvelles tables / champs, **avec leur provenance** (source / calcul / suggestion / utilisateur)
- Où vit chaque règle (serveur, cœur) — jamais seulement l'écran
- Migrations

## Jalons
1. **<nom>** — <contenu>
   - Tests : <…>
   - Fini quand : <critère vérifiable>
2. …

## Risques et hypothèse la plus fragile
- Ce plan suppose <X>. Si X est faux : <Y>.

## Comptes, clés, services nécessaires
- <service> : <pourquoi> — <qui le fournit (Jay pose la clé dans .env)>

## Questions ouvertes (à trancher par Jay)
- <…>

## À vérifier à la main à la livraison
- <…>
```

---

## 4. Cas particulier : une refonte d'interface

Étapes reprises de NeoVibe (refonte complète de l'app) et appliquées sur ROSE :

1. **État des lieux** — relevé dans le **code** (pas de mémoire) : écrans, parcours,
   composants, couleurs, polices, états (chargement, vide, erreur).
2. **Recherche** — comment 2-3 apps mûres résolvent les mêmes écrans ; lois d'UX en
   jeu (voir `interface-et-ux.md`).
3. **Architecture et maquettes** — hiérarchie, navigation, parcours ; **maquettes en
   pages web générées** (skill `prototype` ou `ui`), plusieurs variantes côte à
   côte.
4. **Charte** — palette, typographie, espacements, coins, mouvement ; **contrastes
   mesurés** par un test.
5. **Prototype** — un écran pilote dans l'app.
6. **Intégration** — écran par écran, `break-ui` avant chaque livraison.

Jay valide les maquettes **avant** le code d'interface — sauf **carte blanche**
explicite, où ses retours sur l'appareil valent validation.

---

## 5. Cas particulier : un projet qui commence

Leçon de 3bodyquant et MULE : **une phase « vision » sans code**, tant que la vision
n'est pas écrite (`docs/vision.md`) et validée par Jay. Elle remplit la première
partie de `CLAUDE.md` : le produit, la grille de décision, les décisions
verrouillées, le hors-périmètre, la stack. Les questions ouvertes vont dans
`RAPPELS.md`.
