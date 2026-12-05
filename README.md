# VBA

Réseau social éducatif assisté par IA : la classe partage ses notes, l'IA les fusionne
en un cours fidèle et sourcé, et on travaille ensemble grâce au mode focus partagé.

- Spécification V1 : `prompt-claude-code-VBA.md` · Vision et niveau 2 : `docs/dossier-projet.md`
- Règles de développement : `CLAUDE.md` · Plan : `PLAN.md` · Choix techniques : `DECISIONS.md`
- Ce qui attend une décision : `RAPPELS.md` · Historique des versions : `CHANGELOG.md`

## Ce que fait le site (V1)

| Page | Rôle |
| --- | --- |
| `/login` | Créer un compte ou se connecter (email + mot de passe, ou Google) |
| `/join` | Rejoindre sa classe (QR code, code `XXX-XXX`, recherche d'établissement) ou la créer |
| `/j/<jeton>` | Lien d'invitation : ajoute à la classe en un geste |
| `/` | Mode focus : chrono, qui bosse en ce moment, focus cumulé de la classe, points |
| `/groupes`, `/profil` | Mes classes ; mon prénom, mes points, mes badges |
| `/g/<classe>/<salon>` | Un salon (une matière) : les séances et leurs fiches |
| `/g/<classe>/<salon>/ajouter` | Déposer ses notes (photos, PDF ou texte) |
| `/g/<classe>/<salon>/s/<séance>` | Cours IA fusionné, fiches, questions à l'IA |
| `/g/<classe>/fiche/<fiche>` | Une fiche : photos et transcription |
| `/g/<classe>/inviter` | Lien, QR code, code, membres |

## Comment le code est rangé

```
src/
  app/            les pages (écrans) et les points d'entrée serveur
    actions/      actions serveur : chaque écriture passe par ici (droits vérifiés)
    api/chat/     réponse de l'IA en continu (streaming)
  components/     morceaux d'écran (aucun accès direct à la base)
  lib/
    data/         lectures de la base pour les écrans (une fonction par besoin)
    ai/           appels à l'IA : lecture des fiches, cours fusionné, chat
    rules/        règles pures, testées (code d'invitation, temps, focus…)
    supabase/     connexions à Supabase (élève, navigateur, clé de service)
  config/app.ts   réglages (fuseau, limites, barème affiché)
  proxy.ts        renvoie vers /login les visiteurs non connectés
supabase/
  migrations/     la base : tables, droits (RLS), règles métier en SQL
  seed.sql        données de démonstration (base de dev uniquement)
  tests/          vérifications des règles sous l'identité d'élèves fictifs
tests/            tests automatiques (contrastes, base de données rejouée)
```

Les règles qui comptent (droits, points, durée de focus, quotas, seuil du cours IA)
vivent **dans la base** (`supabase/migrations/`) : l'écran ne fait que les annoncer.

## Mise en route, pas à pas

Prérequis sur ton ordinateur : Node 24 (`nvm use`), installé le 2026-12-05.

```sh
nvm use
npm install
cp .env.example .env.local    # les valeurs se remplissent aux étapes ci-dessous
```

> Les libellés des tableaux de bord (Supabase, Google, Vercel) changent parfois un peu :
> cherche le mot le plus proche si un bouton n'a pas exactement le nom écrit ici.

### 1. Supabase (base de données, comptes, fichiers, temps réel)

1. Sur [supabase.com](https://supabase.com), crée une organisation **VBA**, puis un projet
   **vba-dev** (région : Europe, par exemple Paris ou Francfort). Garde le mot de passe de
   la base dans ton gestionnaire de mots de passe.
2. **Project Settings > API Keys** : copie dans `.env.local`
   - l'URL du projet → `NEXT_PUBLIC_SUPABASE_URL`
   - la clé publique (*publishable* ou *anon*) → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - la clé secrète (*secret* ou *service_role*) → `SUPABASE_SERVICE_ROLE_KEY`
3. Relie le projet et crée la base (dans le terminal du projet) :
   ```sh
   npx supabase login                         # ouvre le navigateur
   npx supabase link --project-ref <ref>      # <ref> = le xxxxxxxx de l'URL du projet
   npx supabase db push --include-seed        # tables, droits, bucket « notes » + données de démo
   npm run db:types                           # régénère les types TypeScript de la base
   ```
   Le seed crée 4 comptes de démo (`leo@demo.vba.test`… mot de passe `demo-vba-2026`) et une
   classe de démo (code **VBA-234**). **Jamais `--include-seed` sur la base de production.**
4. Vérifie les règles sur la vraie base (rien n'est gardé, tout est annulé à la fin) :
   ```sh
   npx supabase db query --remote --file supabase/tests/verification.sql
   ```
   La dernière ligne doit afficher `TOUTES LES VÉRIFICATIONS PASSENT`.
5. **Authentication > URL Configuration** :
   - *Site URL* : `http://localhost:3000` (puis l'adresse Vercel en production)
   - *Redirect URLs* : `http://localhost:3000/auth/callback`, `http://localhost:3000/auth/confirm`,
     et les mêmes avec l'adresse Vercel.
6. **Authentication > Emails > Confirm signup** (facultatif mais conseillé) : pour que le lien
   de confirmation marche même ouvert sur un autre appareil, remplace le lien du modèle par
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/`.
   En développement, tu peux aussi désactiver *Confirm email* pour aller plus vite.
7. **Realtime > Settings** (conseillé) : désactive l'accès public aux canaux (*Allow public
   access*), pour que seuls les canaux privés (vérifiés par la base) soient utilisables.

### 2. Connexion avec Google

1. Sur [console.cloud.google.com](https://console.cloud.google.com) : nouveau projet **VBA**,
   puis **APIs & Services > OAuth consent screen** (type *External*, nom « VBA »).
2. **Credentials > Create credentials > OAuth client ID** (type *Web application*) :
   *Authorized redirect URI* = `https://<ref>.supabase.co/auth/v1/callback`.
3. Dans Supabase, **Authentication > Sign In / Providers > Google** : active, colle le
   *Client ID* et le *Client secret*.

### 3. Clé Anthropic (l'IA)

Sur [console.anthropic.com](https://console.anthropic.com) : **API Keys > Create key**,
colle-la dans `ANTHROPIC_API_KEY`. Pense à fixer une limite de dépense mensuelle
(**Billing > Limits**) le temps de mesurer les coûts réels.

### 4. Lancer en local

```sh
npm run dev        # http://localhost:3000
```

Pour tester sur ton téléphone sur le même Wi-Fi : `npm run dev -- -H 0.0.0.0`, puis ouvre
`http://<adresse-IP-de-ton-Mac>:3000` (la connexion Google, elle, ne marche qu'avec les
adresses déclarées à l'étape 1.5 : utilise l'email ou l'adresse Vercel).

### 5. Mise en ligne sur Vercel

1. Pousse le code sur un dépôt GitHub **privé**.
2. Sur [vercel.com](https://vercel.com) : **Add New > Project**, importe le dépôt (Vercel
   détecte Next.js tout seul).
3. **Environment Variables** : les mêmes que `.env.local`, avec
   `NEXT_PUBLIC_SITE_URL=https://<ton-projet>.vercel.app`.
4. Déploie, puis ajoute l'adresse Vercel dans Supabase (étape 1.5) et teste la connexion.
5. La lecture des fiches et la génération du cours tournent jusqu'à 5 min après la réponse
   (`maxDuration = 300`) : vérifie que ton offre Vercel l'autorise (sinon la durée est
   réduite et les longues fiches peuvent échouer — elles se relancent à la visite suivante).

## Vérifier avant tout commit

```sh
npm run check   # format, analyse statique, types, tests (dont la base rejouée), build
```

`npm test` rejoue toutes les migrations dans un Postgres en mémoire (PGlite) et exécute
`supabase/tests/verification.sql`. C'est une imitation de Supabase : la confirmation se
fait sur la vraie base avec la commande de l'étape 1.4.
