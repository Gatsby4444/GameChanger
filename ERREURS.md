# Erreurs à ne pas reproduire

Le catalogue des pièges déjà payés. Format : **symptôme** (tel qu'on le voit) →
**cause** → **à faire à la place**. Une entrée devenue fausse se barre avec la date,
elle ne s'efface pas.

Les entrées ci-dessous sont **héritées** des projets précédents de Jay (NeoVibe
Alpha, ROSE, Timewrap, WeShape, HappyLine) et ont été généralisées le 2026-12-05.
**Elles disent quoi vérifier, pas quoi conclure** : à reconfirmer au premier contact,
surtout sur un autre PC. Les nouvelles entrées du projet s'ajoutent en bas, dans la
section « Ce projet ».

---

## Machine de développement Windows

### W1. Les scripts passés en heredoc perdent des caractères
- **Symptôme** : `"\r\n"` devient un vrai retour à la ligne, `'J\'ai'` devient
  `'J'ai'`, des guillemets disparaissent ; dans une commande, une barre oblique
  inverse est altérée.
- **Cause** : l'outil Bash de Claude Code interprète les barres obliques inverses.
- **À faire** : modifier les fichiers avec l'outil Edit ; si un script est
  nécessaire, l'écrire d'abord dans un fichier du dossier temporaire, puis
  l'exécuter. Chemins en `/`, une commande par ligne.

### W2. Scripts Python avec accents qui cassent
- **Symptôme** : `SyntaxError: (unicode error)`, accents remplacés par `�`.
- **À faire** : pour du texte français, l'outil Edit ; lancer Python avec
  `python -I -X utf8`.

### W3. Des fichiers passent en CRLF
- **Symptôme** : diff entier sur un fichier presque pas touché.
- **Cause** : écriture en mode texte sous Windows (Python `open()` par défaut).
- **À faire** : `newline=""` en lecture comme en écriture ; `.gitattributes` avec
  `* text=auto eol=lf`.

### W4. Un chemin Windows qui coupe le `PATH` en deux
- **Symptôme** : outil introuvable alors qu'il vient d'être ajouté au `PATH`.
- **Cause** : dans le Bash, `$LOCALAPPDATA` vaut `C:\Users\…` : le « : » de `C:`
  coupe le `PATH`.
- **À faire** : écrire les chemins au format Unix (`/c/Users/...`, `/d/...`).

### W5. Le `java` du système est trop vieux
- **Symptôme** : Gradle refuse de démarrer (erreur de version de Java).
- **Cause** : un Java 8 dans le `PATH` ; Gradle et l'Android Gradle Plugin récents
  exigent un JDK 17+.
- **À faire** : `JAVA_HOME` vers un JDK 17+ (celui d'Android Studio : `jbr/`) pour le
  build, sans changer le Java du système.

### W6. Flutter Android : cache Pub et projet sur deux disques
- **Symptôme** : le compilateur Kotlin plante avec `different roots`.
- **Cause** : cache Pub sur `C:`, projet sur `D:`.
- **À faire** : `PUB_CACHE` sur le même disque que le projet (`setx PUB_CACHE D:\pub-cache`).

### W7. Kotlin : « Could not close incremental caches / Daemon compilation failed »
- **À faire** : `kotlin.incremental=false` dans `~/.gradle/gradle.properties` ; daemon
  pollué → `./gradlew --stop`.

### W8. Rust (toolchain GNU) : échec à l'édition de liens
- **Symptôme** : `cannot find crt2.o`, `dlltool` / `as.exe` introuvable,
  `cannot find -lkernel32`.
- **Cause** : la toolchain `x86_64-pc-windows-gnu` de rustup est incomplète.
- **À faire** : WinLibs (`winget install BrechtSanders.WinLibs.POSIX.MSVCRT`) **en tête
  du `PATH`** avant `cargo test` et `./gradlew` (ou utiliser la toolchain MSVC).
  `cargo check` n'est pas concerné : il ne lie pas.

### W9. « Espace insuffisant » au build — doublons de dossier cible
- **Cause** : le projet compilé tantôt sous `D:\projets\Rose`, tantôt sous
  `D:\projets\rose` (Windows ne distingue pas, Cargo si) → `target/` en double.
- **À faire** : toujours la même casse de chemin ; `cargo clean --profile dev` si la
  place manque.

### W10. La Supabase CLI bloquée par Windows Defender
- **À faire** : appliquer le schéma par l'API Management (script), pas par la CLI.

### W12. Node du projet sous Windows : `nvm` n'existe pas, `fnm exec -- npm` échoue
- **Symptôme** : `node -v` donne une autre version que `.nvmrc` ; `fnm exec -- npm …`
  répond « program not found ».
- **Cause** : `nvm` est un outil macOS/Linux ; sous Windows, `npm` est un `npm.cmd` que
  `fnm exec` ne trouve pas. Le Bash de Claude Code ne charge pas le profil PowerShell.
- **À faire** : `fnm` (winget `Schniz.fnm`) + ligne `fnm env --use-on-cd` dans le profil
  PowerShell ; dans le Bash de Claude Code, mettre
  `/c/Users/USER/AppData/Roaming/fnm/node-versions/v24.23.0/installation` en tête du
  `PATH` (2026-12-05, reprise sur PC).

### W11. Le premier build Android semble bloqué
- **Cause** : compilation à froid (Rust pour plusieurs ABI, Gradle).
- **À faire** : le lancer en arrière-plan, ne pas l'interrompre en le croyant planté.

---

## Android, APK et téléphone de test

### A1. « Application non installée » sur une mise à jour
- **Cause** : l'APK n'était pas signé avec la même clé que la version installée.
- **À faire** : **une seule clé de signature**, créée une fois, gardée hors du dépôt
  (et sauvegardée), utilisée par la CI pour tous les APK. Vérifier sur l'artefact
  publié (`apksigner verify --print-certs`).

### A2. « Impossible de rétrograder » (erreur -25) alors que la version monte
- **Cause** : le `versionCode` installé était plus grand (un mode de build l'avait
  décalé).
- **À faire** : `versionCode` **déduit** du numéro de version, toujours croissant ;
  contrôle sur l'artefact (`aapt dump badging`).

### A3. Tâches de fond et notifications en retard sur Xiaomi / MIUI (et autres constructeurs)
- **Cause** : le constructeur coupe les applications en arrière-plan bien plus que
  l'Android standard.
- **À faire** : ne **jamais** conclure qu'une tâche de fond marche sans l'avoir vue
  tourner sur l'appareil réel, écran éteint ; guider vers l'exemption de batterie et
  le démarrage automatique ; toujours resynchroniser à l'ouverture de l'app.

### A4. Le build de release échoue au lint alors que le debug passait
- **Cause** : seul `assembleRelease` lance le lint vital (ex. vieille version de
  `fragment` tirée par `androidx.biometric`).
- **À faire** : `./gradlew lintVitalRelease` en local avant une livraison.

### A5. `gradlew` non exécutable sur la CI (code 126)
- **À faire** : `git update-index --chmod=+x android/gradlew`.

### A6. Analyse propre sur le PC, en échec sur la CI
- **Cause** : la CI prend la dernière version stable de l'outil, avec de nouvelles
  règles.
- **À faire** : mettre à jour l'outil local avant une livraison ; une règle nouvelle
  se corrige, elle ne se désactive pas.

---

## Réseau, services externes, IA

### R1. « Trust anchor for certification path not found » sur un vieux téléphone
- **Cause** : racine récente (ex. HARICA TLS Root CA 2021, utilisée par les écoles et
  universités européennes) absente des téléphones antérieurs à 2024.
- **À faire** : magasin de racines embarqué et mis à jour avec l'app ; vérifier avec
  la chaîne réellement servie (`openssl s_client`). Rien ne se désactive.

### R2. « connection closed before message completed » au hasard
- **Cause** : le client HTTP garde une connexion inutilisée 90 s ; le serveur la ferme
  après 5 s (`Keep-Alive: timeout=5`).
- **À faire** : une seule fonction d'envoi HTTP ; connexions gardées quelques
  secondes au plus ; une **lecture** partie sur une connexion fermée est renvoyée une
  fois, une **écriture** jamais.

### R3. Une erreur technique affichée telle quelle à l'utilisateur
- **À faire** : chaque échec devient une phrase française qui dit quoi faire ; le
  message d'origine part dans le journal (sans secret).

### R4. Un secret de l'URL recopié dans le journal par une erreur réseau
- **À faire** : une seule fonction fabrique le détail de toute erreur réseau, en
  masquant l'URL, sur toute la chaîne des causes ; un test le vérifie.

### R5. Une API qui renvoie des identifiants en texte (`"4"`) au lieu de nombres
- **Symptôme** : synchro « OK » mais rien d'importé, rien dans le journal.
- **À faire** : capturer une **vraie** réponse avant d'écrire le code qui la lit ;
  lire un identifiant avec une fonction qui accepte `4` et `"4"`. Un essai doit
  exercer le même code que la synchro.

### R6. Une date donnée à une IA sans l'année
- **Symptôme** : l'assistant « croit qu'on est en 2020 ».
- **À faire** : toute date envoyée à une IA porte le jour, l'année et `AAAA-MM-JJ`,
  via une seule fonction ; un test lit la demande réellement envoyée.

### R7. Un serveur simulé qui répond 404 à une adresse avec espace
- **Cause** : la simulation compare au chemin **encodé** (`%20`).
- **À faire** : écrire les chemins simulés encodés ; en cas de 404, afficher ce que le
  simulateur a reçu au lieu de deviner.

---

## Code

### C1. Un verrou pris deux fois : blocage sans erreur
- **Symptôme** : un test qui ne finit jamais ; en vrai, écran noir au lancement.
- **Cause** : deux accès à la base dans la même expression ; le verrou n'est pas
  réentrant.
- **À faire** : un seul accès par bloc ; lire ce qui reprend la base **avant** ; jamais
  d'attente réseau en tenant un verrou ; tester les fonctions appelées au lancement
  avec un délai maximal.

### C2. Mise en minuscules qui ignore les accents
- **Symptôme** : « Épreuve » n'est pas reconnu comme « épreuve ».
- **À faire** : `to_lowercase` + suppression des accents dans **une seule** fonction
  de normalisation, partagée par tout le code.

### C3. Un `sed` qui ne remplace rien, en silence
- **Cause** : le formateur avait coupé la ligne visée.
- **À faire** : modifier avec Edit, ou par script avec un contrôle du nombre de
  remplacements.

### C4. Un texte destiné à l'écran passé par une conversion faite pour la recherche
- **Symptôme** : des marques Markdown (`####`, `[1]: https://…`) à l'écran.
- **À faire** : deux fonctions distinctes : une pour l'affichage, une pour la
  recherche / l'IA ; un test vérifie le texte stocké.

---

## Interface

### I1. Une couleur jugée « lisible » à l'œil
- **Cause** : jamais mesurée (blanc sur rose 4,31:1, il faut 4,5).
- **À faire** : toute palette passe un test de contraste (`outils/contraste.py`).

### I2. Texte coloré sur un voile de la même couleur
- **À faire** : étiquettes à contour ; chaque nouvelle surface colorée entre dans le
  test de contraste, avec sa couleur définie à UN endroit du thème.

### I3. Texte noir sur fond sombre (conteneur transparent)
- **Cause** : un conteneur transparent déduit sa couleur de texte du transparent → la
  valeur par défaut, le noir.
- **À faire** : la scène racine fournit la couleur du contenu ; tout conteneur
  transparent donne la sienne.

### I4. Deux éléments dessinés l'un sur l'autre
- **Cause** : un composant qui émet plusieurs éléments posé dans une boîte
  superposante.
- **À faire** : le composant range lui-même ses éléments en colonne.

### I5. Échap ferme deux couches à la fois
- **Symptôme** : dans un écran plein, Échap ferme le petit menu ouvert **et** l'écran.
- **Cause** : le menu et l'écran écoutent tous les deux la touche ; l'événement remonte de l'un à l'autre.
- **À faire** : la couche du dessus arrête l'événement (`stopPropagation`) quand elle le traite ; tester Échap avec deux couches ouvertes (2026-12-05).

### I6. Un bouton flottant qui retombe dans la page
- **Symptôme** : le bouton « Ajouter mes notes », censé flotter en bas à droite, se retrouve collé au bord gauche, par-dessus les fiches.
- **Cause** : le bouton recevait `fixed` (passé par la page) ET `relative` (ajouté par le composant pour son chargeur). Deux classes Tailwind qui règlent la même propriété : c'est l'ordre dans la feuille de style qui gagne (ici `relative`), pas l'ordre dans `className`.
- **À faire** : un composant commun n'impose jamais une propriété que l'appelant peut vouloir régler (position, largeur, marge) ; pour superposer un chargeur, empiler dans une même case de grille. Regarder la capture de CHAQUE écran qui utilise le composant modifié (2026-12-05).

### I7. Une visionneuse qui saute de page quand on tourne le téléphone
- **Symptôme** : photos « coupées » (deux moitiés de pages) ou mauvaise page après une rotation ; un rechargement corrige.
- **Cause** : au changement de largeur, le navigateur envoie un défilement calculé avec l'ANCIENNE largeur avant que le code ne se recale ; ce défilement faisait croire à une autre page. Second suspect (non reproduit) : sur iPhone, un pincement à deux doigts zoome toute la page et le reste.
- **À faire** : se recaler sur la page affichée à chaque changement de taille (`ResizeObserver`) et ignorer les défilements tant que la largeur n'est pas celle connue ; bloquer le pincement de page (`touch-action: pan-x`) et offrir un zoom dans la photo. Tester avec le moteur de Safari (Playwright WebKit), pas seulement Chrome (2026-12-05).

---

## Méthode

### M1. Conclure à partir d'un vieux rapport
- **Symptôme** : un diagnostic entier bâti sur un fait faux.
- **À faire** : vérifier dans le code, en base ou sur l'artefact.

### M2. Une suppression qui casse un appelant invisible
- **Symptôme** : tout compile, la panne n'apparaît qu'à l'exécution.
- **Cause** : l'appelant passait par du texte (corps de fonction SQL, nom de route,
  nom de tâche de fond) que ni le compilateur ni `CASCADE` ne suivent.
- **À faire** : inventaire des deux sens par `grep` avant de supprimer.

### M3. Deux sources de vérité pour un même état
- **Symptôme** : l'en-tête dit un jour, la grille en montre un autre ; décalage d'un
  jour après minuit.
- **À faire** : un état, une source ; « maintenant » passé en paramètre.

### M4. Une copie d'une donnée du cœur dans l'interface
- **Symptôme** : une palette (ou une liste) définie dans le cœur ET recopiée dans
  l'interface.
- **À faire** : le cœur sert la donnée, l'interface l'affiche.

### M5. Un correctif fondé sur une hypothèse
- **Symptôme** : Jay reteste, rien n'a changé, et le diff contient des modifications
  inutiles.
- **À faire** : reproduire la panne (test, ou en base sous identité) avant de
  corriger.

---

## Ce projet

*(les nouvelles entrées vont ici)*

### P1. Build Next 16 : « Variables d'environnement manquantes » au pré-rendu
- **Symptôme** : `next build` échoue sur une page connectée avec l'erreur de configuration, alors qu'elle ne s'affiche qu'à la requête.
- **Cause** : avec Cache Components, Next pré-rend chaque page jusqu'à la première lecture « de requête » (`cookies()`). Lire la configuration avant `cookies()` l'exécute au build.
- **À faire** : dans le client Supabase serveur, `await cookies()` **d'abord**, la configuration ensuite (2026-12-05, v0.1.0).

### P2. Build Next 16 : `usePathname()` hors `<Suspense>`
- **Symptôme** : `Next.js encountered URL data usePathname() in a Client Component outside of <Suspense>` au build.
- **Cause** : la coquille statique de la page ne connaît pas l'adresse.
- **À faire** : envelopper le composant dans `<Suspense>` avec une version sans état actif en repli (ex. `AppNav` / `AppNavView`) (2026-12-05).

### P3. `tsc` échoue sur `.next/types/validator.ts` après suppression d'une page
- **Symptôme** : `Cannot find module '../../src/app/page.js'`.
- **Cause** : types de routes générés par un ancien build.
- **À faire** : `next typegen` avant `tsc` (c'est ce que fait `npm run typecheck`) (2026-12-05).

### P4. ESLint `react-hooks/set-state-in-effect`
- **Symptôme** : erreur de lint sur un `setState` au début d'un `useEffect`.
- **À faire** : calculer la valeur pendant le rendu (ex. résultats affichés seulement si la saisie fait 2 caractères), ou décider côté serveur et passer la valeur initiale en prop (2026-12-05).

### P5. Capture d'écran mobile avec Chrome sans fenêtre
- **Symptôme** : à `--window-size=390,844`, la page sort de l'écran à droite, comme si elle faisait 500 px.
- **Cause** : Chrome `--headless=new` impose une largeur minimale de fenêtre.
- **À faire** : capturer une page qui contient un `<iframe>` de 390 px de large (2026-12-05).

### P6. Deux migrations avec le même numéro
- **Symptôme** : `supabase migration new` lancé deux fois dans la même seconde donne deux fichiers au même horodatage (version en double au `db push`).
- **À faire** : créer les migrations une par une, ou renuméroter avant le premier `db push` (2026-12-05).

### P7. zod 4 : `z.uuid()` refuse des identifiants acceptés par Postgres
- **Symptôme** : « Certaines informations ne sont pas valides » sur le chat, le focus et les actions de la classe de démo ; aucune erreur côté base.
- **Cause** : `z.uuid()` (zod 4) exige une version et une variante RFC 9562 ; les uuid écrits à la main dans le seed (`…-4000-d000-…`) ne la respectent pas, alors que Postgres les accepte.
- **À faire** : valider la forme avec `RowId` (`z.guid()`, `src/lib/validation.ts`) et laisser la base dire si la ligne existe (2026-12-05).

### P8. `supabase db push` (CLI 3.5) vise une base locale par défaut
- **Symptôme** : `DbConnectError … 127.0.0.1:54322`, « Make sure Docker is running » ; rien n'est appliqué.
- **Cause** : depuis la CLI 3.x, `db push`, `db query` et `migration list` visent la pile locale (Docker) sauf mention contraire, même avec un projet lié.
- **À faire** : toujours `--remote` (`npx supabase db push --remote`, `migration list --remote`), puis vérifier par `migration list --remote` que la migration est bien des deux côtés (2026-12-05).

### P9. Paramètre facultatif d'une fonction SQL appelée par `supabase.rpc`
- **Symptôme** : `tsc` refuse `undefined` / `null` pour un paramètre que la fonction accepte vide.
- **Cause** : les types générés déclarent obligatoire tout paramètre sans valeur par défaut ; PostgREST ne peut omettre qu'un paramètre qui a un `default`, et ceux-ci doivent être les derniers.
- **À faire** : mettre les paramètres facultatifs **en dernier, avec `default null`**, dès la première version de la fonction (2026-12-05, `consume_ai_question`).

### P10. Un test de droits qui passe parce que l'administrateur est passé avant
- **Symptôme** : « Une erreur est survenue » en changeant son prénom sur le site (`42501 permission denied for function clean_first_name`), alors que `verification.sql` faisait exactement ce changement sous l'identité d'un élève et passait, dans PGlite **et** sur la vraie base.
- **Cause** : le déclencheur (droits de l'élève) appelle une petite fonction SQL dont le droit d'exécution avait été retiré. Postgres garde en mémoire, pour la connexion, le calcul déjà préparé quand l'administrateur (seed, insertions de test) a fait tourner le déclencheur, et ne revérifie plus les droits quand l'élève passe ensuite. Sur le site, chaque connexion neuve vérifie, et refuse.
- **À faire** : `discard plans;` avant chaque `set local role authenticated` des tests de base (fait dans `verification.sql`) ; une fonction appelée par un déclencheur ou une règle d'accès qui tourne avec les droits de l'élève doit avoir `grant execute … to authenticated` (2026-12-05).

### P11. Une option ajoutée en base, refusée par le serveur
- **Symptôme** : « Certaines informations ne sont pas valides » en choisissant « Mes classes et mes amis » (mode focus) ; le menu revient à l'ancien choix.
- **Cause** : la liste des valeurs permises était recopiée à la main dans la validation zod de l'action serveur. L'option ajoutée à l'énumération de la base (et à l'écran) n'y figurait pas.
- **À faire** : une liste de valeurs qui existe en base se lit dans les types générés (`z.enum(Constants.public.Enums.…)`, `src/lib/validation.ts`), jamais recopiée ; les libellés de l'écran en `Record<…, string>` pour qu'un oubli ne compile pas (2026-12-06).

### P11bis. Un écran affiché en double dans les tests (copie cachée par Next 16)
- **Symptôme** : un test trouve deux zones d'écriture, deux titres, deux chats, alors que l'écran n'en montre qu'un.
- **Cause** : avec Cache Components, Next 16 garde la page précédente montée mais **cachée** (`display:none`) pour un retour arrière instantané ; après un `router.refresh()` qui suit un changement d'adresse par `pushState`, l'ancienne et la nouvelle page sont toutes deux dans le DOM. Ce n'est pas un défaut pour l'élève.
- **À faire** : dans les tests navigateur, viser les éléments **visibles** (`:visible`, ou `getByRole`, qui ignore le caché) ; ne pas « corriger » l'app pour ça (2026-12-06).

### P12. Une action serveur qui lève une erreur au lieu de renvoyer un résultat
- **Symptôme** : réseau coupé (ou page quittée) pendant un envoi : le bouton reste en chargement pour toujours ; « Unhandled Promise Rejection: Load failed » dans la console.
- **Cause** : une action serveur appelée depuis le navigateur **lève** une erreur quand la requête n'aboutit pas ; `setPending(false)` placé après l'`await` ne s'exécute jamais.
- **À faire** : toujours `await settle(xxxAction(...))` (`src/lib/settle.ts`, renvoie le code `network`) ; un appel sans attente se termine par `.catch(() => undefined)` ; une recherche qui renvoie une liste : `.catch(() => [])` (2026-12-06, 32 appels corrigés).

## Interface (suite)

### I8. Deux composants frères avec la même clé
- **Symptôme** : « Encountered two children with the same key » ; un écran (le chat) dessiné deux fois.
- **Cause** : deux composants différents au même niveau portaient `key={channel.id}` (écran d'ajout de fiche et chat). Une clé doit être unique parmi les frères, même entre composants de types différents.
- **À faire** : préfixer la clé par le rôle (`key={\`chat-${id}\`}`) dès qu'un même identifiant sert de clé à plusieurs frères (2026-12-06).

## Code (suite)

### C5. `String.replace` qui transforme `$$` en `$`
- **Symptôme** : une migration ou un SQL de test cassé (« syntax error at or near "$" ») après une modification par script Node.
- **Cause** : dans la chaîne de remplacement de `String.replace`, `$$` signifie « un `$` ». Les corps de fonctions SQL (`$$ … $$`) sont abîmés.
- **À faire** : `s.split(a).join(b)` pour un remplacement littéral, ou une fonction de remplacement `s.replace(a, () => b)` (2026-12-06).

### P13. Une valeur de l'appareil lue « trop tôt » écrase ce qui était retenu
- **Symptôme** : la fête du passage de niveau ne s'affichait jamais ; le niveau retenu sur l'appareil était remplacé par le niveau actuel au chargement.
- **Cause** : `useSyncExternalStore` renvoie la valeur du **serveur** (ici `null`) pendant le premier affichage ; un effet qui décide « appareil neuf, j'enregistre » à partir de cette valeur s'exécute avant que la vraie valeur (stockage local) soit lue.
- **À faire** : dans l'effet, relire la source elle-même (`localStorage.getItem`) au lieu de la valeur du hook (2026-12-06).

### P14. Une valeur ajoutée à un type énuméré, utilisée dans la même migration
- **Symptôme** : `unsafe use of new value` en appliquant une migration qui ajoute une valeur à un `enum` puis s'en sert (contrainte, insertion).
- **À faire** : deux migrations : l'une ajoute les valeurs (`alter type … add value`), la suivante s'en sert (2026-12-06, `20261206090000` / `20261206090100`).

### I9. Deviner le clavier à la taille de l'écran : raté sur iPhone
- **Symptôme** : sur l'iPhone de Jay (Safari, 2026-12-06), la barre du bas se posait sur la saisie du chat ; le « mode écriture » de l'ajout de notes ne se déclenchait jamais.
- **Cause** : le clavier était déduit de l'écart entre la hauteur de la fenêtre et celle de la zone visible (`visualViewport`). Cet écart n'a pas bougé à l'ouverture du clavier sur son iPhone. Dans le moteur de Safari de l'ordinateur, le clavier n'existe pas : rien ne pouvait le montrer.
- **À faire** : « clavier ouvert » = un champ de saisie a la main sur un écran tactile (`focusin` / `focusout`, `pointer: coarse`) — `useKeyboardOpen` dans `overlay.tsx`, seul endroit. La barre du bas et le bouton flottant s'effacent alors. Une saisie en bas d'écran vit dans un écran plein (`FullScreen`), dont la hauteur suit la zone visible. Ne jamais tester un comportement de clavier seulement en réduisant la fenêtre : le dire à Jay comme « à vérifier sur iPhone ».

### I10. Deux largeurs sur le même champ : la mauvaise gagne en silence
- **Symptôme** : réglages de la classe, le sélecteur de groupe prenait toute la ligne et écrasait le nom de la matière.
- **Cause** : `inputClass` porte `w-full` ; ajouter `w-auto` ou `w-36` à côté ne garantit rien (l'ordre des règles CSS décide, pas l'ordre des classes).
- **À faire** : pour changer la largeur d'un champ bâti sur `inputClass`, forcer la sienne (`w-auto!`, `w-36!`) et vérifier la largeur mesurée dans un essai (2026-12-06).

### C6. Deux éléments frères avec des clés React qui se ressemblent
- **Symptôme** : « Encountered two children with the same key » dans la console, sur la pastille de réaction après le premier emoji posé.
- **Cause** : deux `<span>` frères utilisaient comme clé un nombre (`key={count}` pour le chiffre qui rebondit, `key={burst.n}` pour l'emoji qui s'envole) ; les deux valaient 1.
- **À faire** : une clé qui sert à rejouer une animation porte un préfixe propre à son rôle (`` key={`n${count}`} ``, `` key={`b${n}`} ``) (2026-12-06).

### P15. Le CLI Supabase refuse d'écrire sans `--yes` en mode agent
- **Symptôme** : `HostedMutationConsentRequiredError … This run can't ask because it is running in agent mode. Nothing was changed.` sur `db push` ou `db query`.
- **À faire** : sur GameChanger (la base du projet), `npx supabase db push --linked --yes` et `npx supabase db query --remote --yes --file …` ; `--linked` est déprécié pour `db query` (2026-12-06).

### I11. Une transformation sur `<main>` déplace les éléments « fixed » qu'il contient
- **Règle** : une animation d'entrée d'écran sur `<main>` reste un fondu (`opacity`) ; un `transform`, même temporaire, fait des éléments `position: fixed` qu'il contient (bouton flottant, écran plein) des enfants de `<main>` le temps de l'animation. Les montées en cascade (`.stagger`) se posent seulement sur des écrans sans élément fixe (2026-12-06).

### I12. Une balise `<meta>` rendue par Next reprend sa valeur après chaque action serveur
- **Symptôme** : on change la couleur de la barre d'état (`theme-color`) en JavaScript ; elle est juste un instant, puis revient à la valeur par défaut environ 0,4 s plus tard, jusqu'au rechargement.
- **Cause** : après une action serveur qui pose un cookie, Next redessine l'en-tête de la page et réécrit les balises qu'il génère (`viewport.themeColor`).
- **Règle** : une balise que le navigateur doit modifier n'est pas déclarée dans les métadonnées de Next ; un seul auteur la crée et la tient (ici `themeBootScript` et `applyAppearanceToPage`). Vérifier en observant la balise 1 à 2 s après le clic, pas juste après (2026-12-06).

### P16. Le serveur de développement peut servir une feuille de styles périmée
- **Symptôme** : des règles ajoutées à la fin de `globals.css` n'ont aucun effet en local, alors que `npm run build` les contient bien.
- **Règle** : avant de conclure qu'une règle CSS ne marche pas, chercher son nom dans le CSS réellement servi (`curl` du fichier `.css` de la page). S'il manque, redémarrer `npm run dev` (2026-12-06).
