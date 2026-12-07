# Abaque — parcours décimal (07/12/2026)

**Statut : candidat non publiable en l'état.** Le professeur a indiqué que l'élève a terminé sa partie : la publication devient possible après recette complète, pas avant.

## Décisions pédagogiques
- Un seul app_key, `abaque-longueurs`. Deux parcours : entiers (inchangé), décimaux (violet).
- Accès après déblocage des records classiques ET autorisation professeur ; bouton invisible si non autorisé. Cinquième mode proposé : Tout débloquer, décimaux inclus, et conserver une ouverture progressive possible. Monsieur T joueur : accès intégral authentifié.
- Activités 1 et 2 inactives et grisées côté décimal. Activité 3 indépendante, modes 1/3/5 pages, Mort subite et 3 vies ; seuils Connect 75 % conservés. Unités d'énoncé km, m, cm, mm uniquement ; 7 colonnes dans l'aide. Décimaux en entrée et/ou résultat, quelques entiers ; précision progressive, longueur positive représentable à l'unité mm.
- +25 % de score proposé, appliqué au total cumulé après coût des aides ; même barème XP de l'activité 3, 4 coupes nouvelles avec compteur 0/4 (classique 0/6). Aucun reset ni recrédit des acquis classiques lors de la bascule.

## Préparation
- Source autonome PR #9 (draft), dernier candidat vérifié ed4112208d7d00389b7643a3c3295e0f53ae52c2, CI 47806362779 SUCCESS. Calcul exact en mm, chaîne virgule, clavier/pavé, interface, stockage séparé, test Chromium. L'autonome et Connect ont des barèmes natifs distincts ; ne pas les écraser.
- Connect branche feat/abaque-parcours-decimal-20261207 : module de calcul, contrat preuve V6 (V1–V5 inchangées), tests Node, raccord candidat de l'interface et du bridge. Pas de fusion. Vérifier la synchro du manifeste de source avant publication.
- Supabase production consulté en lecture seule : droits de classes à 4 modes, contraintes de jalons, RPC record V1 et snapshot V1 toujours limitées à 204 XP (40 activités 1/2, 164 activité 3). V6 n'est pas acceptée par le SQL LIVE. Aucun SQL, Edge, catalogue, donnée ou permission de production modifié.

## Points bloquants / prochaine action
1. Ajouter permission décimale fermée par défaut, cinquième mode, UI professeur (y compris HUB), API et RPC. Conserver les quatre anciens modes et les réglages de classes. Vérifier côté serveur les prérequis, Monsieur T et les droits au lancement ET à la validation. Le client candidat doit accepter le nouveau mode et les nouveaux snapshots (bootstrap).
2. Étendre l'état existant avec `state.decimal`, sans réécrire les anciennes clés. Garder la révision/epoch et l'idempotence communes. V6 distincte, sauvegarde des preuves après coupure. Jalons `decimal:one:pass` etc. : extension explicite des contraintes et du calcul des droits (164 XP additionnels, maximum de base 368), snapshots remaining séparés, prise en compte du rejeu et des archives. Trophées `abaque:decimal:gold` / `abaque:decimal:sudden-*` ; catalogue, HUB et UI de récompenses à adapter. Déterminer le périmètre des resets avec le professeur, ne jamais effacer les acquis historiques. 
3. Projection certifiée : différencier le mode classique/décimal et préserver consentements, scores et autres apps ; ne pas publier de record décimal tant que cette chaîne n'est pas validée. Adapter les statistiques professeur et le HUD de XP.
4. Recette CI : tous les anciens tests, tests V6 serveur et PostgreSQL isolé, vrais profils fictifs Auth, parcours classique/décimal, verrous, rejet d'une preuve V6 non autorisée, changement de mode, deux onglets, F5, coupure, XP uniques, trophées et records, reset ciblé, projection, petits écrans et autonome sans Connect. Vérifier les tests de l'interface candidate (pas encore certifiés). 
5. Après recette verte et autorisation appropriée : migration additive + Edge compatible V1–V6, puis Pages de l'autonome et Connect, empreintes des fichiers réellement servis, contrôle LIVE sans données réelles. Aucun changement de visibilité par classe sans choix du professeur.

**Ne pas fusionner la PR en l'état.** La fin de la partie de l'élève retire le blocage de calendrier, pas les blocages techniques.
