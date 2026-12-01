# Abaque — activité 3, 1 décembre 2026

Décision professeur : aides indépendantes, abaque à gauche et virgule à droite, aide gratuite affichée dès le départ. Seule une aide payante empêche une coupe et réduit les XP selon la règle existante. Barème scolaire de points inchangé : 1 page les deux gratuites, 3 pages abaque gratuit et virgule −1, 5 pages abaque −1 et virgule −2. Modes records et seuils 75 % inchangés. Pas de coloration des unités dans l’abaque fixe ; marque de virgule mobile épaisse et repère initial semi-transparent, sans déformation de la grille. Les petites flèches restent ; les grandes flèches restent désactivées.

Preuves V5 : V1–V4 acceptées et jugées selon leur règle historique, aucun score ou trophée passé recalculé. V5 distingue gratuit/payant pour assisted, cleanPerfect et cleanRecord. SQL ajoute uniquement V5 aux filtres de la RPC active ; le rejeu XP du 30/11 est préservé. Source autonome : [PR #3](https://github.com/Mr-Tat/abaque-m-1/pull/3), barème autonome conservé.

Tests : Node, PostgreSQL isolé (XP et coupes), Chromium (aides, confirmations, couleurs, repères). Publication et recette à vérifier.

## Livraison
- Connect : PR #368 fusionnée (`8eea379eb2f69973abc913a6f14a7c73a1abf767`), [Pages réussi](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46603377460), [régression Node](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46603379143), [Chromium](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46603038722), [PostgreSQL](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46603038873) réussis. SQL production `20261201080205`, Edge v15 active avec JWT, fonction de rejeu préservée et RPC inaccessible à authenticated. Aucun reset ou changement de visibilité.
- Source autonome PR #3 fusionnée (`cb36dcbe48df5f52a702f36284b87f7f83e67f4a`), [CI autonome réussie](https://github.com/Mr-Tat/abaque-m-1/actions/runs/46603268379). Barèmes spécifiques autonomes préservés ; manifeste historique de la copie Connect conservé, SHA source de cette correction tracé ici.
- Recette Auth réelle locale : 4 échecs identiques à la [recette précédente du 30/11](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46406070250) : trois attentes de connexion et une assertion professeur obsolète (14/160). Recette Auth publique non exécutée. Ne pas déclarer la recette complète verte ; prochain chantier = actualiser le banc Auth isolé (PR #347) et vérifier en navigateur authentifié fictif.

## Retouches visuelles du 01/12/2026
- Activité 3 : suppression du soulignement des unités de l’énoncé, police agrandie, abaque élargi (324 px sur ordinateur, jusqu’à 340 px sur écran étroit), repères de virgule conservés.
- Activité 2 : unités de l’énoncé agrandies, flèche SVG de 34 × 20 px, réduction sur téléphone. Aucun changement de calcul, barème, preuve, XP, droits ni données élèves. Source autonome : PR [#4](https://github.com/Mr-Tat/abaque-m-1/pull/4). Tests Chromium ciblés de 320 à 1440 px, avec contrôle du pavé numérique. Publication à vérifier.

- Livraison des retouches : source autonome PR #4 fusionnée (`11e5d28d16ad732772aba68af604a2a5fa1b5267`), [tests réussis](https://github.com/Mr-Tat/abaque-m-1/actions/runs/46604694972), Pages réussi. Connect PR #369 fusionnée (`0d6acf46f738127ed98b5440bd06686d55f6af9b`), [Chromium et Node réussis](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46604853589), [Pages en cours au dernier contrôle](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46605194708). Recette Auth publique non exécutée. Supabase et les autres apps inchangés.
