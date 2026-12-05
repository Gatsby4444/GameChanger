# Décisions techniques

Choix **non couverts** par `prompt-claude-code-VBA.md`, pris en prenant l'option la
plus simple (consigne du prompt, §6). Chaque entrée : date, décision, pourquoi, ce
que ça coûte. Les décisions **produit** vont dans `CLAUDE.md` (« Décisions
verrouillées »), pas ici. Une décision qui change se barre et la nouvelle s'écrit
dessous, datée (✏️).

| # | Date | Décision | Pourquoi | Inconvénient / à revoir |
|---|---|---|---|---|
| 1 | 2026-12-05 | Node **24 LTS** (via `nvm`, `.nvmrc`), npm | Version LTS supportée par Vercel et Next 16 ; `nvm` s'installe sans droits administrateur | Il faut ouvrir un nouveau terminal (ou `source ~/.zshrc`) pour avoir `node` |
| 2 | 2026-12-05 | ~~Next.js 15.5~~ ✏️ **Next.js 16.5.0** (décision de Jay : dernière version), React 19.3, Tailwind CSS 4, dossier `src/`, alias `@/*` | Dernière version stable | API changées depuis Next 15 (ex. `middleware.ts` renommé) : toujours lire `node_modules/next/dist/docs/` avant de coder |
| 3 | 2026-12-05 | Tailwind 4 : jetons de design dans `@theme` de `src/app/globals.css` (pas de `tailwind.config`), compilé par `@tailwindcss/turbopack` (plus de PostCSS) | Une seule source pour couleurs / rayons / police ; configuration par défaut de Next 16.5 | — |
| 4 | 2026-12-05 | CLI Supabase en **dépendance de dev** (`npx supabase`), config `supabase/config.jsonc` (format de la CLI 3.x) | Pas de Homebrew sur ce Mac ; versionnée avec le projet | — |
| 5 | 2026-12-05 | **Pas de Supabase local** (Docker absent) : on développe contre un projet Supabase cloud **de dev**, distinct de la prod | Plus simple à installer pour un débutant | Les essais touchent une vraie base distante ; une 2e base « prod » sera à créer avant l'ouverture |
| 6 | 2026-12-05 | Tests : **Vitest** (règles métier pures dans `src/lib/`) ; formatage **Prettier** (+ tri des classes Tailwind) | Outils standards de l'écosystème Next | Pas encore de tests de bout en bout (Playwright) : à décider plus tard |
| 7 | 2026-12-05 | **zod 4** (version courante) | Dernière version stable | Syntaxe légèrement différente de zod 3 dans certains exemples en ligne |
| 8 | 2026-12-05 | Configuration par défaut de `create-next-app` 16.5 gardée : Turbopack, **Cache Components** et **Partial Prefetching** activés (`next.config.ts`), ESLint 10 | Réglages recommandés de la version actuelle | Avec Cache Components, ce qui dépend de l'utilisateur connecté (cookies Supabase) doit être placé dans un `<Suspense>` : contrainte à respecter dès le jalon Auth |
