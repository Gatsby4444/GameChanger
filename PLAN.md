# PLAN — VBA V1 (niveau 1) — 2026-12-05

> Statut : **validé par Jay le 2026-12-05** (« crée déjà tout le site de A à Z ») ;
> base de code complète écrite le 2026-12-05, **pas encore branchée** sur Supabase,
> Anthropic et Vercel (Jay crée les comptes). Jalons 1 à 9 : code écrit ; la colonne
> « vérifié sur du réel » reste à faire (voir « État » en bas).
> Spécification : `prompt-claude-code-VBA.md`. Règles : `CLAUDE.md`.

## Objectif
Un élève ouvre l'URL sur son téléphone, crée un compte, rejoint sa classe en un geste,
dépose la photo de ses notes, et obtient un cours IA fusionné et sourcé dès que 3
camarades ont fait pareil ; il peut interroger ce cours, lancer une session de focus
visible par sa classe et gagner des points.

## Passe la grille de décision parce que
Critères 1, 2 et 3 : c'est le cœur du produit (retrouver le vrai cours, contribuer
facilement, se motiver ensemble).

## Hors périmètre
Tout le niveau 2, `pgvector`, app native, notifications push, messagerie, paiement
(voir `CLAUDE.md` › Hors périmètre).

## Ce qui a été simplifié
- Pas de base vectorielle : tout le contexte d'une séance tient dans un appel IA. Coût :
  au-delà de ~quelques dizaines de fiches par séance, il faudra découper.
- Transcription « en arrière-plan » = lancée par une route serveur après l'upload,
  sans file d'attente dédiée (Vercel coupe les fonctions longues : durée max à régler,
  et une fiche restée `pending` trop longtemps doit pouvoir être relancée).
- Anti-triche du focus minimal (heartbeats) : un élève qui laisse l'onglet ouvert au
  premier plan est compté. Assumé (outil de motivation).
- Pas de Supabase local : développement contre un projet cloud de dev.

## Ce qu'on a regardé ailleurs
À faire au début de chaque jalon technique (règle « s'inspirer de ceux qui ont déjà
résolu ») : exemples officiels Supabase + Next.js (`@supabase/ssr`, middleware),
documentation Realtime Presence, documentation Anthropic (vision, PDF, streaming,
sortie JSON). Les sources seront citées dans le rapport de session.

## Architecture — qui fait quoi
| Rôle | Où | Ce qu'il fait | Ce qu'il ne fait jamais |
|---|---|---|---|
| Cuisine (acquisition) | `src/lib/supabase/` (clients serveur / navigateur), `src/lib/ai/` (client Anthropic), `src/lib/data/` (une fonction de lecture par besoin) | parle à Supabase et à l'IA, renvoie des données typées | décider de l'affichage |
| Moteur (règles) | `src/lib/rules/` (code d'invitation, seuil du cours, calcul de durée, barème) — fonctions pures testées ; en base : fonctions SQL et triggers | applique les règles, temps reçu en paramètre | appeler le réseau |
| Écran | `src/app/**` (pages), `src/components/**` | affiche, transmet les gestes à des Server Actions | requête SQL, appel IA, calcul de points |
| Serveur (droits) | RLS + fonctions `security definer` + triggers (`supabase/migrations/`), Route Handlers `src/app/api/**`, `src/middleware.ts` | authentifie, vérifie l'appartenance au groupe, quotas IA, écrit les points | faire confiance au navigateur |

```
Navigateur ──(Server Actions / fetch)──> Next.js sur Vercel ──> Supabase (Auth, Postgres+RLS, Storage)
     │                                         └──> API Anthropic (clé serveur uniquement)
     └──(WebSocket Realtime Presence)──> Supabase Realtime
```

## Données
Tables de la spec (§5) : `profiles`, `establishments`, `groups`, `group_members`,
`channels`, `sessions`, `notes`, `note_thanks`, `ai_courses`, `ai_messages`,
`focus_sessions`, `points_ledger` (+ table des heartbeats pour le calcul serveur).
Provenances séparées : notes = **utilisateur** ; transcription et cours = **suggestion
IA** (tables / colonnes distinctes, jamais mélangées avec la saisie) ; points et durées
validées = **calcul serveur**. Règles au serveur : RLS `is_member(group_id)`, points
par triggers, quotas IA et anti-spam de régénération dans les Route Handlers + table.
Migrations : `supabase/migrations/`, jamais modifiées une fois appliquées.

## Jalons
Chaque jalon : `npm run check` vert + liste « à tester à la main » (téléphones Android et iOS + ordinateur) + commit.

1. **Socle** ✅ (fait le 2026-12-05, hors produit) — Next.js 16.5, Tailwind 4 + jetons de
   design, Inter, ESLint, Prettier, Vitest, CLI Supabase, `.env.example`.
   *Reste dans ce jalon après validation* : clients Supabase SSR + structure de dossiers.
2. **Base de données** — migrations (tables, index, RLS, `is_member`, bucket `notes` et
   ses règles), seed de démo (1 établissement, 1 groupe, 4 salons, séances, fiches
   texte).
   - Tests : essais RLS sous identité (membre / non-membre), dans la session.
   - Fini quand : un non-membre ne lit rien d'un groupe, vérifié en base.
3. **Auth** — `/login` (email + Google), profil / prénom, protection des routes (ex-middleware, renommé en Next 16 : vérifier la doc), redirection
   `/join` ou `/`.
4. **Rejoindre / créer sa classe** — lien `/j/[token]`, code `XXX-XXX`, recherche
   d'établissement, création + écran de succès avec QR.
   - Tests : génération / normalisation du code (sans 0/O/1/I, casse).
5. **Groupe, salons, séances, fiches** — `/g/[groupId]/[channelId]`, upload photos
   compressées / PDF / texte, merci, suppression.
6. **IA** — ⚠️ commencer par un **essai de transcription sur de vraies photos de
   notes manuscrites avec formules** (point dur du dossier) avant le reste ; puis cours
   IA (JSON validé zod, divergences, sources), puis chat en streaming + quota.
7. **Mode focus** — Presence par groupe, visibilité, détection d'onglet caché,
   heartbeats, durée validée côté serveur, titre d'onglet.
   - Tests : calcul de durée validée (trous > 60 s, plafond, minuit).
8. **Gamification et finitions** — barème par triggers, total, badge (vue SQL),
   responsive desktop, états vides / chargement / erreur, `break-ui`.
9. **README et déploiement** — Supabase, Google OAuth, migrations, bucket, variables,
   Vercel pas à pas ; mise en ligne.

## Risques et hypothèse la plus fragile
- Ce plan suppose que **le modèle lit correctement l'écriture manuscrite et les
  formules**. Si c'est faux : le cœur du produit (cours fusionné) ne tient pas → on le
  saura au jalon 6, d'où l'essai en premier dans ce jalon (il peut être avancé si Jay
  le souhaite).
- Durée des fonctions Vercel pour la transcription de plusieurs pages / le cours IA :
  à mesurer ; si trop long, découper par page.
- Coûts IA : à mesurer sur le seed et quelques vraies fiches avant l'ouverture.

## Comptes, clés, services nécessaires
- **Supabase** (organisation « VBA », un projet de dev) : base, auth, stockage, temps
  réel — Jay crée le projet et pose l'URL + clés dans `.env.local`.
- **Anthropic** : clé API (`ANTHROPIC_API_KEY`) — Jay la pose dans `.env.local`.
- **Google Cloud** : client OAuth (connexion Google) — à créer au jalon 3.
- **GitHub** : dépôt (privé) pour le code et le déploiement Vercel.
- **Vercel** : projet relié au dépôt GitHub — au jalon 9 (ou plus tôt pour tester sur
  téléphone).

## État au 2026-12-05 (fin de session)

> ✏️ **Périmé (2026-12-06)** : depuis, les 9 jalons sont branchés sur Supabase, Anthropic
> et Vercel, et en ligne (https://workly-nu-one.vercel.app). Ce qui reste n'est plus dans
> ce tableau : voir « Où on en est » en fin de fichier.

| Jalon | Code | Vérifié |
|---|---|---|
| 1. Socle | fait | build vert |
| 2. Base de données | fait (4 migrations + seed) | rejouée dans PGlite + `verification.sql` vert ; **pas encore sur Supabase** |
| 3. Auth | fait | non testé (pas de projet Supabase) |
| 4. Rejoindre / créer | fait | règles SQL testées ; écrans non testés |
| 5. Salons, séances, fiches | fait | non testé |
| 6. IA | fait | **essai sur de vraies photos manuscrites à faire en premier** |
| 7. Focus | fait | règle de durée testée en SQL ; Presence non testée |
| 8. Points, finitions | fait | barème testé en SQL ; `break-ui` à passer |
| 9. README, déploiement | guide écrit | mise en ligne à faire |

---

# PLAN — V1.1 : retours du premier test (validé par Jay le 2026-12-05 : « fait tout de A à Z »)

## Objectif
Rendre les fiches et le cours lisibles, protéger l'IA des questions hors sujet, donner un
vrai rôle d'admin, aider à ranger une fiche dans la bonne séance, et partager les
questions posées à l'IA sous forme de « modules » cherchables.

## Étapes (chacune : `npm run check` vert + test + commit + mise en ligne)
1. **Affichage** — retours à la ligne gardés, repères `<!-- page N -->` → séparateur
   « Page N », prénoms avec majuscule (règle en base, déclencheur), vecteurs KaTeX vérifiés.
2. **Fiches** — photo en premier, transcription repliée ; l'IA classe la fiche
   (cours / exercice / brouillon / autre) ; un brouillon n'est pas recopié dans le cours ;
   schémas décrits en une ligne avec renvoi à la photo.
3. **Garde-fous et contexte** — case « Précisions pour l'IA » (300 caractères) sur une
   fiche, vérifiée ; filtre des questions : refus local (charabia) puis petit modèle
   (question + titre de séance seulement) ; une question refusée compte dans le quota.
4. **Admin** — page « Réglages de la classe » : renommer la classe, nommer / retirer un
   admin, retirer un membre, renommer / réordonner / supprimer un salon ; sur une séance :
   renommer, changer la date, fusionner avec une autre, supprimer ; sur une fiche :
   supprimer une page. Règle serveur : toujours au moins un admin.
5. **Suggestion de séance** — séance du jour présélectionnée ; lecture express de la
   1re photo (ou du texte) par un petit modèle → « Ça ressemble à … » ou « Nouvelle
   séance : … ». L'élève décide toujours. Quota serveur.
6. **Modules de questions** — un fil par question (titre donné par l'IA), visible par la
   classe par défaut, anonyme possible, recherche, « questions proches » pendant la
   saisie, « Utile », « Continuer de mon côté », masquage par l'admin. L'auteur d'un
   module anonyme n'est lisible par personne (colonne non accordée).

## Ce qui est simplifié
- Recherche par mots (sans accents), pas par le sens (base vectorielle = niveau 2).
- Titre du module : généré après la 1re réponse, puis toutes les 4 questions.
- Fusion de séances : les fichiers gardent leur ancien chemin de stockage (sans effet
  pour l'élève).
- Les conversations IA existantes deviennent des modules **privés** (elles ont été
  écrites quand la règle disait « privé »).

## État V1.1 au 2026-12-05 (soir)

| Étape | État |
|---|---|
| 1. Affichage | ✅ en ligne |
| 2. Fiches (type par l'IA) | ✅ en ligne |
| 3. Garde-fous et contexte | ✅ en ligne |
| 4. Admin | ✅ en ligne |
| 5. Suggestion de séance | ✅ formulaire branché : séance du jour présélectionnée (sinon « Nouvelle séance ») ; bandeau après la 1re photo (réduite à 1200 px) ou 80 caractères de texte ; rien n'est proposé quand l'élève arrive depuis une séance précise |
| 6. Modules de questions | ✅ en ligne : un module par question (titre IA), visible par la classe par défaut, privé ou anonyme au choix, recherche par mots dans la séance, questions proches pendant la saisie, « Utile », « Continuer de mon côté » (copie privée hors quota), masquage admin ; anciennes conversations devenues privées |

---

# Refonte UI/UX (demande de Jay, 2026-12-05, « code tout de A à Z », sans maquettes)

Objectif : pages les plus simples possibles, fonction principale en moins de 3 gestes,
pas de défilement pour régler quelque chose, retour immédiat à chaque toucher.

| Chantier | État |
|---|---|
| Ajout de fiche en plein écran, 2 étapes (contenu → séance), séance suggérée cochée, titre suggéré | ✅ en ligne |
| Polycopié reconnu par l'IA (bouton retiré) | ✅ en ligne (migration `20261205191434`) |
| Questions à l'IA en écran plein (liste et réglages en menus) | ✅ en ligne |
| Écrans ouverts par-dessus la page (`?vue=…`), retour du téléphone | ✅ en ligne |
| Chargeur sur chaque bouton et lien | ✅ en ligne |
| Réglages rares en menus « ⋯ » (séance, fiche, qui me voit) | ✅ en ligne |
| PWA installable (Android : bouton ; iPhone : aide), page « Pas de connexion » | ✅ en ligne |

Simplifié : la fiche détaillée reste une page à part (elle charge des photos signées) ;
Focus, Groupes et Profil restent trois pages (barre du bas).

# Fiches visibles, éditeur, photos de profil (maquette validée par Jay, 2026-12-05)

| Chantier | État |
|---|---|
| Salon : fiches en éventail, PDF titrés, texte « Lire la suite », plein écran, menu « ⋯ » ; page fiche supprimée | ✅ en ligne |
| Fiches anonymes (auteur caché en base) et titre de fiche | ✅ en ligne (migration `20261205214540`) |
| Miniatures à l'envoi + rattrapage | ✅ |
| Éditeur façon Notes + « Réorganiser avec l'IA » | ✅ en ligne |
| Photos de profil (fiches, membres, focus) | ✅ en ligne |
| Accueil + amis | ✅ en ligne (migrations `20261205220354`, `20261205221004`) : 4e onglet, en focus maintenant, demandes d'amis, fil « Du nouveau », identifiant @ et lien `/ami/…`, « Mes classes et mes amis » |

# Retours sur iPhone (2026-12-06)

| Retour | État |
|---|---|
| Prénom refusé à l'enregistrement | ✅ en ligne (migration `20261205224748`) |
| Accueil sans mes propres actions | ✅ en ligne (migration `20261205224939`) |
| Réponse de l'IA sans défilement automatique ; saisie jusqu'à 8 lignes | ✅ en ligne |
| Éditeur : mode écriture clavier ouvert ; « Réorganiser » une fois par version du texte | ✅ en ligne |
| Photos plein écran coupées (téléchargement à moitié) | ✅ en ligne |
| Recadrage de la photo de profil | ✅ en ligne |
| « Qui me voit : Mes classes et mes amis » refusé | ✅ en ligne |

# Où on en est (2026-12-06)

- **Fait et en ligne** : V1 (jalons 1 à 9), V1.1 (étapes 1 à 6), refonte UI/UX, fiches
  visibles, éditeur, photos de profil, accueil et amis, retours sur iPhone.
- **Pas encore mesuré** (RAPPELS n°9) : la qualité de lecture sur 5 à 10 vraies photos de
  cahiers avec formules (une seule fiche photo réelle lue à ce jour), un parcours complet
  sur Android, le coût IA d'une fiche, d'un cours, d'une question.
- **Chantiers décidés par Jay, pas planifiés** : messagerie entre élèves.
- **En attente d'une décision de Jay** : RAPPELS n°7, 8, 11, 12, 13.

---

# PLAN — Commentaires, Activité, Cours / Chat (validé par Jay le 2026-12-06, maquette approuvée : « fais le chantier de A à Z ») — ✅ A et B en ligne le 2026-12-06

Maquette : https://claude.ai/artifact/7wzijAMRXUN7iYS3DaoooQ (5 écrans).

## Objectif
Parler du vrai cours au même endroit que les notes : commenter une fiche (comme sous un
post Instagram), être prévenu de ce qui me concerne, et un chat par matière qu'on rejoint.
Abandonnés par Jay : tickets de questions, messagerie privée façon WhatsApp, rien dans le
mode focus.

## Chantier A — page d'une fiche, commentaires, Activité
- Base : `note_comments` (réponses sur **un seul niveau** : `parent_id` = le commentaire
  de tête, `reply_to_id` = celui à qui on répond, pour la mention @) et `activity`
  (« X a commenté ta fiche », « X a répondu à ton commentaire », lu / non lu). Élèves sans
  droit direct ; lecture et écriture par fonctions SQL. Sur une fiche anonyme, l'auteur
  qui commente reste « Anonyme » avec la mention « Auteur » (la base ne renvoie pas son
  prénom). Suppression : l'auteur du commentaire, l'auteur de la fiche, un admin.
  Limite de débit en base. `list_group_notes` renvoie le nombre de commentaires.
- Écran : toucher l'en-tête d'une fiche ouvre sa page (`?vue=fiche&id=…`) : la fiche en
  haut (mêmes composants que le salon, extraits dans `fiche-parts.tsx`), les commentaires
  dessous, saisie en bas qui suit le clavier. « N commentaires » sous chaque fiche.
  Accueil : section **Activité** (non lus marqués, puis lus à l'ouverture) ; point sur
  l'onglet Accueil. Bouton « Ajouter mes notes » qui ne recouvre plus le contenu.
- Tests : règles (fil des réponses, libellés) ; `verification.sql` (non-membre, anonymat
  de l'auteur, droit de suppression, Activité au bon destinataire, débit).

## Chantier B — Cours / Chat dans chaque matière
- Matières avec **groupe A à Z** facultatif (« Anglais · Groupe A »), choisi à la
  création, modifiable par les admins ; nom affiché calculé par la base (une source).
- Chat par matière : toute la classe le **lit** ; le **rejoindre** permet d'écrire et
  donne les pastilles ; menu ⋯ : membres, couper les pastilles, quitter. Messages en
  direct (la base les envoie sur un canal privé, comme le mode focus).
- Pastilles : point sur une matière rejointe (et non coupée) quand il y a une nouvelle
  fiche ou un nouveau message depuis la dernière visite ; chiffre sur l'onglet Chat.
- Renommer « Questions » de la séance en « **Questions IA** ».

## Simplifié
Pas de photos ni de réponse citée dans le chat, pas de modification de message, pas de
« vu », pas de notification téléphone (hors périmètre), pastilles calculées au chargement
de la page (pas en direct), commentaires sans mise à jour en direct (rechargés à
l'ouverture et après chaque envoi).

# Flows — gamification (carte blanche de Jay, 2026-12-06) — ✅ en ligne

Étude : `docs/etude-gamification.md`. Décisions : DECISIONS #59 à #65. Reste : images des
emojis de Jay, réactions avec emojis, réglage du barème après usage.
