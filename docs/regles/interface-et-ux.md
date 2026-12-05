# Interface et expérience utilisateur — les règles

*Rassemblées le 2026-12-05 à partir de la refonte de NeoVibe (`design/refonte/`),
de la règle « Interface — méthode et skills » de ROSE, de HappyLine (public peu à
l'aise avec le numérique) et des erreurs de contraste payées sur ROSE.*

---

## 1. La méthode

1. **Un écran se refait avec le skill `ui`** (et `think` pour un chantier entier).
   Sur une capture d'écran : **nommer le défaut en une phrase**, obtenir l'accord de
   Jay, regarder comment **2-3 apps mûres** résolvent le même problème, puis faire
   **le plus petit changement** qui le règle.
2. **Une refonte suit les étapes** : état des lieux (relevé dans le code) →
   recherche → architecture et maquettes → charte (contrastes mesurés) → prototype
   → intégration. Détail : `concevoir-un-plan.md` §4.
3. **Maquettes en pages web générées** (skills `prototype`, `ui`), plusieurs
   variantes côte à côte, **validées par Jay avant le code d'interface** — sauf
   carte blanche explicite. Pendant le chantier, on ne touche au code que pour
   réparer un défaut.
4. **`break-ui` avant de livrer un écran** : noms très longs, adresse e-mail
   insécable, nom d'une lettre, champ manquant, zéro élément, des centaines
   d'éléments, accents, emoji, texte non latin, nombres extrêmes.
5. **Une direction artistique se nomme précisément** (« éditorial dense »,
   « encre sur papier »…). « Propre et moderne » n'est pas une direction. Si Jay
   cite une app de référence, en extraire 3 propriétés concrètes : la philosophie
   des coins des boutons, le traitement de la profondeur (ombre, marche de fond ou
   bordure), la famille de la couleur d'accent.

## 2. Les bonnes pratiques de Jay

- **Loi de Hick** : peu de choix à la fois, décision plus rapide.
- **Don't Make Me Think** : compris tout de suite, sans jargon ; l'œil va droit à
  l'action principale.
- **Hiérarchie visuelle** : taille, graisse, contraste, espace vide.
- **Retour immédiat** : chaque geste a une réponse visible (état du bouton,
  chargement, confirmation). Jamais un écran figé sans retour visuel.
- **Loi de Jakob et cohérence** : on garde les gestes que tout le monde connaît
  (loupe, retour, appui long, balayage) ; **une seule façon de faire une même
  chose** dans toute l'app.
- **Loi de Fitts** : cibles assez grandes et espacées pour le pouce (**48 dp / 44 pt**
  au minimum).
- **Accessibilité WCAG AA mesurée** : 4,5:1 pour le texte, 3:1 pour les gros textes,
  bordures de champs et icônes utiles.
- ⚠️ **Se distinguer ≠ réinventer les gestes standards.** On se distingue par la
  direction artistique et surtout par la **structure** : ce que l'app a et que les
  autres n'ont pas doit se voir dans l'organisation des écrans.

## 3. Le kit d'états — un état a toujours le même visage

| Situation | Ce qu'on montre |
|---|---|
| Attendre une liste ou une grille | **des squelettes** : les formes grises des futures cartes (l'écran ne saute pas quand elles arrivent) |
| Attendre une action, un bouton | **une roue fine**, couleur du texte secondaire, même taille partout |
| Pas de réseau | **un bandeau** en haut, jamais un « ! » |
| Échec (le serveur a dit non) | **une phrase courte qui dit quoi faire + « Réessayer »** |
| Vide | un état vide qui dit ce qu'on peut faire — **chargement ≠ vide** |

Un seul composant par état, dans le dossier commun de l'interface ; on ne
réinvente pas une roue par écran.

## 4. Leçons d'interface déjà payées

- **Tout en forme arrondie identique « fait trop IA »** (retour de l'équipe NeoVibe,
  2026-11-29) : ce qui **flotte** (barre du bas, boutons, pastilles, caméra) garde son
  relief et ses coins arrondis ; ce qui est **posé dans la page** (bandeau, liste,
  en-tête) se pose à plat, séparé par un trait fin, avec un coin simple.
- **Une surface demande un rôle, jamais une couleur** : `surface`, `onAction`,
  `onBackground` — jamais « le blanc », « le rose » ou le nom d'un thème. Sur une
  couleur d'action, on écrit en `onAction`, jamais en blanc fixe.
- **Un écran toujours sombre (caméra, lecteur) fournit lui-même sa couleur de texte**,
  sinon un thème clair rend son titre et ses boutons invisibles.
- **Un conteneur transparent ne fournit pas de couleur de texte** : il retombe sur la
  valeur par défaut (souvent le noir). C'est la scène / le conteneur racine qui
  fournit la couleur du contenu. *(ROSE, Compose : texte noir sur fond sombre.)*
- **Texte coloré sur un voile de la même couleur** : le voile rapproche le fond du
  texte. Préférer les étiquettes à **contour**.
- **Une couleur ne se juge jamais à l'œil** : toute palette passe un test de
  contraste (`outils/contraste.py`, ou un test dans le projet qui lit les couleurs
  depuis l'endroit **unique** où le thème les définit). Un même rose ne peut pas être
  lisible à la fois sur fond sombre ET sous un texte blanc : la nuit, couleur claire
  avec texte foncé.
- **Aucun message qui explique une règle dans l'interface** : les règles vont dans
  le guide. Mais **un comportement inhabituel doit se comprendre sur le moment** :
  un défilement qui résiste sans explication ressemble à une panne.
- **Toute attente imposée dit sa durée** (compte à rebours).
- **Une adresse, un numéro saisis se montrent EN ENTIER** à leur propriétaire pour
  qu'il les relise, avec de quoi les corriger.
- **Public peu à l'aise ou peu patient** : mobile d'abord, montrer activement que ça
  charge (squelettes, transitions), jamais d'écran figé.
- **Un composant qui dessine plusieurs éléments les range lui-même** (colonne) ; le
  poser dans une boîte superposante pour le décaler les fait se chevaucher sans que
  le compilateur ne dise rien.
- **Un fond plein écran calculé (shader, dessin)** se garde en image une fois
  dessiné : le moteur ne le fait pas pour vous.
- **Des barres qui s'effacent au défilement** : celle du haut ET celle du bas partent
  ensemble (après ~48 de défilement), reviennent ensemble (après ~32 de remontée),
  toujours visibles près du haut ; une seule valeur partagée par les deux.

## 5. Le mouvement

- Skills : `animate` (créer), `find-animation-opportunities` (où animer),
  `review-animations` (relire), `remove-animations` (enlever le superflu),
  `improve-animations` (audit), `animation-vocabulary` (nommer un effet),
  `apple-design` (gestes, ressorts, élan), `emil-design-eng` (finition).
- **Pas d'animation sur une action au clavier, une surface à haute fréquence, une
  donnée fonctionnelle**, ni de décoration sans but.
- Une animation est **interruptible**, suit le doigt, garde l'élan.
- Sur une app native, les skills écrits pour le web gardent leur **jugement** ; les
  valeurs CSS se traduisent (ressorts, durées) dans la technologie du projet.

## 6. Ressources graphiques

- Uniquement sous une **licence qui autorise l'usage commercial dans une app**.
- Pour chaque fichier ajouté : un `SOURCES.md` dans le même dossier avec l'origine
  (lien), la licence exacte, l'attribution exigée. **Un fichier sans licence
  vérifiée ne s'ajoute pas.**
- Préférer : SVG, Google Fonts, Rive ou Lottie pour les animations, paquets d'icônes
  existants.
- Les propositions d'un designer (agent `designer`) restent dans
  `design/propositions/<date>_<sujet>/` jusqu'à l'accord de Jay.
