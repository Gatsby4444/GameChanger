# VBA

Réseau social éducatif assisté par IA : la classe partage ses notes, l'IA les fusionne
en un cours fidèle et sourcé, et on travaille ensemble grâce au mode focus partagé.

- Spécification V1 : `prompt-claude-code-VBA.md`
- Vision et niveau 2 : `docs/dossier-projet.md`
- Règles de développement : `CLAUDE.md` · Plan : `PLAN.md` · Choix techniques : `DECISIONS.md`

## Démarrer en local

Prérequis : Node 24 (`nvm use`), un projet Supabase de dev, une clé API Anthropic.

```sh
nvm use                 # Node 24 (fichier .nvmrc)
npm install
cp .env.example .env.local   # puis remplir les valeurs
npm run dev             # http://localhost:3000
```

Vérifier avant tout commit : `npm run check` (format, lint, types, tests, build).

> Le guide complet (création du projet Supabase, Google OAuth, migrations, bucket,
> déploiement Vercel pas à pas) sera écrit au jalon 9 du plan.
