# Calculs écrits mélangés — intégration Math’as Connect

**App_key permanent :** `melange-calculs-ecrits` · **Application Connect :** `apps/calculs-melanges/` · **Source historique conservée :** `Mr-Tat/Melange-calculs-ecrits-1` et `game-original-v6-archive.html`.

## Chantier du 5 décembre 2026 — PR #408

**Décisions du professeur :**
- Professeur : opérations (addition, soustraction, multiplication) imposables **par classe ou par élève**, indépendamment des multiplicateurs 2–9 et de l’aide des tables ; suppression/réversion héritée.
- Élève : minimum professeur verrouillé, autres options facultatives mémorisées jusqu’à changement de version de leur propre autorisation ; au moins une opération sélectionnée.
- HARD (entraînement, 3 vies, Mort subite) : **exactement les choix figés au départ**, y compris les multiplicateurs.
- XP : trois opérations = 100 %, deux = 50 %, une = 25 %, y compris HARD ; coefficients 3 vies / Mort subite, arrondis, compléments, maximum 690 et pas de crédit en Master inchangés.
- Trophées : maîtrise classique, Mort subite, HARD et score unique seulement sur des résultats à trois opérations validés ; ne pas perdre de trophées déjà enregistrés.
- Pas de nouvelle règle pédagogique de scores définie ; barème numérique officiel inchangé. Toute décision nouvelle sur la comparabilité des classements avec opérations réduites doit être isolée.
- Favicon Mélange approuvé : **aucun changement**. Visibilités de classe existantes inchangées.

**Fichiers modifiés :** `index.html`, `app.js`, `authorization-summary.mjs`, `apps/calculs-melanges/{game-original.html,index.html,native-bridge.js,completion-contract.mjs,connect-pilot.mjs,xp-model.mjs,source-manifest.json}`, `supabase/functions/connect-results/index.ts`, tests et migration `20261205131500_mixed_operation_locks_hard_selection.sql`.

**SQL :** nouvelle table privée `connect_mixed_operation_locks` (RLS, service_role uniquement) ; fonction `connect_mixed_record_v1` adaptée pour HARD à 1–3 opérations et validation serveur des nouvelles coupes déclarées par le moteur. Enregistrement de partie avec ticket atomique et même preuve de choix ; les anciens tickets sans multiplicateurs restent acceptés selon le contrat d’origine. Les tickets déjà créés conservent leurs sélections même si le professeur les modifie entre temps. Pas de modification des tables de Multiplication simple ni reset des acquis.

**Compatibilité du serveur LIVE :** la fenêtre déjà déployée jusqu’au **08/12/2026 12 h UTC** pour anciennes parties sans ticket doit rester bornée ; déployer **SQL puis Edge puis Pages** afin que les pages ouvertes/parties en attente restent compatibles.

## Contrôles de livraison — constat réel du 05/12/2026

- **GitHub :** [PR #408](https://github.com/Mr-Tat/Mathas-Connect/pull/408) fusionnée sur `main`, commit de fusion squash `041e17515ffec7c81b88a70db10908d62b325c9f`. Corrections de laboratoire ultérieures sans modification du moteur et de ses règles.
- **Intégrité Pages :** [pages build/deploy #47516511225](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/47516511225) réussi sur `041e1751`. [SHA-256 HTTP #47516512223](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/47516512223) : **18/18 fichiers identiques**, dont `apps/calculs-melanges/index.html` avec SHA-256 `3b357a3bf41f000a0eaaf7c21631d47b9a37b777b25be80f25fe48b8cee58ee6`. Le moteur et les scripts voisins n'ont pas fait l'objet chacun d'une comparaison SHA live.
- **SQL LIVE :** migration Supabase `20261205114639_mixed_operation_locks_hard_selection` appliquée et vérifiée : table présente, RLS activée, ancien verrou « HARD = 3 opérations » absent, validation des coupes présente.
- **Edge LIVE :** `connect-results` **v54 ACTIVE**, JWT vérifié, source déployée égale octet pour octet au fichier GitHub. Compatibilité ancien format bornée au 08/12/2026 12 h UTC.
- **Tests unitaires et moteur :** suite générale [#47516091690](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/47516091690) réussie ; laboratoire PostgreSQL jetable, exercices Chromium sur vrai moteur, niveaux et tailles d'écran réussis dans [#47516091659](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/47516091659). Le laboratoire [#47517674162](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/47517674162) a confirmé l'authentification JWT et les preuves Edge/PostgreSQL sur profils fictifs (XP à 7/14/28, idempotence, tickets, héritages classe/élève, Monsieur T joueur, F5/réseau/ACK et identité réaffectée), puis a échoué sur une attente UI au test de **file offline pleine à 100**. La [PR #409](https://github.com/Mr-Tat/Mathas-Connect/pull/409) aligne ce contrôle sur l'inertie effective du cadre de jeu et relance la CI ; son résultat complet reste à certifier.
- **Catégorie et classes :** catalogue `melange-calculs-ecrits` activable ; aucun preset de visibilité des classes réelles modifié. Multiplication simple conserve ses autorisations propres.
- **NON EXÉCUTÉ en conditions scolaires hébergées :** recette authentifiée de bout en bout avec comptes fictifs professeur/élève (autorisations classe/individu, coupure Internet puis ACK, consentement et projection). Les simulations et JWT/Edge locaux ne prouvent pas cette étape.
- **Point pédagogique conservé :** mêmes scores et classement officiels malgré HARD personnalisable ; ne modifier aucun barème/critère de classement sans nouvelle décision explicite.
- **États des classes :** aucun changement automatique de visibilité et aucune donnée pédagogique d'élève réel utilisée pour les tests.

## Correctif du 05/12 — trophée « Tout débloqué » et anciennes réparations de score

- [PR #410](https://github.com/Mr-Tat/Mathas-Connect/pull/410) fusionnée (`c7cb559fc99e429a997dce218cc85b7233560a29`) : le moteur n'attribue plus de nouveaux trophées de score à partir d'un record historique sans preuve des trois opérations, et le trophée d'or « Tout débloqué » exige maintenant les conditions de progression précédentes **et** une maîtrise classique certifiée à trois opérations à chacun des trois niveaux, ainsi que les HARD bronze certifiés à trois opérations des niveaux 1 et 2.
- Migration Supabase **`20261205120742_mixed_gold_full_operations_proof`** appliquée après validation réelle `BEGIN/ROLLBACK` : la fonction PostgreSQL autoritaire vérifie les mêmes preuves et conserve monotoniquement les trophées déjà acquis. Pas de changement d'XP, de scores ni de permissions ; Edge `connect-results` v54 inchangé.
- Suite générale sur le commit candidat #410 réussie ; contrôle du déploiement Pages final à distinguer du précédent #408.

**Retour arrière :** ciblé aux fichiers de Mélange, en gardant la table et les données de droits et en préservant les résultats/XP et les tickets déjà ouverts. Ne jamais restaurer globalement Supabase.

**Prochaine action :** terminer le laboratoire JWT/Edge fictif avec fenêtre legacy explicitement expirée, puis effectuer une recette hébergée avec comptes fictifs approuvés ; inspecter ensuite les éventuels problèmes de projection/comparabilité. Références de code et production déjà livrées ci-dessus.

## Reprise du 06/12 — laboratoire #409 (en attente de CI)

- [Run 47518615826](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/47518615826) : Node, SQL jetable/CAS, navigateur moteur, JWT/Edge (XP 7/14/28, héritages, identité, coupure et ACK) réussis. File pleine : jeu inerte, 100 preuves présentes, puis refus 403 à la vidange. Cause identifiée dans les tickets synthétiques : champ `multipliersSelectedAtStart` absent alors que la preuve native le contient. La stricte comparaison Edge est correcte et reste inchangée.
- Correction limitée au laboratoire : tickets reproduisant exactement le pool, contrôle d'identité des 100 preuves avant ACK, 100 reçus SQL après synchronisation, révision +100, déblocage cadre et corps, conservation de la preuve de l'ancien profil. Chargement de la migration #410 dans la base jetable uniquement. Nouvelle CI à vérifier avant fusion ; recette hébergée et projection de bout en bout restent NON EXÉCUTÉES.
- LIVE relu : Edge v54 JWT actif, deux migrations présentes ; les cinq espaces scolaires restent masqués. Aucune écriture Supabase ni modification du moteur, des scores, des classes ou du favicon.

- [Run 47671178866](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/47671178866) : suites générale/transversales, SQL jetable et moteur Chromium verts ; JWT/Edge repasse les contrôles d'identité, autorisations, XP et coupure. Nouvelle assertion de reçus avant vidange arrêtée par une erreur upstream sur la requête GET `.in` de 100 UUID. Correction suivante : requête bornée au profil fictif réaffecté, créé pour ce seul test, et comparaison exacte des 100 identifiants ; aucun assouplissement du contrat de synchronisation.
- Pages : [run 47518664159](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/47518664159) réussi sur `394daf47` comprenant #410 (le run 47518013576 a été annulé). Nouveau SHA-256 HTTP complet non exécuté : accès HTTP direct indisponible. Corps SQL `connect_mixed_record_v1` LIVE identique à la migration #410, source Edge identique.
- Écarts séparés de production détectés : badges HARD « Reste N XP » utilisent implicitement 3 opérations dans `official-ui.mjs` ; la projection LIVE compare au meilleur historique plutôt qu'au meilleur publié aujourd'hui et n'affiche pas l'ACK dans le bouton. Corriger après #409 dans un chantier ciblé sans modifier les points ni le classement historique, selon le contrat commun du 10/11. Recette hébergée non exécutée (classe TEST présente, pas de session fictive navigateur utilisable ici).

## Clôture du laboratoire #409 — 06/12

- Fusion `b81fdf751400e1ebabb8802799bc4abf8cc7683a` ; [CI 47671967353](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/47671967353) intégralement réussie : 818 tests Node, 0 échec, 1 skip ; moteur Chromium, SQL CAS, Auth/Edge/PostgreSQL ; 100 preuves et 100 reçus distincts, révision +100, déblocage, ancienne identité isolée ; jeux natifs 7 → 14 → 28 XP avec coupures et rejeu sans double crédit. Suites transversales vertes.

## Finalisation scolaire — candidat 06/12

- Badges HARD proportionnels aux opérations sélectionnées. Projection : même adaptateur de score certifié que les autres calculs écrits, Oui/Non après ACK sur meilleur du jour, reproposition depuis le menu, état envoyé après ACK ; historique et barème inchangés. SQL : distingue score du jour et historique ; capture de Mélange liée au ticket de lancement de la vraie classe, branche des autres jeux inchangée. Aucun changement de données, visibilité, favicon ou XP.
- Tests candidats : extension du laboratoire pour vraie projection Edge + SQL et résultat natif, refus puis Oui inférieur à l'historique, réouverture ; CI et migration LIVE à vérifier avant livraison. Recette authentifiée hébergée encore non exécutée.

- Premier run #411 [47686792016](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/47686792016) : Node, SQL antérieur, vrai moteur Chromium verts ; nouveau scénario projection arrêté par HTTP 503 du service local, avant dialogue. La migration candidate a passé BEGIN/ROLLBACK sur le schéma LIVE, y compris appel résumé sous `service_role` et contrôle des grants ; aucun déploiement. Correctif candidat suivant : diagnostic local ciblé, vérification SQL directe, lancement depuis le vrai HUB élève sur catalogue Edge local, deux inscriptions fictives, UI professeur des opérations et badges HARD, protection du sujet de projection après réaffectation. Le run addition multiple [47686791917](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/47686791917) a échoué à l'installation locale (rate-limit Docker et dépendance `xp-rights.mjs` absente), avant le jeu ; copie de cette dépendance dans son laboratoire uniquement. Contrôle agrégé LIVE : 0 divergence de classe entre tickets et journal Mélange. Pas de modification des données élèves.

- 07/12 : run 47687887436, Node et SQL verts ; catalogue Edge local 503 avant ouverture du HUB. Le cache de schéma PostgREST était démarré avant l'installation des RPC projection et de la FK catalogue. Déplacement de son démarrage après tout le DDL, vérification directe de la relation, du catalogue et du résumé certifié avant Chromium ; diagnostics ciblés du catalogue. Pas de changement de production.
