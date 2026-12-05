# Sécurité et données personnelles — les règles

*Rassemblées le 2026-12-05 à partir de ROSE (règle absolue), password-manager
(exigences crypto), PickpocketReport (RGPD et droit français), Zeus (argent),
Timewrap et NeoVibe.*

## Les secrets

- **Jamais de clé, token, mot de passe, identifiant bancaire en clair dans le dépôt.**
  `.env` (et `.secrets/`, keystores, `key.properties`) dans `.gitignore` ;
  `.env.example` documenté. Si un secret apparaît dans un diff, le signaler **avant**
  de committer.
- **Jamais de secret dans la conversation** : Jay le saisit lui-même (dans l'app ou
  dans le `.env` local). Claude ne demande pas de mot de passe, de jeton ni de clé
  API.
- **Une clé d'API d'un service payant (ex. Anthropic) vit au serveur**, dans une
  variable d'environnement, **jamais dans l'app livrée** (APK, bundle web).
- **Secrets de l'utilisateur sur l'appareil** (mot de passe d'un service tiers,
  jeton) : chiffrés avec le coffre du système (Android Keystore, iOS Keychain),
  déchiffrés en mémoire au moment de l'usage, **jamais envoyés à notre serveur**,
  jamais écrits en clair, jamais journalisés, **exclus des sauvegardes** du système.
- **Le meilleur moyen qu'un secret ne fuie pas** : qu'aucun type partagé avec le
  serveur ne puisse le contenir (supprimer la cause, pas ajouter un garde-fou).

## Les journaux

- **Un journal se relit en se demandant : pourrais-je le poster publiquement ?**
- Ni secret, ni contenu privé (mails, messages, documents), ni **adresse contenant un
  jeton** : une erreur réseau recopie souvent l'URL complète (`?sesskey=…`). **Une
  seule fonction** fabrique le détail de toute erreur réseau, en masquant l'URL, sur
  toute la chaîne des causes.
- Le serveur journalise l'usage **sans le contenu**.

## Les données

- **Aucune donnée réelle dans le dépôt** : fixtures anonymisées (noms, adresses,
  emplois du temps, mails, montants inventés).
- **Base de développement uniquement** depuis Claude Code (MCP, scripts) ; jamais de
  manipulation des données de production sans accord explicite.
- **Toute nouvelle table définit ses règles d'accès dès sa création** (RLS strict :
  un utilisateur ne voit que ses données).
- **Les droits viennent d'une source unique** (ex. une table `user_roles`), jamais
  d'une colonne recopiée à plusieurs endroits.
- **L'app ne se connecte jamais avec le rôle propriétaire de la base** (non soumis aux
  règles d'accès) — réservé aux migrations.

## Réseau

- TLS partout en production. Le HTTP en clair n'est autorisé que pour le serveur
  local en debug.
- Choisir consciemment le magasin de certificats racines : les vieux téléphones
  n'ont pas les racines récentes (ex. HARICA, utilisée par les universités
  européennes). Un magasin embarqué et mis à jour avec l'app plutôt que de
  désactiver une vérification. **Rien ne se désactive.**
- Limitation de débit sur les routes sensibles (connexion, envoi de code, IA).

## Authentification (côté serveur)

- Mots de passe hachés avec **Argon2id**.
- Jetons d'accès **courts** + jetons de rafraîchissement **révocables**.
- Option de verrouillage de l'app par biométrie si l'app contient des données
  sensibles.

## Cryptographie (si l'app chiffre elle-même)

- **Le module crypto est isolé** dans son propre module, avec des **tests unitaires** :
  chiffrement / déchiffrement, dérivation de clé, **non-réutilisation de nonce**.
- Jamais d'algorithme maison ; des bibliothèques reconnues.
- À la fin de chaque phase critique : **relecture de sécurité explicite** — pas de clé
  ni de mot de passe en clair dans les journaux, pas de stockage en clair, gestion
  correcte des erreurs de déchiffrement.

## RGPD et droit français (« privacy & legal by design »)

- Une **photo d'une personne identifiable** est une donnée personnelle ; associée à
  une accusation, elle devient particulièrement sensible.
- **Présomption d'innocence, diffamation, dénonciation calomnieuse, droit à l'image** :
  une fonctionnalité qui expose une personne nommée ou photographiée se discute et se
  documente **avant** tout développement (modération, floutage, contestation,
  suppression).
- **Risques d'usage** à prévoir dès la conception : fausses accusations,
  harcèlement, discrimination, vigilantisme.
- Pas de catégories sensibles collectées sans nécessité (santé, sexualité,
  politique, religion, finances).
- Prévoir dès le début : **effacer mes données**, exporter mes données, durée de
  conservation.

## Ce que le serveur ne peut pas vérifier

Le dire, toujours : une app modifiée peut mentir sur ce que le serveur ne voit pas
(position, origine d'une photo, taille du contexte envoyé à une IA). Le serveur
**borne** (taille, fréquence), il ne peut pas juger du contenu.

## Sous-agent

`gardien-securite` : « si je n'utilise pas l'app mais que j'envoie moi-même une
requête avec mon badge d'utilisateur connecté, qu'est-ce que je peux faire que
l'écran m'interdit ? »
