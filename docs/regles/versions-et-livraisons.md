# Versions et livraisons — les règles

*Rassemblées le 2026-12-05 à partir de ROSE (versions, CHANGELOG), WeShape
(« une release GitHub à chaque correction ») et des pièges Android payés sur
NeoVibe.*

## Le numéro de version

- **Une seule source** pour le numéro (ex. `package.json`, `pubspec.yaml`,
  `[workspace.package] version` de `Cargo.toml`). Tout le reste le **lit** ou le
  **déduit** : le numéro ne s'écrit jamais à la main à deux endroits.
- **Mobile Android** : le `versionCode` est **déduit** du numéro
  (`MAJEUR*10000 + MINEUR*100 + CORRECTIF`), toujours croissant. Sinon : « Impossible
  de rétrograder » (erreur -25) sur une version pourtant plus récente.
- **Numérotation** (choix de Jay sur ROSE) : on commence à `0.0.1`, on incrémente le
  dernier chiffre à chaque livraison (`0.0.9` → `0.1.0`) ; le `1.0.0` est gardé pour
  la publication sur le store.
- Le serveur expose sa version (ex. sur `/health`).

## Chaque livraison

1. Version montée.
2. Entrée dans `CHANGELOG.md` (la plus récente en haut) — format ci-dessous.
3. Commit, push, tag `vX.Y.Z` poussé.
4. La CI construit et publie (GitHub Release dont le texte **reprend l'entrée du
   CHANGELOG**, avec les fichiers à installer).
5. Le rapport de session cite la version produite.

Une fois un travail vérifié, **aller jusqu'au bout sans redemander** (monter la
version, commit, push, tag) — si Jay l'a demandé pour le projet (« la chaîne de test
= une release à chaque correction »).

## Format d'une entrée de `CHANGELOG.md`

```markdown
## vX.Y.Z — AAAA-MM-JJ

### Ce qui change pour toi
- <vu de l'utilisateur, en français de tous les jours, sans nom de fichier>

### À vérifier sur le téléphone / dans le navigateur
- <ce que les tests ne peuvent pas prouver et que Jay doit regarder>

### Technique
- <modules touchés, migrations (avec leur numéro), changements d'API / de routes>

### Points d'attention
- <ce qui casse la compatibilité : données à resynchroniser, réglage perdu,
  ancienne app incompatible avec le nouveau serveur>
```

## Base de données

- **Une migration ne se modifie jamais après avoir été livrée** : on en écrit une
  nouvelle.
- Les migrations sont de l'**historique**, pas la vérité : l'état réel se lit en base.

## Android : signature et installation

- **Une seule clé de signature**, créée une fois au début, gardée **hors du dépôt**
  (et sauvegardée ailleurs : la perdre rend impossible toute mise à jour de l'app
  installée), utilisée par la CI pour **tous** les APK destinés au téléphone. Sinon :
  « Application non installée » sans explication.
- Vérifier sur **l'artefact publié**, pas sur le build local : `apksigner verify
  --print-certs`, `aapt dump badging` (version, versionCode).
- Exemple de chaîne (WeShape, Flutter) :
  1. `version:` du `pubspec.yaml` : patch + build (`1.0.1+2` → `1.0.2+3`) ;
  2. `flutter build apk --release --split-per-abi --dart-define-from-file=.secrets/xxx.json`,
     puis la même sans `--split-per-abi` (APK universel) ;
  3. commit, push ;
  4. `gh release create vX.Y.Z` avec les APK et des notes qui disent **quoi tester**.
- Avant de pousser une livraison Android : lancer le lint de release en local
  (`./gradlew lintVitalRelease`) — `assembleDebug` ne le lance pas.
- `gradlew` copié sous Windows n'est pas exécutable sur la CI :
  `git update-index --chmod=+x android/gradlew`.

## CI

- Tests + build à chaque push sur `main` ; release publiée à chaque tag `v*`.
- **Chaque jalon laisse un build qui passe** (la CI le prouve), même si Jay ne teste
  que la version complète.
- Mettre à jour les outils locaux avant une livraison (`rustup update`, etc.) : la CI
  prend souvent la version stable la plus récente, qui apporte de nouvelles règles
  d'analyse. Une règle nouvelle se corrige, elle ne se désactive pas.
