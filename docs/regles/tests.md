# Tests — les règles

*Rassemblées le 2026-12-05 à partir de ROSE, Timewrap, Zeus, LightPoker et NeoVibe.*

## Les principes

1. **Toute correction de bug a un test qui la reproduit** : il échoue avant la
   correction, passe après, et reste dans la suite. C'est aussi la façon de
   « reproduire avant de corriger » (règle d'architecture n° 7).
2. **Toute règle métier a son test**, au plus près de l'endroit où elle vit (le
   cœur, le serveur) — pas à travers l'écran.
3. **Le temps est passé en paramètre**, donc **les tests fixent l'instant** : fin de
   mois, mois de 28 jours, 29 février, prélèvement le 31, minuit pile, changement
   d'heure, fuseau différent du serveur.
4. **Un test qui compte** là où le défaut ne se voit qu'en comptant : nombre de
   requêtes réseau, de lectures disque, de reconstructions d'écran, de
   notifications. *(NeoVibe : « un pseudo qui change ne recalcule rien ».)*
5. **Les services externes se testent contre de VRAIES réponses**, capturées une
   fois puis anonymisées en fixtures — jamais d'après leur documentation seule.
   *(ROSE : un service renvoyait les identifiants en texte `"4"` et non en nombre
   `4` ; le code sautait tout en silence. La doc ne le disait pas.)*
6. **Un essai exerce le même code que le vrai chemin**, pas un raccourci. Un essai
   qui « compte les éléments » sans lire leur contenu ne prouve rien.
7. **Une écriture qui ne vise aucune ligne passe pour « acceptée »** sans rien
   tester : viser une ligne qui existe, et compter les lignes touchées.
8. **Les refus se testent autant que les succès** : non connecté, mauvais rôle, hors
   quota, jeton expiré, abonnement absent, donnée d'un autre utilisateur.
9. **Ce qui est appelé au lancement de l'app** se teste avec un délai maximal : un
   blocage (verrou tenu deux fois, attente réseau sur le fil principal) donne un
   écran noir sans message.
10. **Jamais de données réelles** comme données de test (ni financières, ni
    personnelles) : on invente des jeux de données réalistes.
11. **Déterminisme** : mêmes données + même configuration = mêmes résultats. Le
    hasard est injecté (une graine), jamais lu en douce.
12. **En cas d'échec d'une simulation** (serveur simulé qui répond 404…), afficher ce
    qu'il a réellement reçu au lieu de deviner.

## Les outils qui ont fait leurs preuves

| Besoin | Outil |
|---|---|
| Serveur HTTP simulé | `wiremock` (Rust), `msw` (JS/TS), `nock` |
| Serveur mail IMAP + SMTP de test | GreenMail (Docker) |
| Base de données de test | PostgreSQL dans Docker, jamais la base réelle |
| Interface web de bout en bout | Playwright (`npm run e2e`) |
| Comparaison avec une référence | un **oracle différentiel** : on rejoue les mêmes entrées dans une implémentation de référence et on compare (LightPoker contre `pokerkit`) |
| Grand nombre de cas | fuzzing / tests par propriétés (`proptest`, `fast-check`) |
| Contrastes de couleurs | un test qui lit la palette depuis le thème ; `outils/contraste.py` |

## Ce que les tests ne voient pas

- Ce qui dépend de l'appareil réel (tâches de fond tuées par le constructeur,
  notifications en retard, Bluetooth, caméra) : **ne jamais conclure qu'une
  fonction de fond marche sans l'avoir vue tourner sur l'appareil de test**, écran
  éteint.
- C'est la liste **« à vérifier à la main »** de chaque livraison.
