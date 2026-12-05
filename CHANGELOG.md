# Historique des versions

## v0.1.0 — 2026-12-05 (non publiée : en attente du branchement des services)

### Ce qui change pour toi
- Tout le site V1 est écrit : création de compte (email ou Google), rejoindre sa classe
  (lien, QR code, code, recherche) ou la créer, salons par matière, séances, dépôt de
  notes (photos, PDF, texte), lecture des fiches par l'IA, cours fusionné avec sources et
  divergences, questions à l'IA, mode focus partagé, points et badge « Top contributeur ».
- Rien n'est encore en ligne : il faut d'abord créer Supabase, la clé Anthropic et Vercel
  (guide pas à pas dans le README).

### À vérifier sur le téléphone / dans le navigateur
- Tout, une fois branché : aucun écran connecté n'a encore pu être ouvert sans base de
  données. Voir `RAPPELS.md` #9 pour l'ordre des essais.

### Technique
- Migrations `20261205120000` à `20261205120300` (schéma, droits RLS, règles métier,
  stockage et temps réel), seed de démo, `supabase/tests/verification.sql`.
- Next.js 16.5 (proxy, Cache Components), Supabase SSR, API Anthropic côté serveur.

### Points d'attention
- Les types de la base (`src/lib/supabase/database.types.ts`) ont été écrits à la main :
  à régénérer (`npm run db:types`) après le premier `db push`.
