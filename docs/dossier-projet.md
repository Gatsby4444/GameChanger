# VBA — Dossier projet (vision, niveau 1, niveau 2)

> Reprise du dossier « VBA — Réseau social éducatif assisté par IA » (décembre 2026).
> La spécification détaillée de la V1 est dans `prompt-claude-code-VBA.md` ; ce
> document garde la **vision** et le **niveau 2**, qui n'y figurent pas.
> Maquette (lien privé) : https://claude.ai/artifact/LmwDi6p8AkAuiLpw95UFDK

## 1. Le projet

VBA est un réseau social éducatif assisté par IA. Constat : quand on rate un cours, ni
un manuel ni ChatGPT ne peuvent redonner **le cours qui s'est réellement passé en
classe**, avec les remarques du prof et les exemples faits au tableau. Les seules
personnes qui l'ont, ce sont les autres élèves de la classe, chacun avec un morceau.

VBA réunit ces morceaux : toute la classe partage ses notes, l'IA les fusionne en un
cours fidèle, et on peut lui poser des questions sur ce cours précis. Autour, une
couche sociale pour se motiver : voir sa classe travailler en même temps que soi.

### Les problèmes visés

- **Contenu** : cours manqués (absences, grèves) ; écart entre le lycée et le
  post-bac ; inégalités d'accès à un enseignement poussé selon les lycées et les
  régions.
- **Apprentissage** : pas de méthode de travail ; cours difficiles à suivre ; lacunes
  qui s'accumulent.
- **Social et motivation** : pas entouré de gens qui ont les mêmes objectifs ; du mal
  à se motiver ; du mal à se réunir pour travailler.

**Positionnement** : le contenu réel de ta classe, enrichi par l'IA, et le social au
même endroit. Ce qui le distingue de Studocu (partage de documents génériques), de
Discord ou Notion (outils vides à organiser soi-même), de Kartable (contenu
générique) et des apps de focus type Forest (pas de contenu).

## 2. Niveau 1 : le cœur du produit (V1)

Deux blocs (+ gamification) — détail complet dans `prompt-claude-code-VBA.md` :

- **A. Notes de classe partagées et cours IA** : groupes de classe rejoints en un
  geste ; salons par matière ; fiches rangées par séance ; transcription IA ; cours IA
  automatique dès 3 fiches ; divergences signalées ; sources visibles ; chat IA sur le
  cours.
- **B. Mode focus partagé** : chrono, statut « En focus », visible selon le rayon de
  partage ; plus d'1 min hors de la page → hors ligne ; liste « En train de bosser » ;
  total de la classe. Assumé : ça mesure « la page est ouverte », pas « l'élève
  travaille » — outil de motivation, pas de contrôle.
- **C. Gamification** : +15 par fiche lisible, +2 par merci reçu, +1 par 5 min de
  focus validées (plafond 60 pts / jour) ; badge « Top contributeur » (3 premiers du
  groupe sur 30 jours).

## 3. Niveau 2 : le social complet (à préciser — HORS PÉRIMÈTRE V1)

- **Groupes au-delà de la classe**, organisés par objectif et par niveau. Exemple :
  un groupe « Préparation Polytechnique » pour des élèves qui visent la même école.
- **IA orientée objectif** : exercices et cours adaptés à l'école ou au concours
  visé, au niveau de chacun.
- **Transition conseillée** : d'abord des groupes inter-classes et inter-lycées sur
  le même chapitre ou le même programme (le niveau 1 étendu), ensuite des groupes par
  objectif.
- **À trancher** : comment mesurer le « même niveau » (déclaratif, résultats, tests
  de positionnement) ; d'où vient le contenu post-bac (étudiants du supérieur en
  mentors ?) ; système de contacts entre élèves.

## 4. Points techniques importants (dossier, §4)

- La clé API de l'IA ne sort jamais du serveur : tous les appels IA passent par des
  routes Next.js.
- Vercel ne garde pas de connexion temps réel ouverte : c'est Supabase Realtime qui
  gère le « qui est en ligne ».
- Mode focus : l'API Page Visibility détecte l'onglet caché ; statut « absent » envoyé
  immédiatement ; temps de focus validé côté serveur par heartbeats.
- **Point dur à tester tôt** : la lecture de l'écriture manuscrite et des formules
  par l'IA.
- Coûts IA maîtrisés : régénération d'un cours au plus toutes les 10 minutes, quota
  de questions par élève et par jour.

## 5. Pourquoi Next.js et pas React seul, ni un serveur séparé

Next.js, c'est React avec en plus le code serveur (indispensable pour cacher la clé de
l'IA), les routes par fichier et la session Supabase côté serveur. Pas de serveur
séparé : Supabase fait le backend, et le seul code serveur restant appelle l'IA. Pas
de VPS : VBA est totalement isolé de NeoVibe et se supprime en effaçant le projet
Vercel et le projet Supabase (créé dans une organisation séparée « VBA »).
