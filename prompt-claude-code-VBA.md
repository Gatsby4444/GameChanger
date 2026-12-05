# Mission : coder la V1 (niveau 1) de VBA

Tu es mon développeur principal. On construit **VBA**, un site web éducatif assisté par IA. Je veux une **première version fonctionnelle et déployable** du **niveau 1** : groupes de classe, partage de notes, cours IA généré à partir des notes, chat IA sur le cours, mode focus partagé et gamification simple.

Les règles de travail sont dans `CLAUDE.md` (mon kit, avec `docs/regles/`, les sous-agents et les skills de `.claude/`) : elles s'appliquent. Commence par remplir la **première partie de `CLAUDE.md`** (produit, grille de décision, décisions verrouillées, hors périmètre, stack et commandes) à partir de ce prompt, et ne me pose que les questions qui n'y ont pas de réponse. Utilise en priorité les skills `supabase`, `supabase-postgres-best-practices`, `ui` et `mobile-native`.

Lis ce prompt en entier avant d'écrire du code. Ensuite, propose-moi un plan court par étapes, puis avance étape par étape en vérifiant que chaque étape compile et marche avant de passer à la suivante.

## 1. Contraintes non négociables

- **Site web** accessible par une URL, **pas d'app native**. Mobile first : tout doit être parfait à 390 px de large, puis s'élargir proprement sur desktop.
- Hébergement **Vercel**. Backend **Supabase** (Auth, Postgres, Storage, Realtime), dans un projet dédié à VBA. Pas d'autre backend, pas de serveur séparé, rien sur mon VPS (il héberge un autre projet qui ne doit pas être touché).
- IA via l'**API Anthropic (Claude)**, appelée **uniquement côté serveur**. La clé API ne doit jamais arriver dans le navigateur.
- Tout en **TypeScript**. Interface en **français**.
- Sécurité : **Row Level Security activée sur toutes les tables**. Un utilisateur ne voit que les données des groupes dont il est membre.

## 2. Stack technique

- **Next.js 15** (App Router, Server Components, Server Actions, Route Handlers), TypeScript strict.
- **Tailwind CSS** + composants maison simples (pas de librairie UI lourde). Police **Inter** via `next/font`.
- **Supabase** :
  - Auth : email + mot de passe, et **Google OAuth**. Utilise `@supabase/ssr` pour la session côté serveur et le middleware.
  - Postgres : schéma versionné dans `supabase/migrations/*.sql` (CLI Supabase), avec RLS et policies.
  - Storage : bucket privé `notes` pour les photos et PDF des fiches, accès par URL signées.
  - Realtime : **Presence** pour savoir qui est en focus.
- **Anthropic SDK** (`@anthropic-ai/sdk`) dans des Route Handlers / Server Actions. Modèle avec vision, par exemple `claude-sonnet-5-5`, configurable via variable d'environnement `ANTHROPIC_MODEL`.
- Rendu des cours : `react-markdown` + `remark-math` + `rehype-katex` (formules LaTeX).
- QR codes : librairie `qrcode`.
- Compression des images côté client avant upload (par exemple `browser-image-compression`), max ~2 Mo par image.
- Validation des entrées : `zod`.

Variables d'environnement (fournis un `.env.example`) : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (serveur uniquement), `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `NEXT_PUBLIC_SITE_URL`.

## 3. Design (maquette de référence)

Maquette : https://claude.ai/artifact/LmwDi6p8AkAuiLpw95UFDK
Si tu ne peux pas l'ouvrir (lien privé), suis exactement la description ci-dessous, elle suffit.

- Style très épuré : fond blanc `#FFFFFF`, texte `#111111`, texte secondaire `#55554F` / `#6B6B66`, surfaces `#F6F6F4` et `#F1F1EE`, bordures `#E6E6E3`.
- Un seul accent : bleu `#2B59FF` (hover `#1A3FCC`, fond léger `#EEF2FF`). Vert « en focus » `#12A150` (fond `#E8F6EE`, texte `#0B6B35`). Ambre pour les divergences : fond `#FFF6E5`, bordure `#F2D9A6`, texte `#7A4A00`.
- Boutons principaux noirs pleins (`#111`, texte blanc), secondaires blancs avec bordure. Rayons 10–14 px. Pas de dégradés, pas d'emoji, icônes SVG au trait.
- Zones tactiles ≥ 44 px. Champs de saisie en 16 px minimum (évite le zoom iOS).
- **Mobile** : barre d'onglets fixée en bas (Focus · Groupes · Profil). **Desktop** (≥ 1024 px) : barre latérale à gauche avec les salons, contenu au centre, panneau IA à droite.

## 4. Fonctionnalités détaillées

### 4.1 Compte et connexion

- Page `/login` : onglets « Créer un compte » / « Se connecter ». Bouton « Continuer avec Google ». Email + mot de passe (8 caractères minimum). Mention « Gratuit. Pas besoin d'email scolaire. »
- À la création : table `profiles` (prénom, avatar optionnel). Prénom demandé si absent (Google le fournit souvent).
- Après connexion : si l'utilisateur n'a aucun groupe, redirection vers `/join`, sinon vers l'accueil `/`.

### 4.2 Rejoindre ou créer sa classe (`/join`)

Objectif : rejoindre en un geste. Par ordre de priorité :

1. **Lien d'invitation** `/{SITE}/j/[token]` : si connecté, ajout direct au groupe ; sinon passage par `/login`, puis retour automatique au groupe.
2. **QR code** : chaque groupe a un QR qui encode le lien d'invitation (affiché dans « Inviter »). Sur mobile, bouton « Scanner le QR code de la classe » : ouvre la caméra si possible, sinon explique d'utiliser l'appareil photo du téléphone.
3. **Code** de 6 caractères affiché au format `XXX-XXX` (sans caractères ambigus 0/O/1/I), saisie insensible à la casse.
4. **Recherche d'établissement** (autocomplétion sur `establishments` par nom et ville) → liste des groupes existants de cet établissement avec nombre de membres → bouton « Rejoindre ».
5. **Créer la classe** si elle n'existe pas : établissement (existant ou nouveau : nom + ville), nom de la classe (ex. « IE1 — Groupe A »). Le créateur devient `admin`. Écran de succès avec lien, QR et bouton « Copier le lien », et texte suggérant de le poster dans la conv de classe.

Règles : un utilisateur peut être dans plusieurs groupes. Un admin peut régénérer le lien/code et retirer un membre. Salons créés par défaut à la création : Maths, Physique, Français, Anglais (modifiables). N'importe quel membre peut créer un salon.

### 4.3 Groupe, salons, séances, fiches

- Page groupe `/g/[groupId]/[channelId]`.
- **Salons** = matières (façon Discord). Mobile : pastilles défilantes horizontalement en haut. Desktop : liste dans la barre latérale, avec le nombre de fiches.
- Dans un salon, les fiches sont groupées par **séance** (date + titre, ex. « Mar. 1 déc. — Intégrales généralisées »), séances les plus récentes en premier.
- **Ajouter mes notes** (bouton flottant sur mobile, bouton principal sur desktop) :
  1. choisir la séance existante ou en créer une (date par défaut : aujourd'hui, titre libre) ;
  2. ajouter une ou plusieurs photos (appareil photo ou galerie, plusieurs pages), un PDF, ou du texte tapé ;
  3. option « C'est le polycopié du prof » (type `teacher_doc`, prioritaire pour l'IA) ;
  4. upload vers Storage, puis **transcription IA en arrière-plan** (voir 4.4). Statut visible : « En cours de lecture… », « Prête », « Illisible, reprends la photo ».
- Carte fiche : auteur, type (Photo/Texte/PDF), nombre de pages, nombre de « merci ». Ouvrir une fiche affiche les images (URL signées) et la transcription.
- Bouton **Merci** sur une fiche (un par utilisateur et par fiche).
- L'auteur peut supprimer sa fiche. L'admin peut supprimer toute fiche.

### 4.4 IA : transcription, cours IA, divergences, chat

**a) Transcription d'une fiche** (à l'upload) : envoyer les images/PDF au modèle avec vision. Sortie : Markdown fidèle, formules en LaTeX (`$...$`, `$$...$$`), sans rien inventer ni compléter ; passages illisibles marqués `[illisible]`. Stocker dans `notes.transcription`. Si le résultat est vide ou surtout illisible : statut `unreadable`.

**b) Cours IA d'une séance** :

- Seuil : **3 fiches prêtes** (ou 1 polycopié prof + 1 fiche). Sous le seuil, afficher une carte en pointillés : « Encore N fiches pour générer le cours IA » + barre de progression + « Une photo de tes notes : +15 pts ».
- Génération automatique dès que le seuil est atteint, puis **régénération** quand de nouvelles fiches arrivent (au plus une fois toutes les 10 min par séance, pour limiter les coûts). Bouton « Régénérer » pour l'admin.
- Le prompt système doit imposer : s'appuyer **uniquement** sur les fiches fournies ; reconstituer le cours tel que fait en classe (plan, définitions, théorèmes, exemples faits au tableau, remarques du prof) ; ne rien ajouter de hors cours (si un complément est utile, le mettre dans un encadré séparé « Complément IA (hors cours) ») ; priorité au polycopié du prof ; **signaler les divergences** entre fiches au lieu de trancher.
- Sortie en **JSON validé par zod** : `{ title, outline: string[], content_md, divergences: [{ topic, versions: [{ text, note_ids }] }], sources: [{ section, note_ids, pages }] }`.
- Affichage : plan, contenu Markdown + KaTeX, divergences en encadré ambre « Les notes divergent — à vérifier avec le prof », sources sous chaque section (« Sources : fiche de Léo p. 2 · fiche d'Inès p. 1 »). En-tête : « Fusion de N fiches · séance du … ».

**c) Chat IA sur le cours** (onglet « Cours IA » sur mobile, panneau droit sur desktop) :

- Contexte = transcriptions des fiches de la séance + cours généré (option : tout le salon). Pas de base vectorielle en V1 : tout tient dans le contexte. Prévoir l'ajout de `pgvector` plus tard.
- Le modèle répond **uniquement à partir de ces notes**, cite ses sources (auteur + page) et dit clairement quand l'info n'est pas dans les notes. Réponse en **streaming**.
- Historique par utilisateur et par séance (table `ai_messages`), privé à l'utilisateur.
- Limite d'usage : 30 questions par utilisateur et par jour (configurable).

### 4.5 Mode focus (accueil `/`)

- Gros bloc central : pastille de statut (« En focus · visible par ta classe » / « Hors focus »), chrono `HH:MM:SS`, bouton « Lancer le focus » / « Arrêter la session », texte « Garde cette page ouverte. Plus d'1 min ailleurs et tu repasses hors ligne. »
- **Qui me voit** : sélecteur `Ma classe` / `Mes groupes` / `Personne` (enregistré dans le profil). Prévois l'enum `contacts` pour plus tard.
- **Détection** :
  - `document.visibilitychange` + `window.blur`/`focus` côté client ;
  - quand la page passe cachée : mémoriser `hiddenAt = Date.now()` et passer tout de suite en statut « absent » dans Presence ;
  - au retour : si `Date.now() - hiddenAt <= 60 s`, la session continue ; sinon la session est **terminée à `hiddenAt`** ;
  - ne pas se fier aux `setInterval` en arrière-plan (les navigateurs les ralentissent).
- **Presence** (Supabase Realtime) : un canal par groupe ; on publie `{ user_id, name, status: 'focus', started_at, channel_label }` seulement si la visibilité choisie l'autorise. La déconnexion retire automatiquement l'utilisateur.
- **Anti-triche minimale** : table `focus_sessions` (started_at, ended_at, last_heartbeat_at). Le client envoie un heartbeat toutes les 20 s **quand la page est visible**. La durée validée = temps couvert par des heartbeats (trous de plus de 60 s exclus). Calcul côté serveur (fonction SQL ou Route Handler), jamais côté client.
- Liste « En train de bosser » : avatar avec point vert, prénom, groupe · salon, durée en cours ; compteur « N en ligne ». Encart « Ta classe aujourd'hui : X h Y de focus cumulées ».
- Le titre de l'onglet du navigateur affiche le chrono quand on est en focus.

### 4.6 Gamification

- Table `points_ledger` (user_id, group_id, reason, points, created_at), alimentée **uniquement côté serveur** (triggers ou fonctions `security definer`).
- Barème : fiche publiée et lisible **+15** ; « merci » reçu **+2** ; focus **+1 par tranche de 5 min validées**, **plafond 60 pts/jour**.
- Total affiché en haut de l'accueil. Badge « Top contributeur » pour les 3 premiers du groupe sur 30 jours (calculé par vue SQL).

## 5. Modèle de données (proposition à affiner)

`profiles`, `establishments`, `groups` (establishment_id, name, invite_code, invite_token, created_by), `group_members` (group_id, user_id, role admin|member), `channels` (group_id, name, position), `sessions` (channel_id, date, title, created_by), `notes` (session_id, author_id, kind photo|pdf|text|teacher_doc, storage_paths text[], page_count, text_content, transcription, status pending|ready|unreadable), `note_thanks` (note_id, user_id), `ai_courses` (session_id, version, payload jsonb, notes_count, generated_at), `ai_messages` (session_id, user_id, role, content, created_at), `focus_sessions`, `points_ledger`.

RLS : lecture/écriture limitées aux membres du groupe concerné (fonction SQL `is_member(group_id)`). `ai_messages` lisibles seulement par leur auteur. Storage : chemins `group_id/session_id/note_id/…`, policies basées sur l'appartenance au groupe.

## 6. Organisation du travail

1. Initialiser le projet (Next.js, Tailwind, Supabase SSR, lint, structure de dossiers).
2. Migrations SQL + RLS + seed de démo (1 établissement, 1 groupe, 4 salons, quelques séances et fiches texte).
3. Auth (email + Google) + middleware de protection des routes.
4. `/join` complet (lien, code, recherche, création, QR).
5. Groupe / salons / séances / fiches + upload Storage.
6. Transcription IA, puis cours IA, puis chat en streaming.
7. Mode focus + Presence + heartbeats + points.
8. Gamification + finitions responsive + états vides + erreurs.
9. `README.md` : créer le projet Supabase, activer Google OAuth, appliquer les migrations, créer le bucket, variables d'environnement, déploiement Vercel pas à pas.

À chaque étape : `npm run build` et `npm run lint` sans erreur, et dis-moi quoi tester à la main. Si une décision n'est pas couverte ici, prends l'option la plus simple et note-la dans `DECISIONS.md`. Ne mets jamais de secret dans le code ni dans git.
