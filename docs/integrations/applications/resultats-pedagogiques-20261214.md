# Résultats pédagogiques — décision professeur du 14/12/2026

Statut : cadrage validé, implémentation et recette à faire. Sauvegardes GitHub dans les trois dépôts : `backup/avant-resultats-pedagogiques-20261214`. Ne pas restaurer les données élèves pour revenir à l'ancienne interface.

## Contrat
- Sept applications internes ; liens externes hors périmètre. Guidé collectif non noté.
- Une question évaluée une seule fois : première réponse erronée reste erronée même corrigée. Non réalisée distincte. Aides facultatives gratuites ou payantes comptées par combinaison exclusive ; support imposé et correction non assimilés à une aide facultative. Historique inconnu distinct de sans aide.
- Relevé compact par exercice, lié à la preuve existante, idempotent, envoi groupé, reprise hors ligne autorisée selon contrat commun. Aucun appel par question. Aucun changement de barème, XP, trophée, verrou, projection ou consentement.
- Vue professeur : moyenne des proportions individuelles à périmètre comparable, barre classe, barres élèves, tri alphabétique par défaut, filtres activité/niveau/mode/période, dernier résultat, meilleur résultat et meilleur exercice entièrement sans aide, cinq derniers exercices en détail. Effectifs visibles. Compétences uniquement si disponibles facilement. Pas de courbes, temps, analyse complexe des erreurs, réponses saisies ou classement pédagogique.
- Avatar : Mes progrès, mêmes données, uniquement identité propre, trois catégories générales (seul, avec aide, erreur), détail par application. Aucun classement ni étiquette de difficulté.
- Profils indicatifs professeur : très bonne maîtrise, bonne maîtrise, réussite avec aide, à accompagner ; données insuffisantes distinctes. Seuils à définir après audit, pas de comparaison de niveaux incompatibles.

## Recette et publication
- Auditer les sept moteurs et les endpoints actuels, PR ouvertes et versions réellement déployées. Addition simple et Abaque : respecter sources autonomes.
- Backend additif, contrôle des droits classe/élève et validation des compteurs ; rollback interface et fonctions compatible avec données historiques et nouvelles. Relever versions Edge et migrations avant changement.
- Tester doublons, aide combinée, correction, abandon, mort subite, ancien client, données inconnues, changement de compte, hors ligne, consentement NON, guidé collectif, isolation professeur/élève, non-régression XP/trophées. CI et recette authentifiée fictive distinctes. Aucun test sur données élèves réels.
- Ne pas déclarer publié sans preuve Pages, Edge/SQL et tests. Mettre à jour fiches et suivi.
