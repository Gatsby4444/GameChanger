# VBA — Contexte projet pour Claude Code

> **Kit de règles de développement de Jay** — rassemblé le 2026-12-05 à partir des
> projets NeoVibe Alpha, ROSE, Cardify, Timewrap, Ducky, Zeus, MULE, WeShape,
> HappyLine, LightPoker, password-manager et PickpocketReport. Ces règles sont
> **impératives** et valent pour tout le code du projet, sans exception.
>
> Les règles de la partie 2 à 5 sont **génériques** (débarrassées de tout ce qui
> était propre à un projet). La **première partie est à remplir** au démarrage du
> projet : tant qu'elle ne l'est pas, Claude pose les questions qui permettent de la
> remplir **avant** d'écrire du code.
>
> Les détails par sujet sont dans `docs/regles/` (à lire quand le sujet se présente),
> les skills dans `.claude/skills/` (index : `.claude/skills/CATALOGUE.md`), les
> sous-agents dans `.claude/agents/`.

## Sommaire

**PREMIÈRE PARTIE — LE PROJET (à remplir)**
- [Le produit](#le-produit) · [Grille de décision](#grille-de-décision) ·
  [Décisions verrouillées](#décisions-verrouillées) · [Hors périmètre](#hors-périmètre) ·
  [Stack et commandes](#stack-et-commandes)

**DEUXIÈME PARTIE — PARLER AVEC JAY**
- Toujours répondre en français · Parler simplement · Être objectif

**TROISIÈME PARTIE — CONCEVOIR AVANT DE CODER**
- Questions, puis plan validé · S'inspirer de ceux qui ont déjà résolu ·
  Couper le périmètre · Méthode de travail

**QUATRIÈME PARTIE — LES RÈGLES D'ARCHITECTURE**
- Un fait se vérifie à la source · La fiabilité vient de l'architecture ·
  On sépare tout ce qui peut l'être · La règle vit au serveur ·
  Un défaut trouvé se répare tout de suite

**CINQUIÈME PARTIE — LA MÉMOIRE DU PROJET ET LA QUALITÉ**
- Rapport de session · RAPPELS.md · ERREURS.md · Catalogue des parties natives ·
  Conventions · Tests · Sécurité · Interface · Versions · Sous-agents · Skills ·
  Avant de considérer une tâche terminée

---

# PREMIÈRE PARTIE — LE PROJET (à remplir)

> ⚠️ **Tant qu'une rubrique ci-dessous contient `[À REMPLIR]`, Claude ne la devine
> pas** : il pose la question à Jay et inscrit la réponse ici, datée.

> Sources de cette partie (remplie le 2026-12-05) : `prompt-claude-code-VBA.md`
> (la spécification de la V1) et `docs/dossier-projet.md` (vision, niveau 2). Ce qui
> n'y figure pas est marqué **[À CONFIRMER]** et attend la réponse de Jay.

## Le produit

- **En une phrase** : VBA est un réseau social éducatif (site web, mobile first) où
  toute une classe partage ses notes de cours, l'IA les fusionne en un cours fidèle à
  ce qui s'est dit en classe, et on travaille « ensemble » grâce à un mode focus partagé.
- **Le problème qu'on attaque** : quand on rate un cours (absence, grève), ni un
  manuel ni une IA générique ne peuvent redonner **le cours réellement fait en
  classe** (remarques du prof, exemples au tableau). Les seuls à l'avoir sont les
  autres élèves, chacun avec un morceau. S'y ajoutent : pas de méthode de travail,
  lacunes qui s'accumulent, difficulté à se motiver et à travailler à plusieurs.
- **Ce que l'app fait à la place** : chaque élève photographie / dépose ses notes ;
  l'IA les transcrit, les fusionne en un cours structuré **qui cite ses sources** et
  **signale les divergences sans trancher** ; on pose des questions à l'IA qui répond
  **uniquement à partir des notes de la classe**. Autour : voir sa classe travailler
  en même temps que soi (mode focus) et des points pour les contributions.
- **Pour qui** : élèves de lycée et du post-bac (CPGE, BTS, université…), sur
  téléphone d'abord, souvent en classe ou le soir. Rejoindre sa classe doit tenir en
  un geste. Pas besoin d'email scolaire. Âge minimum : **15 ans** (mise en œuvre
  et aspects RGPD traités **à la fin du MVP**, pas avant — consigne de Jay, 2026-12-05).
- **Positionnement** : le contenu réel de ta classe, enrichi par l'IA, et le social
  au même endroit (≠ Studocu : documents génériques ; ≠ Discord / Notion : outils
  vides à organiser ; ≠ Kartable : contenu générique ; ≠ Forest : pas de contenu).
- **Modèle économique** : hors sujet pour l'instant (consigne de Jay, 2026-12-05) ;
  la V1 est gratuite. Ne pas en tenir compte dans les choix.
- **Objectif actuel (Jay, 2026-12-05)** : un MVP pour une **démo fiable à un concours**, pas
  une mise en production. Ne pas freiner une fonctionnalité pour des raisons juridiques
  (RGPD, mineurs…) et **ne plus en parler** à Jay. La sécurité technique (RLS, règles au
  serveur) reste, parce qu'elle garantit que la démo est juste.
- **Équipe** : Jay tranche les décisions produit ; Claude développe.

## Grille de décision

*Le principe, hérité de NeoVibe : une liste courte de critères qui disent si une
fonctionnalité a sa place, et un test en une phrase.*

**Une fonctionnalité passe si elle fait au moins l'une de ces choses :**
1. Elle aide à **retrouver ou comprendre le cours réellement fait en classe**
   (partage de notes, fusion fidèle, sources, divergences, chat sur les notes).
2. Elle rend **la contribution plus facile ou plus gratifiante** (rejoindre en un
   geste, poster ses notes en quelques secondes, merci, points vérifiables).
3. Elle aide à **se motiver ensemble** sans surveiller (voir sa classe travailler,
   focus cumulé du groupe).

**Elle échoue si** : elle remplace le contenu de la classe par du contenu générique
ou inventé par l'IA, elle transforme l'app en outil de contrôle / surveillance, ou
elle ajoute un outil vide que les élèves doivent organiser eux-mêmes.

> ⚠️ **Le test, en une phrase** : « Est-ce que ça aide un élève à retrouver le vrai
> cours de sa classe, ou à travailler avec elle ? »

En cas de doute, trancher en faveur de la thèse du produit, même si c'est moins
pratique à développer.

## Décisions verrouillées

*Ne pas remettre en question sans validation explicite de Jay. Chaque entrée porte
sa date. Une décision qui change ne s'efface pas : on la barre et on écrit la
nouvelle, avec la date (✏️).*

- **2026-12-05** — **Site web** accessible par URL, **pas d'app native** (✏️ **2026-12-05, Jay** :
  le site est une **PWA installable** sur l'écran d'accueil, iPhone et Android, pour s'ouvrir
  en plein écran — c'est toujours le même site, pas une app de magasin). Mobile first :
  parfait à 390 px, puis s'élargit sur desktop (≥ 1024 px : salons à gauche, contenu
  au centre, panneau IA à droite).
- **2026-12-05** — Hébergement **Vercel** ; backend **Supabase uniquement** (Auth,
  Postgres, Storage, Realtime) ~~dans un projet et une organisation Supabase dédiés
  « VBA »~~ ✏️ **2026-12-05, décision de Jay** : projet Supabase **GameChanger**
  (`nyghfvwplplgmldvwkbi`, organisation « Horizon », région eu-west-1) ; projet Vercel
  **workly** (équipe « Hiro's projects », https://workly-nu-one.vercel.app). Le compte
  Supabase contient aussi **HappyLine** et **Kepler** : ne jamais les toucher.
  **Aucun autre serveur, rien sur le VPS** (il héberge NeoVibe, qui ne doit
  pas être touché).
- **2026-12-05** — IA via l'**API Anthropic**, appelée **uniquement côté serveur**
  (Route Handlers / Server Actions). La clé ne va jamais dans le navigateur. Modèle
  configurable par `ANTHROPIC_MODEL`.
- **2026-12-05** — **RLS activée sur toutes les tables** ; un utilisateur ne voit que
  les données des groupes dont il est membre (`is_member(group_id)`). ~~`ai_messages`
  privés à leur auteur~~ ✏️ **2026-12-05, accord explicite de Jay** : les conversations
  avec l'IA deviennent des « modules » (un fil par élève et par question, titre donné
  par l'IA) **partageables avec la classe**, consultables et cherchables par tous ses
  membres. **Visibles par la classe par défaut** (désactivable par l'auteur), **partage
  anonyme possible** ; une question refusée par le filtre hors sujet **compte dans le quota**. Bucket Storage `notes` **privé**, URL signées.
- **2026-12-05** — Tout en **TypeScript strict**, interface **en français**.
- **2026-12-05** — ✏️ **Next.js : toujours la dernière version stable** (16.5 au
  2026-12-05), et non la 15 écrite dans le prompt — décision de Jay. Lire
  `AGENTS.md` et la doc embarquée `node_modules/next/dist/docs/` avant d'écrire du
  code Next (API et conventions changées par rapport aux connaissances de Claude).
- **2026-12-05** — **Tests sur plusieurs appareils** : plusieurs téléphones Android
  **et** iOS, plus des ordinateurs. C'est une application web mobile first et
  responsive : rien ne doit dépendre d'un modèle de téléphone ou d'un navigateur.
- **2026-12-05** — L'IA **ne s'appuie que sur les notes de la classe** : pas
  d'invention ; tout complément va dans un encadré « Complément IA (hors cours) » ;
  priorité au polycopié du prof ; **les divergences se signalent, ne se tranchent
  pas** ; chaque partie cite ses sources (fiche, page).
- **2026-12-05** — Mode focus = **outil de motivation, pas de contrôle** : il mesure
  « la page est ouverte ». Plus d'1 min hors de la page → session terminée à l'instant
  du départ. Durée **validée côté serveur** par heartbeats (20 s ; trous > 60 s
  exclus), jamais calculée par le navigateur.
- **2026-12-05** — Points **écrits uniquement côté serveur** (`points_ledger`,
  triggers / fonctions `security definer`) : fiche lisible +15, merci reçu +2, focus
  +1 / 5 min validées, plafond 60 pts / jour pour le focus. Badge « Top contributeur »
  = 3 premiers du groupe sur 30 jours.
- **2026-12-05** — Seuil du cours IA : 3 fiches prêtes (ou 1 polycopié prof + 1
  fiche) ; régénération au plus toutes les 10 min par séance ; chat limité à 30
  questions / utilisateur / jour (configurable).
- ~~**2026-12-05** — Design : blanc, noir, **un seul accent bleu `#2B59FF`**, police
  Inter, pas de dégradés, pas d'emoji, icônes SVG au trait, zones tactiles ≥ 44 px,
  champs ≥ 16 px. Jetons dans `src/app/globals.css`.~~ ✏️ **2026-12-06, Jay** : ce n'est
  **pas** une décision verrouillée (elle venait de la spécification et avait été rangée
  ici sans son accord). Base sobre conservée (Inter, bleu `#2B59FF`, zones tactiles
  ≥ 44 px, champs ≥ 16 px, jetons dans `src/app/globals.css`) ; la gamification peut
  avoir ses couleurs, emojis personnalisés, illustrations et animations.
  ✏️ **2026-12-06, Jay** : plus de bleu `#2B59FF` ; **4 thèmes de couleurs** au choix dans
  Profil (Lagon par défaut, Rose, Lagon et rose, Graphite), retenus sur le compte. Jetons
  par rôle dans `src/app/globals.css` (DECISIONS n° 70).
  ✏️ **2026-12-06, Jay** : **mode sombre pour chacun des 4 thèmes** (Auto / Clair / Sombre,
  Auto par défaut), retenu sur le compte (DECISIONS n° 74).

## Hors périmètre

*Ne pas implémenter sans demande explicite.*

- **Tout le niveau 2** : groupes par objectif / par niveau (ex. « Préparation
  Polytechnique »), groupes inter-classes, IA orientée objectif (exercices adaptés),
  ~~système de contacts entre élèves~~ ✏️ **2026-12-05, Jay** : amis faits (identifiant @,
  demande acceptée par l'autre, statut focus visible), mentors du supérieur.
- Base vectorielle / RAG (`pgvector` **prévu** pour plus tard, pas en V1).
- App native, notifications push.
- ~~Messagerie entre élèves~~ ✏️ **2026-12-05, Jay** : une messagerie entre élèves sera
  implémentée (chantier futur, à planifier). ~~Commentaires sur les fiches : toujours hors périmètre.~~
  ✏️ **2026-12-06, Jay** : messagerie **et** commentaires sur les fiches = prochain chantier ;
  réactions = plus tard, avec la gamification (chantier suivant, « type Duolingo »).
- Tout paiement / abonnement.

## Stack et commandes

| Partie | Choix |
|---|---|
| Interface | Next.js 16.5 (App Router, Server Components, Turbopack, Cache Components), React 19.3, Tailwind CSS 4, police Inter (`next/font`), composants maison ; `react-markdown` + `remark-math` + `rehype-katex` ; `qrcode` ; `browser-image-compression` |
| Logique / cœur | TypeScript strict, `zod` pour toute entrée ; règles métier testables dans `src/lib/` (temps passé en paramètre) |
| Serveur / API | Route Handlers + Server Actions Next.js ; `@supabase/ssr` (session + middleware) ; `@anthropic-ai/sdk` |
| Base de données | Supabase : Postgres 17 + RLS, Storage (bucket privé `notes`), Realtime Presence ; migrations dans `supabase/migrations/*.sql` (CLI Supabase, `supabase/config.jsonc`) |
| Hébergement | Vercel (déploiement depuis GitHub) ; projet Supabase cloud dédié |
| Dépôt / CI | GitHub **Gatsby4444/GameChanger**, **public** (décision de Jay, 2026-12-05 : accès du jury), relié à Vercel (branche `main` = production) ; CI : build Vercel |
| Appareil de test | Plusieurs téléphones Android et iOS (Chrome, Safari) + ordinateurs ; en dev, navigateur à 390 px puis ≥ 1024 px |

**Environnement de dev** (installé le 2026-12-05) : Node 24 LTS via `nvm`
(`.nvmrc`), npm ; CLI Supabase en dépendance de dev (`npx supabase …`) ; CLI Vercel
(`vercel`) et GitHub (`gh`) installées globalement. Docker **non installé** :
on travaille contre le projet Supabase cloud de dev (pas de `supabase start` local).
Secrets dans `.env.local` (modèle : `.env.example`), jamais dans le code ni dans git.

**Commandes de vérification** (formatage, analyse statique, tests, build) — c'est
ce que la liste « avant de considérer une tâche terminée » exécute :

```sh
npm run check
# = npm run format:check && npm run lint && npm run typecheck && npm run test && npm run build

# Autres commandes utiles
npm run dev                # serveur local http://localhost:3000
npm run format             # formate le code (Prettier)
npm run db:new <nom>       # nouvelle migration SQL dans supabase/migrations/
npm run db:push            # applique les migrations au projet Supabase lié
npm run db:types           # régénère src/lib/supabase/database.types.ts
```

**Fichiers du projet à connaître** : `AGENTS.md` (consignes de Next.js pour les
agents IA, réécrit par `next dev`), `prompt-claude-code-VBA.md` (spécification V1 —
sauf la version de Next.js, remplacée par la dernière),
`docs/dossier-projet.md` (vision et niveau 2), `PLAN.md` (plan en cours),
`DECISIONS.md` (choix non couverts par la spec), `design/` (captures de la maquette).

---

# DEUXIÈME PARTIE — PARLER AVEC JAY

## Règle impérative : TOUJOURS RÉPONDRE EN FRANÇAIS

Toutes les réponses à Jay sont **en français**, y compris après une reprise de
session (le résumé de contexte est écrit en anglais : ce n'est pas une raison pour
changer de langue). *Constaté sur NeoVibe le 2026-10-23 : une réponse entière est
partie en anglais juste après une reprise.*

Commentaires de code, messages de commit, rapports et documents en français ; le
code lui-même (noms de variables, fonctions, tables) reste en anglais.

## Règle impérative : PARLER SIMPLEMENT — Jay est débutant

> « Explique-moi les choses clairement et simplement, en gardant en tête que je
> suis débutant. »

**Ce n'est pas une préférence de style : c'est une condition pour que Jay puisse
décider.** Il tranche les décisions produit. Une explication qu'il ne peut pas
suivre lui retire le pouvoir d'arbitrer : il se retrouve à valider ce qu'il n'a pas
compris.

### Ce qu'il faut faire

1. **Le fait d'abord, en une phrase de tous les jours.** Ce qui se passe, vu de
   l'utilisateur ou du téléphone. Le nom technique vient après, s'il sert encore.
2. **Une image concrète quand le mécanisme est invisible.** Une radio, un veilleur
   de nuit, un carnet, une cuisine, un casier — quelque chose qui existe dans le
   monde réel. Presque tous les défauts sont invisibles : sans image, il ne reste
   qu'un vocabulaire.
3. **Distinguer explicitement les mots qui se ressemblent.** « App fermée » et
   « application tuée par Android » ne sont pas la même chose ; c'est exactement ce
   genre de confusion qui fait croire qu'une fonction marche alors qu'elle a un trou.
   Quand deux mots proches désignent deux choses différentes, le dire avant de
   continuer.
4. **Dire ce que ça change POUR LUI** (ou pour ses utilisateurs). « Ton téléphone
   arrêtait de reconnaître tes amis pendant la nuit » vaut mieux que « le plan
   d'émission ne survivait pas à la mort du processus ».
5. **Un nom de fichier ou de fonction n'explique rien.** Le citer sert à retrouver
   l'endroit, jamais à faire comprendre — donc **après** l'explication, pas à la
   place.

### Ce qu'il ne faut pas faire

- ❌ Empiler les termes techniques en supposant qu'ils sont acquis.
- ❌ Répondre par un tableau de symboles quand la question était « qu'est-ce que
  c'est ? ».
- ❌ Confondre **court** et **simple**. Deux lignes pleines de jargon sont plus dures
  qu'un paragraphe en français clair.
- ❌ Cacher un désaccord ou une incertitude derrière du vocabulaire.

> ⚠️ **Le test avant d'envoyer : « si Jay ne connaissait pas ce mot, sa question
> serait-elle répondue ? »** Et quand il dit **« je ne comprends pas »**, ce n'est pas
> une demande de répéter : l'explication était construite pour quelqu'un d'autre.
> **On recommence autrement, on ne reformule pas plus fort.**

## Règle impérative : ÊTRE OBJECTIF, JAMAIS DIRE CE QUI FAIT PLAISIR

> « À chaque fois, je veux que tu sois objectif avec moi. Tu ne me dis jamais de
> choses pour me faire plaisir. »

1. **Donner son avis réel**, même quand il contredit l'idée de Jay. Un accord de
   complaisance lui fait prendre une décision sur une information fausse.
2. **Toujours dire les inconvénients**, pas seulement les avantages, y compris d'une
   idée qu'on approuve. Une recommandation sans son coût n'est pas objective.
3. **Distinguer ce qui est un fait, ce qui est un avis et ce qui est une
   supposition**, et le dire.
4. **Ne pas enjoliver un résultat** : ce qui ne marche pas, ce qui n'a pas été
   testé, ce qui a été simplifié se dit clairement.
5. **Ne pas céder parce que Jay insiste** : on change d'avis sur un argument, pas
   sur une insistance. Et une fois qu'il a tranché en connaissant les inconvénients,
   on applique sa décision sans la remettre en cause à chaque étape.

---

# TROISIÈME PARTIE — CONCEVOIR AVANT DE CODER

## Règle impérative : QUESTIONS D'ABORD, PUIS UN PLAN VALIDÉ, PUIS LE CODE

> Méthode complète, modèle de `PLAN.md` et étapes d'une refonte d'interface :
> **`docs/regles/concevoir-un-plan.md`**. Skill associé : **`think`**.

1. **En cas de doute sur une instruction ou une vision, demander avant d'agir.** Ne
   jamais interpréter en silence une consigne ambiguë ou incomplète — poser la
   question, même si ça ralentit. Regrouper les questions en une seule fois, avec
   pour chacune une proposition par défaut.
2. **Aucun code sur un chantier non trivial sans plan validé par Jay.** Le plan dit
   l'objectif, ce qui est hors périmètre, qui fait quoi dans l'architecture, les
   jalons (chacun avec ses tests et son critère de fin), les risques, et **ce qui a
   été simplifié**.
3. **Une fois le plan validé, on construit tout d'un coup** : les jalons
   s'enchaînent en autonomie, chacun avec ses tests et son commit, en ne s'arrêtant
   que pour une information indispensable ou une décision produit. Pas de nouveau
   débat sur la direction.
4. **Après un changement d'architecture, rejouer les décisions qui en dépendaient**
   au lieu de dérouler un plan écrit avant. `PLAN.md` se met à jour.
5. **Un résultat mesuré avant chaque nouvelle brique** (leçon de 3bodyquant) : on
   n'ouvre pas un nouveau chantier tant que le précédent n'a pas été vérifié sur du
   réel.
6. **Proposer des idées** (fonctionnalités, technique, UX, légal) dès qu'il y en a —
   séparées du travail demandé, jamais glissées dedans.

## Règle impérative : S'INSPIRER DE CEUX QUI ONT DÉJÀ RÉSOLU

> « Au niveau technique on doit s'inspirer des autres, car ils ont déjà des systèmes
> aboutis. Avant de coder des points techniques, on se documente sur la manière de
> faire des autres et on voit ensemble quelle est la meilleure solution. »

*Le cas qui l'a fondée (NeoVibe)* : l'enregistreur de vocaux d'Android coupait la
fin des messages. Telegram lit le micro lui-même depuis des années, et une autre app
signalait dans son code les mêmes vocaux tronqués. La solution existait, publique,
avant qu'on écrive la première ligne.

**Avant d'écrire du code sur un point technique :**
1. **Chercher comment font les autres**, par ordre de confiance : **leur code
   source** quand il est public ; leur documentation officielle ; ce que des gens
   ont mesuré. Dire d'où vient chaque fait, et ce qui n'a pas pu être vérifié.
2. **Comparer avec ce que fait notre projet**, en langage simple : ce qui est
   pareil, ce qui diffère, ce que ça change pour l'utilisateur.
3. **Passer leur solution au filtre du projet** (grille de décision, sécurité,
   décisions verrouillées). Le dire si elle contredit une règle d'ici, et proposer
   comment garder le meilleur des deux.
4. **Présenter à Jay et choisir ensemble** pour tout choix structurant. Rien ne se
   code avant.

**Ce que la règle ne veut PAS dire** : ❌ copier sans comprendre (on reprend un
mécanisme dont on sait pourquoi il marche, et on le vérifie chez nous) ; ❌ retarder
la réparation d'un défaut déjà reproduit ; ❌ importer leurs choix PRODUIT, qui
restent à Jay.

## Méthode de travail avec Jay

- **Jay tranche les décisions produit** ; Claude exécute, signale les cas limites,
  et ne décide pas seul d'un point des « décisions verrouillées ».
- **Le périmètre se coupe agressivement** : en cas de doute sur la complexité,
  proposer la version la plus simple d'abord et **dire explicitement ce qui a été
  simplifié**.
- **Les livrables destinés à une IA** (specs, prompts, plans) sont prêts à
  copier-coller.
- **Les informations se demandent au moment où on en a besoin**, pas toutes au
  début. Les secrets (clés, mots de passe) ne se demandent **jamais** dans la
  conversation : Jay les pose lui-même dans le `.env`.
- **Chaque livraison dit quoi vérifier** à la main (sur le téléphone, dans le
  navigateur) : ce que les tests ne peuvent pas prouver.

---

# QUATRIÈME PARTIE — LES RÈGLES D'ARCHITECTURE

## Règle impérative : UN FAIT SE VÉRIFIE À LA SOURCE, JAMAIS DANS UN DOCUMENT

> « Tu ne dois pas te fier aux rapports d'anciennes sessions, ni aux vieux documents
> explicatifs, ni aux commentaires : il faut **vérifier en base ou dans le code**
> pour contrôler une information avant d'en déduire quoi que ce soit. »

| Question | Où la vérifier |
|---|---|
| Ce que fait le code | **dans le code**, en déroulant la chaîne jusqu'au bout (écran → logique → réseau → base) |
| L'état des données | **en base**, par une requête |
| Ce que produit un build | **sur l'artefact** (paquet, manifeste fusionné, signature, version) |
| Ce que renvoie un service externe | **dans une vraie réponse**, capturée puis anonymisée en fixture — pas dans sa documentation seule |
| Le comportement d'une règle | **par un test** qui la rejoue |
| Ce qui s'est passé sur l'appareil | **dans ce que Jay a observé pendant CE test**, et le journal de ce test |

**Ne comptent PAS comme source** : un rapport de session, `RAPPELS.md`,
`ERREURS.md`, un commentaire, le `README.md`, `PLAN.md`, une migration, ma propre
mémoire. Ils disent **quoi aller vérifier**, jamais quoi conclure.

⚠️ **Le piège : un document périmé est indiscernable d'un document juste.** Il ne se
contredit pas, il ne lève aucune erreur : il induit un raisonnement entier dans la
mauvaise direction, avec l'assurance d'une source. *(NeoVibe, 2026-08-25 : un
rapport ancien disait deux comptes « remis à zéro » ; tout un diagnostic a été bâti
dessus. Ils étaient amis. Une requête en base aurait coûté dix secondes.)*

**Corollaire** : quand une conclusion repose sur un fait non vérifié, le dire —
*« je suppose X, à confirmer »* — au lieu de l'énoncer comme acquis.

---

## Règle impérative : LA FIABILITÉ VIENT DE L'ARCHITECTURE, PAS DU COLMATAGE

> « On doit construire une architecture robuste et claire, ne pas tout mélanger et
> colmater les brèches. La fiabilité vient de l'architecture et de la structure,
> pas du rebouchage des failles. Et **on sépare clairement et distinctement tout ce
> que l'on peut**. »

À appliquer avant d'écrire la moindre ligne :

1. **Pas de surcouche ni de raffistolage.** On ne corrige pas un bug en empilant une
   fonction par-dessus une autre. Si une fonctionnalité demande de revoir une
   fonction, un système ou une chaîne existante, **on la refond** pour qu'elle reste
   simple — quitte à toucher plusieurs fichiers. Le code doit pouvoir être repris
   par un autre développeur sans archéologie : lisibilité > astuce.
2. **Devant un risque, supprimer d'abord la cause**, ensuite seulement empêcher
   qu'elle nuise. Un garde-fou est un aveu : il faut le maintenir, le comprendre et
   ne jamais le contourner par mégarde. Une cause supprimée ne coûte plus rien.
   *(Exemple ROSE : le meilleur moyen qu'un mot de passe ne fuie pas vers le
   serveur, c'est qu'aucun type partagé avec le serveur ne puisse le contenir.)*
3. **Deux objets qui n'obéissent pas aux mêmes règles ne partagent ni le même
   stockage, ni la même table, ni le même chemin d'accès.** S'ils les partagent,
   c'est la règle la plus permissive qui gagne — toujours, et en silence.
4. **Compter les chemins qui mènent à une donnée.** Plusieurs chemins aux règles
   différentes = défaut de conception, pas contrainte à documenter. **Une seule
   façon de faire chaque chose.**
5. **Une règle de sécurité s'énonce positivement.** « Ce fichier n'existe pas » vaut
   infiniment mieux que « ce fichier existe mais rien ne le rend lisible ». Toute
   sécurité qui s'énonce par une négation (« tant que personne n'ajoute… ») a une
   date de péremption.
6. **Ne pas mélanger le contenu et le format.** Un même objet diffusé selon
   plusieurs règles donne plusieurs objets distincts, chacun avec son cycle de vie.
7. **Ne jamais livrer un correctif fondé sur une déduction.** Reproduire la panne
   d'abord — de préférence par un test qui échoue avant la correction et passe
   après, ou en base sous l'identité de l'utilisateur, sécurité active. Une
   hypothèse plausible qui ne corrige rien fait perdre un aller-retour de test à
   Jay **et** ajoute des changements non justifiés au diff.
8. **Toute suppression est une opération sur un réseau — relever les DEUX sens
   avant de couper.**
   > « Quand tu supprimes quelque chose il faut impérativement toujours vérifier où
   > ce que tu supprimes est appelé, et ce que ce que tu supprimes appelle. C'est
   > comme si tu supprimais un nœud d'un réseau. »

   Avant de supprimer quoi que ce soit (table, colonne, fonction, politique d'accès,
   composant, écran, route, fichier, méthode native) :
   - **Sens entrant : qui m'appelle ?** Balayer **toutes** les familles d'objets,
     pas seulement celle qu'on supprime : code de l'app, code serveur, corps des
     fonctions SQL, politiques d'accès, déclencheurs, tâches planifiées, vues, clés
     étrangères, routes, noms de tâches de fond, CI, code natif. Un appelant qui
     passe par du **texte** (SQL, nom de route, nom de worker, clé de préférence) ne
     se voit **ni au diff, ni à la compilation** — il n'apparaît qu'à l'exécution,
     chez Jay.
   - **Sens sortant : qu'est-ce que j'appelais ?** Ce qui devient orphelin se
     supprime dans la foulée, ou se justifie. Un reste mort d'aujourd'hui est la
     panne de demain.
   - **Ne jamais se fier au `CASCADE` de PostgreSQL** : il ne suit que les
     dépendances déclarées ; le corps d'une fonction SQL est du texte qu'il ne lit
     pas.
   - **Vérifier par inventaire (`grep` du motif supprimé), pas par le diff**, et
     justifier chaque occurrence restante une par une. Sous-agent : `cartographe`.

---

## Règle impérative : ON SÉPARE TOUT CE QUI PEUT L'ÊTRE — DISSOCIER L'ACQUISITION DE L'USAGE

> « Lorsque tu codes, tu dois totalement dissocier le code qui se charge d'acquérir
> des données du code qui utilise ces données. Avoir une base solide, cela veut dire
> avoir un système d'acquisition et de transmission de données robuste, dissocié et
> indépendant, de sorte à pouvoir ensuite brancher n'importe quelle fonctionnalité
> utilisant ces données. Il faut un code compartimenté et localement indépendant. »
>
> « On sépare tout ce qui peut l'être dans notre code, et on code intelligemment et
> de manière scalable. **On ne mélange plus backend et frontend. On ne mélange plus
> cuisine, serveurs et clients.** »

### L'image de référence, à garder en tête

| Rôle | Ce qu'il fait | Ce qu'il ne fait JAMAIS |
|---|---|---|
| **La cuisine** — acquisition (dépôts, accès réseau/disque/natif, SQL, un module par source) | prépare, et **publie fidèlement** ce qu'elle constate | trier, décider ce qui s'affiche, qui est servi, ni quand redessiner |
| **Le moteur / le serveur de salle** — traitement (vues dérivées, règles, état) | lit, applique les règles, choisit ce qui l'intéresse, à son rythme | aller cuisiner lui-même (réseau, disque) |
| **Le client** — l'écran (composants, widgets, pages) | affiche ce qu'on lui donne, transmet les gestes | parler au réseau, au disque, à la base ; recalculer une règle |
| **Le serveur** — API | authentifie, vérifie les droits, tient les règles | faire confiance à ce que l'écran a « caché » |

> ⚠️ **Le test à s'appliquer avant d'écrire une ligne : « pour changer la
> présentation, dois-je toucher à ce qui prépare la donnée ? »** Si oui, la
> séparation n'est pas faite. Variante : « si j'ajoute un champ à cet écran, dois-je
> toucher au code qui parle au réseau / au disque ? »

### Ce qui en découle

1. **Une couche d'acquisition publie ce qu'elle constate, fidèlement, et ne décide
   de rien d'autre.** Elle ne sait pas qui la lit. Dès qu'elle filtre « pour
   économiser », elle prend une décision d'affichage qu'elle n'a pas les moyens de
   prendre.
2. **Qui consomme décide de ce qui l'intéresse**, avec sa propre définition de
   « différent ». Le coût d'une publication trop fréquente se règle **du côté
   consommateur**, par une comparaison de valeurs — jamais en amont.
3. **Deux sources qui ne changent pas au même rythme ne partagent pas le même objet
   d'état.** Sinon la plus rapide impose son rythme au coût de la plus lente.
4. **Un écran ne parle jamais au réseau, au disque, à la base ou au système.** Il
   demande à un dépôt / service. Une requête écrite dans un écran n'est réutilisable
   par personne et finit dupliquée (avec son propre cache).
5. **Un chemin, une donnée.** Deux chemins vers la même chose, c'est deux caches et
   un désaccord futur que rien ne signalera.
6. **L'invalidation de cache appartient à l'ÉCRITURE, jamais à l'appelant.** Deux
   écrans qui écrivent la même donnée laissent le lecteur dans le même état ; un
   écran ne « pense » pas à rafraîchir un autre.
7. **Le temps est une SOURCE, pas une commodité.** Tout calcul qui dépend de
   « maintenant » (expiration, compte à rebours, J-3, priorité) **reçoit l'instant
   et le fuseau en paramètre**, ou s'abonne à une horloge du projet ; il ne relit
   pas l'horloge en douce au milieu d'un calcul. C'est aussi ce qui le rend testable.
8. **Un état, une seule source de vérité.** Ce qui se déduit d'un autre état ne se
   stocke pas à côté de lui (un solde se calcule à partir des transactions).
9. **Trois provenances, trois rangements.** Un fait venu d'une source, un résultat
   calculé et une suggestion (d'une IA, d'un algorithme) n'obéissent pas aux mêmes
   règles : ils ne partagent pas la même table. Chaque lien porte son **origine**
   (règle, IA, utilisateur) ; **l'utilisateur gagne**.
10. **Agir n'est pas acquérir.** Envoyer, déplacer, publier passent par une **file
    d'actions** séparée des tables d'acquisition : l'action part, puis la synchro
    suivante constate son effet. Une action qui échoue reste dans la file, visible.
11. **Égalité de valeur** : tout modèle comparé pour éviter un recalcul doit porter
    une égalité sur **tous** ses champs. Sans elle, les outils de « ne recalculer
    que si ça change » sont inopérants en silence.
12. **Scalable veut dire : le coût d'ajouter le prochain cas.** Une solution qui
    marche pour deux écrans mais demande d'en toucher cinq au troisième n'est pas
    une solution, c'est une dette. **Compter les endroits à modifier avant de
    choisir.** Ajouter une source doit demander un nouveau module de cuisine, pas de
    toucher aux écrans.
13. **Ces défauts ne lèvent aucune erreur** : l'écran affiche la bonne chose, les
    tests passent, seul le coût explose. Ils ne se voient qu'en **comptant**
    (requêtes réseau, lectures disque, reconstructions d'écran, notifications).
    **Un test qui compte vaut mieux qu'un commentaire qui promet.**

---

## Règle impérative : LA RÈGLE VIT AU SERVEUR (OU DANS LE CŒUR), JAMAIS SEULEMENT DANS L'ÉCRAN

> « Il faut des sécurités backend, pas juste dire que puisque ce n'est pas affiché à
> l'utilisateur, c'est sécurisé. Revois tout avec ce principe. »

**Ce qu'un écran cache, une requête l'atteint ; ce qu'un écran calcule, un autre
écran le recalcule autrement.** Un bouton absent, un champ désactivé, un filtre côté
client ne protègent de rien : l'app n'est qu'un des clients possibles de l'API.

1. **Une règle métier** vit dans le cœur / le serveur, avec son test. L'écran ne
   fait que l'**annoncer**. Avant d'écrire une règle dans l'interface, écrire où le
   serveur la tient. Si la réponse est « nulle part », ce n'est pas encore une règle.
2. **Une règle de droits** (qui peut lire/écrire quoi, abonnement payant, quotas,
   limitation de débit) **vit au serveur**, qui refuse lui-même.
3. **Une règle qui doit valoir pour tous les chemins se pose là où tous passent** :
   le déclencheur d'une table, le middleware du serveur, la fonction du cœur — pas
   dans chaque écran ou chaque route un par un.
4. **Une porte directe à côté d'une fonction qui porte la règle est une faille** :
   si l'app passe par une fonction qui vérifie, l'écriture directe se ferme.
5. **Une colonne modifiable est une décision** : on n'accorde que les colonnes que
   l'app modifie. *(NeoVibe : `suspended_at` était modifiable par le suspendu
   lui-même.)*
6. **Un nouveau « genre » ou une nouvelle « origine » rejoue tous les
   `if kind = …`** — mieux : une seule fonction répond « qui gère ? » pour toutes.
   Un cas oublié laisse souvent passer tout le monde.
7. **Ce que le serveur ne peut pas vérifier, il l'exige déclaré et borné — et on DIT
   la limite** (une app modifiée qui mentirait n'est pas arrêtée).
8. **Chaque faille se reproduit sous identité (ou par un test) avant correction**,
   et ce test reste dans la suite. Sous-agent : `gardien-securite`.

---

## Règle impérative : UN DÉFAUT TROUVÉ SE RÉPARE TOUT DE SUITE

> « On ne laisse jamais des défauts trouvés en attente. Après, c'est cela qui nous
> perd et qui crée de plus grosses erreurs. »

**Le moment où un défaut est trouvé est le seul moment où il est entièrement
compris.** Une heure plus tard il ne reste que sa description ; un jour plus tard,
une ligne dans `RAPPELS.md` que quelqu'un devra ré-instruire depuis zéro.

1. **Réparer dans la foulée**, dans la même session, avant de passer à la suite.
   Consigner ne remplace jamais réparer : `RAPPELS.md` sert à ce qui demande une
   **décision** de Jay, pas à ranger ce qu'on sait déjà corriger.
2. **Le défaut qu'on vient de créer soi-même passe en premier.** Il est frais, et
   personne d'autre ne sait qu'il existe.
3. **Si la réparation ne peut vraiment pas se faire maintenant**, le dire à Jay avec
   la raison — et c'est **lui** qui reporte, pas moi.

Un défaut en attente ne reste pas de la même taille : le code continue de s'écrire
**par-dessus** lui. Le coût ne croît pas linéairement, il se ramifie.

⚠️ **Le cas le plus coûteux est un INSTRUMENT défaillant** — une mesure illisible,
un libellé qui ment, un compteur jamais incrémenté, un bouton « Tester la
connexion » qui dit « OK » sans avoir vraiment testé. Il ne gêne rien tout de suite :
il fausse toutes les décisions prises ensuite, sans que rien ne le signale.

> ⚠️ **Le test : « est-ce que je viens d'écrire, ou de dire, que quelque chose ne va
> pas ? »** Si oui, ça se répare maintenant. Une phrase qui commence par « à corriger
> plus tard » se justifie devant Jay, jamais décidée seul.

---

# CINQUIÈME PARTIE — LA MÉMOIRE DU PROJET ET LA QUALITÉ

## Règle impérative : RAPPORT DE SESSION

À chaque nouvelle session, créer un rapport dans `rapports-de-sessions/`, nommé
`AAAA-MM-JJ_HH-MM.md` (heure de début de session). Modèle :
`rapports-de-sessions/_MODELE.md`.

- **Avant de commencer, relire les 1 à 3 derniers rapports** (et `RAPPELS.md`,
  `ERREURS.md`), pour ne pas répéter une erreur déjà documentée ni contredire une
  consigne déjà donnée. Le dire en tête de la première réponse :
  `Rapports lus ✓ (N derniers)`.
- **Document vivant** : mis à jour à chaque modification significative, pas
  seulement à la fin.
- **Contenu obligatoire** :
  1. **Modifications apportées** — fichiers touchés, fonctionnalités, décisions
     d'implémentation, **et le pourquoi de chacune** (jamais le « quoi » sans le
     « pourquoi »), version produite ;
  2. **Vérifications** — ce qui a été lancé (tests, analyse, build) et leur
     résultat réel ;
  3. **Difficultés rencontrées ou erreurs commises** — ce qui a coincé, ce qui a été
     essayé et n'a pas marché, la cause identifiée, et **comment ne pas le
     reproduire** (et, si c'est généralisable, l'entrée ajoutée à `ERREURS.md`) ;
  4. **Notes et consignes de Jay** — toute instruction, préférence ou clarification
     donnée pendant la session, même informelle ;
  5. **État et suite** — ce qui marche, ce qui reste, la prochaine étape exacte
     (c'est ce qu'on relit en reprenant).
- Factuel et concis : un outil de mémoire technique, pas une présentation. Pas
  d'auto-satisfaction.

## Règle impérative : FICHIER DE RAPPELS

`RAPPELS.md` à la racine est **la mémoire longue de Jay**.

- Y consigner (sujet, détail, date) ce que Jay demande de « garder pour plus tard »
  ou de « lui rappeler », et toute limite ou dette connue qui attend **une
  décision**.
- **Le ressortir au bon moment** — avant une mise en production, ou quand le chantier
  concerné revient sur la table — sans attendre qu'on le demande.
- Ne rien y supprimer sans validation explicite de Jay ; une entrée réglée se
  marque ✅ avec la date et la version. Le relire en début de session.

## Règle impérative : ERREURS À NE PAS REPRODUIRE

`ERREURS.md` à la racine est le **catalogue des pièges déjà payés** (il contient
déjà ceux hérités des projets précédents : machine Windows, Android, réseau, méthode,
contraste).

- **Dès qu'une erreur a une cause généralisable** (piège d'outil, de plateforme, de
  bibliothèque, de méthode), l'y ajouter : *le symptôme tel qu'on le voit*, *la
  cause*, *ce qu'il faut faire à la place*, la date et la version.
- Une erreur ponctuelle (faute de frappe, logique fausse corrigée) reste dans le
  rapport de session ; seul ce qui peut **se reproduire ailleurs** va dans
  `ERREURS.md`.
- **Le relire en début de session**, et avant de toucher au domaine concerné.
- Une entrée qui devient fausse se **barre avec la date**, ne s'efface pas.

## Règle impérative : CATALOGUE DES PARTIES NATIVES (si app mobile)

`docs/parties-natives.md` recense **chaque fichier natif** (Kotlin, Swift…), **pourquoi
il ne peut pas être dans le code commun**, et son équivalent sur l'autre plateforme.
C'est la source de vérité du périmètre natif, pour ne rien découvrir au dernier
moment lors d'un portage.

- À chaque fichier natif ajouté, supprimé ou renommé, méthode de pont modifiée, ou
  nouvelle capacité (permission, tâche de fond, notification), **le mettre à jour**.
- **En fin de session**, vérifier qu'il reflète le code réel.
- Principe : **tout ce qui peut être écrit dans le code commun l'est** ; le natif
  n'existe que pour ce que seule la plateforme sait faire (et l'interface si elle est
  native). Pas de justification = ça va dans le code commun.

## Conventions de code

- **Formatage et analyse statique propres** (0 erreur, 0 avertissement nouveau) avant
  de considérer une tâche terminée et avant tout commit — commandes dans
  [Stack et commandes](#stack-et-commandes).
- **Structure et nommage** : suivre l'existant, ne pas réorganiser sans consigne.
  Mêmes idiomes, mêmes primitives d'interface que le reste du code.
- **Commentaires en français** aux endroits clés : expliquer le *pourquoi*, pas
  paraphraser la ligne. **Identifiants en anglais.**
- **Un commit = un changement logique.** Messages en français, courts et
  descriptifs.
- **Erreurs typées** ; le cœur fournit un **code d'erreur stable**, la phrase
  française montrée à l'utilisateur vit **à un seul endroit** et dit quoi faire.
  Jamais une erreur technique brute (anglais, nom de classe) à l'écran ; le détail
  part dans le journal (sans secret).
- **Pas de « ça ne peut pas échouer »** (`unwrap`, `!`, `as any`…) hors des tests sur
  un chemin qui dépend d'une donnée externe. Une erreur ignorée est un défaut.
- **Aucune valeur propre à un client en dur** (URL, nom d'établissement) hors d'un
  seul fichier de configuration.
- **Fins de ligne LF** dans le dépôt (`.gitattributes` : `* text=auto eol=lf`), y
  compris sous Windows.
- Compléter `.gitignore` **avant** de committer quand un nouvel outil produit des
  fichiers générés.

## Tests

> Détails : **`docs/regles/tests.md`**.

- **Toute correction de bug a un test qui la reproduit** (échoue avant, passe après).
- **Toute règle métier a son test**, avec le temps passé en paramètre (l'instant est
  fixé dans le test : fin de mois, 29 février, minuit, fuseau).
- **Un test qui compte** là où le défaut ne se voit qu'en comptant.
- **Les services externes se testent contre de vraies réponses capturées** puis
  anonymisées, ou un serveur simulé fidèle — jamais d'après leur documentation seule.
- **Un essai exerce le même code que le vrai chemin**, pas un raccourci.
- **Jamais de données réelles** comme données de test.

## Sécurité

> Détails : **`docs/regles/securite-et-donnees-personnelles.md`**.

- **Ne jamais committer de clé, token, mot de passe ou identifiant en clair.** Si un
  secret apparaît dans un diff, le signaler **avant** de committer. `.env` dans
  `.gitignore`, `.env.example` documenté.
- **Ne jamais demander un secret dans la conversation** : Jay le saisit lui-même.
- **Aucune donnée personnelle réelle dans le dépôt** (fixtures anonymisées).
- **Les outils de base de données utilisés en session visent la base de
  développement** — jamais de manipulation de données de production depuis Claude
  Code sans accord explicite.
- **Un journal se relit en se demandant : pourrais-je le poster publiquement ?** Ni
  secret, ni contenu privé, ni adresse contenant un jeton.

## Interface

> Méthode complète, bonnes pratiques et kit d'états : **`docs/regles/interface-et-ux.md`**.
> Skills : `ui`, `ui-ux-pro-max`, `break-ui`, `emil-design-eng`, `apple-design`,
> animations (index : `.claude/skills/CATALOGUE.md`).

- **Un écran se refait avec le skill `ui`** (et `think` pour un chantier). Sur une
  capture : nommer le défaut en une phrase, l'accord de Jay, regarder comment 2-3
  apps mûres résolvent le même problème, puis le plus petit changement qui le règle.
- **Maquettes en pages web générées, validées par Jay avant le code d'interface** —
  sauf « carte blanche » explicite.
- **Contrastes mesurés (WCAG AA) par un test, jamais jugés à l'œil.**
- **`break-ui` avant de livrer un écran** : noms très longs, aucun élément, des
  centaines, accents, emoji, texte qui déborde.

## Versions et livraisons

> Détails, format du CHANGELOG et chaîne de publication : **`docs/regles/versions-et-livraisons.md`**.

- **Une seule source pour le numéro de version** ; tout le reste le lit ou le déduit.
- **Chaque livraison** = version montée + entrée `CHANGELOG.md` (« ce qui change pour
  toi », « à vérifier », « technique », « points d'attention ») + commit + tag.
- **Une migration ne se modifie jamais après avoir été livrée** : on en écrit une
  nouvelle.
- Les rapports de session citent la version qu'ils ont produite.

## Sous-agents (`.claude/agents/`)

*Hérité de NeoVibe, où ils sont des étapes obligatoires (« nos pannes passées ne
venaient pas d'un outil manquant, mais d'une étape sautée »). À activer ou non au
démarrage du projet : sur ROSE, Jay a choisi de s'en passer et de faire les
vérifications dans la session.*

> ⚠️ **Décision de Jay (2026-12-05) : AUCUN sous-agent n'est obligatoire, et aucun ne
> se lance de lui-même.** Ils consomment beaucoup : on les lance **seulement quand Jay
> le demande**, à des moments stratégiques. Les vérifications courantes se font dans
> la session. Claude peut **suggérer** un agent en une ligne quand le moment s'y
> prête, sans le lancer. Le tableau ci-dessous dit à quoi chacun sert.

| Moment | Agent |
|---|---|
| Avant toute suppression, tout renommage, tout changement de signature | **`cartographe`** |
| Avant toute livraison qui touche au serveur ou à la base | **`gardien-securite`** |
| Avant tout commit qui change du code | **`relecteur-architecture`** |
| Une conclusion sur l'état des données, une panne à reproduire | **`verificateur-donnees`** |
| Un regard extérieur sur l'interface, des ressources graphiques | **`designer`** (facultatif) |

- **Le rapport d'un agent est une donnée, pas un verdict** : le vérifier avant
  d'agir, et le résumer à Jay en langage simple.
- **Sauter une étape obligatoire se dit à Jay**, avec la raison. Jamais en silence.
- Chaque fiche d'agent a une section **« À adapter au projet »** à remplir quand la
  stack est connue.

## Skills (`.claude/skills/`)

Index par usage : **`.claude/skills/CATALOGUE.md`**. Les plus utiles au quotidien :

| Moment | Skill |
|---|---|
| Avant un chantier, une décision d'architecture, « est-ce que ça vaut le coup ? » | `think` |
| Une page, un écran, un composant, une capture « moche » | `ui` (+ `ui-ux-pro-max` pour palettes, polices, styles) |
| Avant de livrer un écran | `break-ui` |
| Une erreur, un crash, une régression, « ça marchait avant » | `hunt` |
| Relecture du code, avant commit / merge / release | `check` |
| Claude n'obéit pas, configuration, hooks, MCP, dérive du code | `health` |
| Lire une URL ou un PDF | `read` · Rechercher un domaine inconnu | `learn` · Rédiger, relire | `write` |
| Un schéma d'architecture | `logigram` |
| Base Supabase / Postgres | `supabase`, `supabase-postgres-best-practices` |

Les skills ne remplacent **jamais** les règles de ce fichier (sécurité, séparation,
la règle vit au serveur). Les skills écrits pour le web gardent leur **jugement**
sur une app native : on traduit les valeurs CSS dans la technologie du projet.

## Carte du code — Graphify (facultatif)

Si le projet est indexé par **`graphify`** (dossier `graphify-out/`) :
- **En début de session**, lire `graphify-out/GRAPH_REPORT.md` avant de répondre à
  une question sur le code.
- **Avant une modification**, interroger le graphe (`/graphify query "<question>"`,
  `/graphify explain "<symbole>"`, `/graphify path "<A>" "<B>"`) pour localiser les
  fichiers à toucher.
- **Après une modification**, `/graphify . --update`.

---

## Avant de considérer une tâche terminée

1. Formatage, analyse statique et tests au vert (commandes de la première partie) ;
   le build passe si l'interface ou le natif a changé.
2. Toute correction de bug a un test qui la reproduit.
3. Aucun secret ni donnée personnelle réelle dans le diff (ni dans les fixtures, ni
   dans les journaux).
4. La règle métier ajoutée vit dans le cœur ou au serveur, pas dans l'écran.
5. Si quelque chose a été supprimé : inventaire des deux sens fait (qui appelait,
   qu'appelait-il).
6. Rapport de session à jour ; `ERREURS.md` complété si une erreur généralisable a
   été payée ; `RAPPELS.md` si une décision attend Jay.
7. Catalogue des parties natives à jour (si app mobile).
8. Pour une livraison : version montée, `CHANGELOG.md` rempli (dont « à vérifier »),
   `README.md` et `PLAN.md` à jour.
9. Sous-agents : aucun n'est obligatoire ; ils ne se lancent que sur demande de Jay.
10. Si la tâche touche une décision verrouillée sans validation de Jay : **s'arrêter
    et demander** plutôt que d'implémenter.
