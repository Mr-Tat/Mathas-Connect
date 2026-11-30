# Rejeu XP commun — décision du 30/11/2026

**Nouveau parcours — règle commune (30/11/2026) :** par défaut le professeur autorise de regagner les XP des activités recommencées (option précochée, désactivable). Les XP historiques et trophées uniques restent acquis ; aucun double crédit au sein du même parcours, y compris après F5, rejeu d'un événement, changement de classe ou amélioration d'un droit partiel. Une nouvelle progression partielle ne réouvre les droits XP que des activités recommencées ; un simple reset de score ne réouvre aucun droit. Vérifier le serveur, les XP restants, les archives et la recette avec élèves fictifs pour chaque application actuelle et future.

- CE : mécanismes de bonus par parcours existants ; Mélange et La moitié : option cochée par défaut.
- Abaque : registre de référence des droits au départ, bonus limité au montant déjà acquis, acquisition des droits nouveaux sans double crédit. Portée activité 3 exclut build/moves ; crédits cumulés distincts du plafond 204 par parcours. Anciennes routes sans choix restent compatibles et ne recréditent pas silencieusement.
- Candidat SQL à tester avec PostgreSQL isolé ; Edge et Pages à publier ensemble après recette. Les 45 parcours du matin doivent être régularisés sans reset ; pas de rétrocrédit des exercices déjà faits avant activation. Tests réels sur fictifs seulement.

- Audit complémentaire : CE, une demi-récompense historique ne rend pas le complément neuf rejouable ; Mélange, une fraction historique de 1/8 ne doit pas être assimilée à 1/4. SQL candidats dédiés et tests isolés. Aucun retrait rétroactif de XP acquis.

- Régularisation demandée : uniquement les parcours Abaque n°2 démarrés à l'instant du lancement groupé du matin, sans changement d'epoch, d'état, de crédits ou de trophées ; les droits correspondant aux preuves déjà faites ne sont pas recrédités rétroactivement. Script ciblé séparé, idempotent. Les profils de test et autres parcours ne sont pas concernés.
