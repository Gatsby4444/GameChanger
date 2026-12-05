# Argent, quantités et calculs exacts — les règles

*Rassemblées le 2026-12-05 à partir de Zeus (budget), Ducky, LightPoker (moteur de
poker) et 3bodyquant (trading). À appliquer dès qu'un projet manipule de l'argent,
des points, des stocks ou des résultats qui doivent être justes au centime.*

1. **Un montant est un ENTIER dans la plus petite unité** (centimes, satoshis),
   jamais un nombre à virgule. `0.1 + 0.2 ≠ 0.3` en virgule flottante : sur des mois,
   l'erreur s'accumule et le solde finit faux de quelques centimes sans que rien ne le
   signale. Conversion en euros **uniquement à l'affichage**. En base : `bigint`.
   (Les calculs statistiques peuvent utiliser des flottants ; la comptabilité,
   jamais.)
2. **Le solde et le « disponible » sont des vues DÉRIVÉES, jamais des faits
   stockés.** On stocke les transactions (et les relevés de solde de la banque) ; on
   calcule tout le reste. Un solde stocké à côté des transactions, c'est deux chemins
   vers la même donnée — un jour ils ne diront pas la même chose.
3. **Réel, prévu, simulé : trois objets distincts.**
   - **réel** : ce qui a eu lieu ;
   - **prévu** : ce qui va revenir — une **règle de récurrence**, pas une liste de
     lignes pré-générées ;
   - **simulé** : un « et si » qui n'existe que le temps de la simulation et ne touche
     **jamais** aux deux autres.
4. **Une transaction réelle ne se supprime pas en silence.** Correction =
   modification tracée ou annulation explicite. On doit toujours pouvoir expliquer
   comment on est arrivé à un chiffre.
5. **Chaque chiffre affiché doit pouvoir se déplier.** « Il te reste 412 € » =
   solde 1 230 € − loyer 650 € − … Un chiffre qu'on ne peut pas décomposer est un
   chiffre auquel on ne peut pas faire confiance.
6. **Les calculs d'argent ont des tests à dates fixées** : fin de mois, mois de 28
   jours, prélèvement le 31, année bissextile.
7. **Les données financières réelles ne servent jamais de données de test.**
8. **Un moteur de règles est une bibliothèque PURE** : aucune entrée/sortie, aucun
   réseau, aucune source d'entropie (la graine du hasard est injectée). C'est ce qui
   le rend testable, rejouable et comparable à une référence (oracle différentiel).
9. **Déterminisme** : mêmes données + même configuration = mêmes résultats, au bit
   près.
10. **Un seul moteur** pour la simulation et le réel (backtest et trading, partie
    d'essai et partie réelle) : deux moteurs = deux comportements, et la simulation
    finit par mentir.

## Si le projet fait de la prédiction ou du trading

- **Aucune fuite du futur** : une décision prise à l'instant T ne voit que ce qui
  était connu à T — garanti par la structure du code, pas par la vigilance.
- **Frais, spread et glissement toujours modélisés** : un résultat sans coûts n'est
  pas un résultat.
- **Données de validation verrouillées** : une période mise de côté, jamais utilisée
  pour concevoir ou régler.
- **Le risque a un droit de veto**, et le coupe-circuit ne dépend d'aucun autre
  composant.
- **L'IA ne passe pas d'ordre** : elle propose, explique ; les décisions viennent de
  règles mesurées.
- **Aucun passage à l'argent réel sans validation explicite de Jay.**
- Un résultat flatteur et faux est pire que pas de résultat : on met de l'argent
  dessus.
