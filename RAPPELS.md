# Rappels — la mémoire longue de Jay

Ce que Jay a demandé de garder pour plus tard, et les limites ou dettes connues qui
attendent **une décision**. À relire en début de session ; à ressortir avant une mise
en production ou quand le chantier concerné revient.

- Ne rien supprimer sans validation explicite de Jay.
- Une entrée réglée se marque ✅ avec la date et la version.
- Ce qu'on sait déjà corriger ne va pas ici : ça se répare tout de suite.

| # | Date | Sujet | Détail | Statut |
|---|---|---|---|---|
| 1 | 2026-12-05 | Remplir la première partie de `CLAUDE.md` | Remplie et complétée avec les réponses de Jay ; reste le nom du dépôt GitHub (à demander au moment de le créer) | ✅ 2026-12-05 (sauf dépôt) |
| 2 | 2026-12-05 | Sous-agents | Tranché par Jay : aucun obligatoire, lancés manuellement seulement quand il le demande | ✅ 2026-12-05 |
| 3 | 2026-12-05 | Next.js 15 ou 16 | Tranché par Jay : toujours la dernière version. Passé en 16.5.0 ; les alertes PostCSS ont disparu | ✅ 2026-12-05 |
| 4 | 2026-12-05 | RGPD et mineurs — **à la fin du MVP** | Âge minimum décidé : 15 ans. À traiter **à la fin du MVP** (consigne de Jay) : contrôle de l'âge à l'inscription, mentions légales, politique de confidentialité, hébergement des photos de notes | ⏳ fin du MVP |
| 5 | 2026-12-05 | Base de production | On développe sur un projet Supabase de dev ; créer un projet séparé pour la production avant l'ouverture | ⏳ |
| 6 | 2026-12-05 | `npm audit` | Alertes faibles sur KaTeX (pollution de prototype, exploitable seulement si une autre faille existe déjà) — surveiller les mises à jour | ⏳ |
| 7 | 2026-12-05 | **Rejoindre une classe par la recherche, sans validation** | Conforme à la spec (§4.2.4) : tout élève inscrit qui trouve l'établissement peut entrer dans n'importe quelle classe et lire ses notes. Le code et le lien n'apportent donc pas de protection. Options : garder ; demander une validation par un admin ; ne montrer dans la recherche que le nombre de classes et exiger le code | ⏸ Jay, 2026-12-06 : à revoir dans les **finitions** |
| 8 | 2026-12-05 | **Fiche texte = +15 points tout de suite** | Une fiche texte (20 caractères minimum) est « lisible » sans passer par l'IA : quelqu'un peut taper n'importe quoi pour gagner des points. Options : garder ; plafonner les points de fiches par jour ; faire juger le texte par l'IA | ⏳ Jay, 2026-12-06 : à traiter dans le **chantier gamification** (après la messagerie) |
| 9 | 2026-12-05 | **Premier branchement sur les vrais services** | Dans l'ordre : (1) `verification.sql` sur la base de dev ; (2) essai de lecture sur 5 à 10 vraies photos de cahiers avec formules (hypothèse la plus fragile du produit) ; (3) parcours complet sur un Android et un iPhone ; (4) mesurer le coût IA d'une fiche, d'un cours, d'une question | ⏳ en cours : (1) ✅ 2026-12-05 sur GameChanger |
| 10 | 2026-12-05 | **Comptes de démo** | Le seed crée 4 comptes au mot de passe public (`demo-vba-2026`) : base de dev uniquement, jamais `--include-seed` en production | ⏳ à rappeler avant la mise en production |
| 11 | 2026-12-05 | **Confirmation d'email désactivée** (phase de test) | Le service d'email intégré de Supabase n'envoie que 2 emails par heure : avec la confirmation, 2 inscriptions par heure au plus. Désactivée pour les tests. Avant d'ouvrir à de vrais élèves : brancher un service d'envoi (ex. Resend) puis la réactiver (README §1.6) | ⏸ Jay, 2026-12-06 : pas nécessaire pour la démo ; **finitions** si le temps le permet, avec **Brevo** |
| 12 | 2026-12-05 | **Jetons transmis dans la conversation** | Le jeton Supabase donne accès à tout le compte (dont HappyLine et Kepler) ; le jeton Vercel à l'équipe « Hiro's projects » ; la clé Anthropic aussi a été collée dans la conversation (la remplacer sur console.anthropic.com puis dans `.env.local` et Vercel). Les révoquer et en recréer une fois le branchement terminé (supabase.com > Account > Access Tokens ; vercel.com > Account Settings > Tokens) | ⏳ dès que le site est en ligne |
| 13 | 2026-12-05 | **Dépôt GitHub public** | Le code, les règles de travail, les rapports et le mot de passe des comptes de démo sont lisibles par tous. Le site est ouvert à l'inscription : chacun peut poser 30 questions par jour à l'IA (coût Anthropic). Fixer une limite de dépense sur console.anthropic.com | ⏳ à surveiller |
