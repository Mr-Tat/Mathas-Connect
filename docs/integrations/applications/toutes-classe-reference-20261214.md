# Toutes : classe de référence — 14/12/2026

Décision professeur : Toutes regroupe toutes les applications activées. Les rubriques normales ont exactement le même moteur et les mêmes règles que les classes ; seules visibilité et valeurs de réglage diffèrent. Tests est la prépublication à l'intérieur de Toutes ; le Laboratoire reste l'expérimentation. Garder la classe TEST existante, les profils fictifs, le catalogue indépendant et les contrôles d'accès.

## Audit LIVE avant changement
- Supabase : six classes ; TEST porte trois profils fictifs, aucun inscrit aussi dans une autre classe. Les autorisations Milieu sont déjà indépendantes (TEST étape 2, cinq classes réelles étape 1). Aucun réglage à modifier.
- Catalogue : sept moteurs internes (deux additions, multiplication, soustraction, calculs mélangés, abaque, moitié), deux liens externes et diagnostic désactivé. Mélange est encore dans Tests bien que visible dans au moins une classe ; aucun changement automatique de visibilité ou de rubrique.
- HUB Toutes et connexion TEST déjà authentifiés. La Soustraction utilise encore un ancien lanceur Objectif record ; les deux additions utilisent dans TEST le contrat pilote classique uniquement alors que les classes ont le contrat scolaire étendu. Des exemptions TEST existent dans les fonctions d'émission multiplication/soustraction. Ne pas confondre l'identité TEST avec un droit à déverrouiller.
- Candidat : aiguillage commun, conservation du contexte HUB, même contrat additions et vérifications des droits ; tests comparatifs et migration nécessaires avant publication. Aucun résultat, réglage réel, ni rubrique changé.

## Implémentation candidate
- Lanceurs scolaires communs dans Toutes, y compris Tests ; l'ancien lanceur expérimental reste distinct au Laboratoire. Deux additions : même service scolaire, modes étendus, récupération des preuves classiques anciennes uniquement sur `proof_not_found` définitif, pas de repli lors d'un démarrage. Contrat pilote : nouvelles preuves uniquement pour rubrique Tests, reprises certifiées et acquittements historiques possibles ; aucun nouveau score natif non certifié en rubrique normale.
- Raccourcis professeur vers Autorisations et Résultats de Toutes, classe fictive explicitement nommée, confirmation pour ajout de profil/copie du lien. Retours HUB de calculs écrits préservant Monsieur T.
- SQL candidat dans `tests/postgres/toutes-reference-*-candidate.sql`, pas de migration LIVE : classe existante TEST admissible au contrat scolaire additions, retrait ciblé des exemptions de progression multiplication/soustraction. Les migrations officielles seront générées après validation et revue ; ne pas déployer le frontend avant le backend. Vérifier également l'absence de données partagées entre profils fictifs et classes réelles et tous les verrous, preuves en attente, guidage, projection et XP en CI et en recette hébergée. Ne pas prétendre que la parité est validée avant ces contrôles.

## Reprise et contrôles complémentaires — 14/12
- Accès GitHub et Supabase production confirmés. Head initial 807d6832 : 36 workflows réussis. Aucun changement LIVE effectué pendant cet audit.
- 9ae54246 : catalogue exhaustif accessible à l'élève fictif authentifié indépendamment de la session professeur, contrôle serveur appareil approuvé + inscription TEST + profil actif ; administration toujours réservée au professeur, retour de connexion vers Toutes. Nouveaux tests navigateur et contrat.
- Audit LIVE : les 3 élèves fictifs sont isolés des classes réelles et figurent déjà dans les anciennes listes Abaque et Milieu. Abaque TEST possède encore pilot_only=true ; Milieu TEST possède preset_slug=NULL et une liste additionnelle. Candidats SQL et tests ajoutés pour retirer uniquement ces restrictions techniques dans TEST, conserver les plafonds et toutes les données ainsi que les protections des autres classes. Aucun nouveau droit de visibilité réel.
- Calculs mélangés : rubrique Tests mais visible dans exactement un preset réel ; à décider par le professeur, inchangé.
- Déploiement interdit avant tests et revue ; vérifier aussi les anciennes preuves, la recette hébergée et les fichiers effectivement servis.

- Soustraction : retrait du dernier contournement de désactivation globale réservé à TEST dans l’Edge scolaire ; test de refus en accès direct sur les deux classes. La visibilité des cartes réelles reste inchangée.
