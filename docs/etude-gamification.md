# Étude — gamification de VBA (2026-12-06)

> Demande de Jay : « étudie Duolingo et les autres applis de gamification ; c'est le
> truc à pousser le plus pour une démo impressionnante ; animations, artefacts,
> emojis personnalisés (faits avec Gemini), débloquer des trucs spéciaux ».
> Statut : **proposition, rien n'est décidé ni codé.**

## 1. Ce que font les autres (faits, avec leur source)

### Duolingo
- **Série (streak)** : un jour compte dès **une** leçon. Séparer la série de l'objectif
  du jour a donné **+3,3 % de rétention à 14 jours** (blog Duolingo, « Improving the
  streak »). Le **pari de série** (miser de la monnaie sur 7 jours) : **+14 % de
  rétention à 7 jours** ; l'**amulette week-end** : +4 % de retours la semaine
  suivante (chiffres du blog Duolingo, repris par Yu-kai Chou ; je n'ai pas ouvert
  les billets d'origine). Donner 2 « gels de série » au lieu d'un a augmenté les
  utilisateurs quotidiens.
- **Série entre amis** (Friend Streak) : les apprenants qui en ont au moins une sont
  **22 % plus susceptibles** de faire leur leçon du jour (blog Duolingo). Limitée à
  5 amis ; la difficulté principale était l'envoi de la première invitation.
- **Quêtes** quotidiennes et **quêtes entre amis** hebdomadaires ; la quête du mois
  est devenue une quête pour **décourager la triche aux points** (blog Duolingo,
  « Time spent learning well »).
- **Animations** : faites avec **Rive** (outil d'animation interactive). Leur premier
  usage de Rive était justement les **récompenses** : coffre qui tremble, gemmes qui
  jaillissent (blog Rive). Personnages faits de « pièces » réutilisables (yeux,
  bouche, corps) plutôt que de milliers d'animations.
- Ligues : aucune donnée publiée trouvée ; des avis d'utilisateurs jugent la
  relégation injuste (source faible).

### Forest (concentration)
- Un arbre pousse pendant la concentration et **meurt si on quitte l'appli** (peur de
  perdre) ; le temps gagne des **pièces** qui débloquent des **espèces d'arbres** et des
  ambiances sonores ; on peut planter un vrai arbre (fiche App Store, site Forest).

### Stack Overflow (questions / réponses entre pairs)
- La réponse **acceptée par celui qui a posé la question** rapporte des points ;
  on ne peut pas accepter sa propre réponse (blog Stack Overflow, 2008). Les points
  **débloquent des privilèges** ; les badges récompensent les comportements utiles à
  la communauté. Critique : des points gagnés en répondant ne prouvent pas qu'on sait
  modérer (Codidact).

### Ce que dit la recherche
- Effet **réel mais modeste** de la gamification sur l'apprentissage (méta-analyse :
  g = 0,26 ; résultats plus fragiles sur la motivation que sur les notes).
  La **compétition mêlée de coopération** semble la combinaison la plus solide.
- Les séries et badges aident à tenir un objectif mais peuvent créer de **l'anxiété**
  et de la fatigue (étude 2024 sur les applis de santé) ; un défi connu des cours
  gamifiés : les élèves qui ne se sentent pas compétents décrochent.

## 2. Ce qui s'applique à VBA (passé à la grille de décision)

> Le test : « est-ce que ça aide un élève à retrouver le vrai cours de sa classe, ou à
> travailler avec elle ? » On récompense **contribuer** (fiches, aide) et **travailler**
> (focus), jamais le simple fait d'ouvrir l'appli, et jamais en surveillant.

| Mécanisme (d'où il vient) | Version VBA proposée | Passe la grille ? |
|---|---|---|
| XP et niveaux (tous) | XP gagnés en contribuant et en travaillant ; niveaux qui débloquent des choses | Oui, si l'XP récompense le vrai travail |
| Série (Duolingo) | « Jours de travail » : un jour compte dès **10 min de focus** ou **une fiche lisible** | Oui ; seuil bas (leçon de Duolingo) |
| Gel de série (Duolingo) | Gagné par les quêtes ; protège un jour raté | Oui ; limite l'anxiété |
| Série entre amis (Duolingo, +22 %) | « Série à deux » : les deux amis travaillent le même jour | Oui, critère 3 |
| Quêtes (Duolingo) | 3 quêtes du jour + 1 **quête de classe** hebdomadaire (toute la classe cumule) | Oui ; la quête de classe = coopération |
| Coffres animés (Duolingo) | Coffre en fin de quête, contient des objets | Oui (récompense) |
| Réponse acceptée (Stack Overflow) | « Qui a les notes de cette séance ? » : celui qui publie la fiche demandée gagne un bonus | Oui, critère 1 (le cœur du produit) |
| Espèces à débloquer (Forest) | Emojis de réaction, cadres de photo, badges, thèmes de la flamme | Oui (cosmétique) |
| Ligues avec relégation (Duolingo) | **Déconseillé** dans une classe : classement qui descend = pression entre camarades. Garder « Top contributeurs » + la quête de classe | Discutable |
| Arbre qui meurt (Forest) | **Déconseillé** : le focus de VBA ne punit pas (« motivation, pas contrôle ») | Non |

## 3. Proposition pour VBA

### A. Ce qu'on gagne (tout écrit par le serveur, comme aujourd'hui)
- **XP** : fiche lisible, merci reçu, focus validé, fiche publiée en réponse à « Qui a
  les notes ? », réactions reçues (plafonnées). Plafonds par jour pour chaque source.
- Les **fiches texte** ne rapportent qu'une fois jugées « cours » par l'IA (règle les
  points gagnés en tapant n'importe quoi, RAPPELS n°8).

### B. Ce qui fait revenir
- **Série de jours de travail** (flamme), gels de série, série à deux avec un ami.
- **Quêtes du jour** (3, renouvelées chaque matin) et **quête de classe** de la semaine
  (barre commune : « 20 h de focus pour la classe », coffre pour tous si réussie).

### C. Ce qu'on débloque (les artefacts)
- **Emojis de réaction personnalisés** (ceux de Jay faits avec Gemini) sur les fiches,
  commentaires et messages ; certains rares, débloqués par niveau ou par coffre.
- **Badges** (succès) : première fiche, sauveur de séance, 3 h de focus d'affilée,
  série de 7 / 30 jours, 10 merci reçus…
- **Cadres de photo de profil** et **flamme** de série à plusieurs apparences.
- **Coffres** à ouvrir (animation) qui donnent un objet.

### D. Les animations (« moments wow » pour la démo)
1. Publier une fiche → **+15 XP** qui volent jusqu'au compteur, la quête se remplit.
2. Quête terminée → **coffre** qui tremble puis s'ouvre, l'objet apparaît.
3. **Passage de niveau** en plein écran, avec ce qui se débloque.
4. **Flamme** de série qui s'allume au premier travail du jour.
5. Barre de la **quête de classe** qui avance quand un camarade travaille.

### E. Comment les faire (technique)
- **Animations dessinées en code** (mouvement, rebond, éclat, particules) appliquées
  aux images de Jay (emojis, badges, coffres en PNG/WebP) : aucun animateur
  nécessaire. Bibliothèque **Motion** (React) + un petit effet de confettis.
- **Rive** (comme Duolingo) seulement si quelqu'un fabrique des animations dans Rive :
  Gemini fait des images, pas des animations. Runtime web plus lourd (environ 1 Mo
  selon une source non vérifiée), contre ~150 Ko pour dotLottie (chiffre de
  LottieFiles). À mesurer avant de choisir.
- **Vibrations** sur Android (`navigator.vibrate`) ; l'iPhone ne les permet pas depuis
  un site.

## 4. Conflit avec une décision verrouillée (à trancher par Jay)
Le design verrouillé dit : blanc, noir, **un seul accent bleu**, **pas de dégradés**,
**pas d'emoji**. Des emojis personnalisés, des coffres, des flammes et des badges
colorés le contredisent. Proposition : garder l'interface sobre (boutons, textes,
menus) et créer une **exception « récompenses »** : les artefacts (emojis, badges,
coffres, flamme, animations de célébration) ont leurs propres couleurs.

## 5. Questions pour Jay
Voir le message du 2026-12-06.

## Sources
- Duolingo : https://blog.duolingo.com/improving-the-streak/ ·
  https://blog.duolingo.com/friend-streak/ ·
  https://blog.duolingo.com/product-lessons-friend-streak/ ·
  https://blog.duolingo.com/time-spent-learning-well/ ·
  https://blog.duolingo.com/world-character-visemes
- Résumés des expériences de Duolingo : https://yukaichou.com/gamification-study/master-the-art-of-streak-design-for-short-term-engagement-and-long-term-success/
- Rive chez Duolingo : https://rive.app/blog/creative-technologists-duolingo-s-solution-to-the-designer-to-developer-handoff
- Rive / Lottie : https://lottiefiles.com/runtimes · https://www.issoh.co.jp/md/tech/4461
- Forest : https://forestapp.cc/ · https://en.wikipedia.org/wiki/Forest_(application)
- Stack Overflow : https://stackoverflow.blog/2008/12/01/why-cant-i-accept-my-own-answer/ ·
  https://stackoverflow.blog/2010/10/07/membership-has-its-privileges/ ·
  https://medium.com/swlh/the-thinking-behind-codidacts-abilities-system-9e235d5ffb8
- Recherche : https://link.springer.com/article/10.1007/S10648-019-09498-W ·
  https://pmc.ncbi.nlm.nih.gov/articles/PMC10591086/ · https://www.arxiv.org/pdf/2411.09706
