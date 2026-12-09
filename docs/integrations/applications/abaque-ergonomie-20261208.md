# Abaque — ergonomie et progression, 08/12/2026

**Candidat en cours, non publiable.** Base : Connect main e5438eb8, source main 131d3c8f ; V6 décimale LIVE, Edge connect-abaque v16, migrations 20261208141225/20261208141230. Aucun changement de production. Les deux parcours partagent le rendu et le moteur de manipulation.

## Décisions du professeur
- Le bouton vert doit ouvrir les activités mais laisser la progression interne 1/3/5 pages puis records à 75 % ; exception Abaque uniquement, préserver Monsieur T joueur et droits de classe, y compris autorisation décimale. Vérifier également l'option incluant les décimaux.
- Boutons 1/3/5 pages proches de « C'est parti ! », distinction verrouillés, violet pour décimal.
- Aides de correction gratuites et sans récupération des points scolaires perdus. Ne pas polluer les flags de premier essai ni les preuves en attente.
- Les aides doivent être accessibles en 3 vies et Mort subite sur toute la série ; coût souhaité −1 chacune (deux aides −2). Conserver le progressif gratuit 1 page / abaque gratuit 3 pages proposé, base Connect 3 / Mort subite 6, à confirmer en cas de divergence avec la règle définitive ; bonus décimal +25 % cumulé conservé. Pas de soustraction des points déjà acquis.
- Indicateur individuel compact « N pts », jaune possible, vert acquis, rouge erreur ; gris en attente des records. La barre épaisse et la virgule doivent être manipulables facilement.

## Première tranche
- Source autonome [PR #10](https://github.com/Mr-Tat/abaque-m-1/pull/10), candidat 0bd08ffc ; Connect candidat 976e1a96. Les deux index ont les styles communs, le compteur lié au barème existant et la prise élargie de la virgule (32 px sur barre intérieure, 18 px en bord, case sélectionnée entière). Préserve les contrôles clavier et les zéros manuels. Les décimaux affichent le montant nominal avec le bonus, le score total reste arrondi selon le contrat actuel.
- Correction : affichage immédiat gratuit et utilisation sans modifier usedUnits/usedManip ni runUsedHelp au deuxième essai. Connect conserve zéro point en correction ; le moteur autonome a historiquement 6 points si corrigé, à revoir dans la tranche barème, pas de changement historique implicite.
- Tests Chromium ajoutés aux deux suites : prise de la barre, clavier, compteur et correction. CI à vérifier, tests décimaux spécifiques et 320/390 px à compléter. Le manifeste source de la production V6 reste historique jusqu'à validation et synchronisation complète du candidat.

## Blocages et suite
1. Examiner et modifier les validations client et serveur des verrous internes dans les deux parcours (règles d'accès, RPC V2, UI professeur/HUB, préserver teacherFree et anciennes preuves en attente). Mettre à jour les textes et documenter l'exception dans AGENTS/synthèse.
2. Nouveau contrat versionné compatible V1–V6 : le score record est actuellement compressé après les premières conversions en supposant l'absence d'aides ; autoriser des aides sans limite nécessite d'étendre les preuves agrégées et de vérifier coût, points et coupes côté serveur. Ne pas simplement supprimer les restrictions du client. Vérifier V7/V8 ou équivalent, SQL, Edge, client, files offline et historique ; pas de recalcul des scores acquis. Barème autonome distinct à réconcilier explicitement.
3. Vérifier les tests Chromium et Auth locale, preuves des deux parcours, toutes les aides et scores, 75 %, enseignant, clavier/souris/tactile, coupure, XP/coupes, projection et non-régression. Mettre à jour le manifeste exact, puis seulement publication et vérification LIVE. Recette authentifiée hébergée non exécutée.

## 09/12 — bouton de bascule
- Le bouton « Nombres décimaux » devient rouge (#c62835) et conserve sa taille ; le retour aux entiers reste turquoise. L'identité violette du parcours décimal et ses conditions d'accès sont inchangées.
- Confirmation professeur : les points s'affichent individuellement par conversion ; la version précédente les plaçait déjà dans chaque carte, aucune retouche de placement demandée à ce stade. L'affichage n'est pas encore LIVE.
- Source : 7d6f546b ; Connect : 5869909e avant cette note. Test navigateur de la couleur ajouté. CI précédente autonome verte (48094448265), Connect échecs de contrats statiques liés à la nouvelle condition de correction (48094456497, 48094456567, 48094456445) ; assertions adaptées à cette condition, non supprimées. Nouvelle CI à contrôler. Aucune fusion, migration ou publication.
