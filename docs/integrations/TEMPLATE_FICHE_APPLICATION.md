# Fiche vivante d'application — [JEU] / [app_key]

> **Copier une fois** vers `docs/integrations/applications/<app-key>.md` puis tenir **cette même fiche** à jour entre conversations. Ne pas créer plusieurs comptes rendus parallèles. Lire au besoin la [synthèse](https://github.com/Mr-Tat/Mathas-Connect/blob/main/docs/integrations/00_DEMARRER_ICI.md), la [procédure](https://github.com/Mr-Tat/Mathas-Connect/blob/main/docs/integrations/README.md) et le [modèle historique détaillé](https://github.com/Mr-Tat/Mathas-Connect/blob/main/docs/integrations/archives/TEMPLATE_FICHE_APPLICATION_DETAILLE_20261109.md). **Liens GitHub absolus volontaires** : ils restent corrects aussi bien dans ce modèle que dans sa copie sous `applications/`. Pour le travail non fusionné, lire **la branche de la PR active**.

**État :** AUDIT / ARBITRAGE / CODE / CI / PAGES / EDGE-SQL / RECETTE / OUVERT / EN ATTENTE · **Date de vérification :** …  
**Références :** `app_key` … · dépôt/moteur source + commit/empreinte … · `main` SHA … · branche/PR … · classes visées … · source des décisions …

## 1. Audit de l'application (faits, pas suppositions)

- **Objectif pédagogique** et unité de réussite : …
- **Modes/méthodes/niveaux, aides, verrous, fin de partie, abandon/reprise** : …
- **Capacités possibles** XP / trophées / score / projection / réglages : applicables, absentes ou à décider ; **pas de droits fictifs**.
- **État des accès et du serveur** : code REPO vérifié … ; SQL/Edge LIVE vérifié … ; Pages … ; PR concurrentes … ; **NON VÉRIFIÉ** pour le reste.

## 2. Verrou professeur — brainstorming AVANT les récompenses

**L'IA propose** avec exemples chiffrés, comparaisons et alternatives ; le professeur **décide séparément**. `[PROPOSÉ]` ≠ `[APPROUVÉ]`. Même un barème connu d'une autre app doit être discuté.

| Sujet | Proposition IA | Décision explicite du professeur + date / source | Statut |
| --- | --- | --- | --- |
| **XP** : exercices, seuils, paliers, plafonds, compléments, rejouabilité | … | … | EN ATTENTE / APPROUVÉ / SANS OBJET |
| **Trophées** : `trophy_key`, coupes, nombre visible, critères, persistance | … | … | EN ATTENTE / APPROUVÉ / SANS OBJET |
| **Scores** : pertinence, formule, coefficients, records/compatibilité/projection | … | … | EN ATTENTE / APPROUVÉ / SANS OBJET |

**Interdiction :** ne pas coder ou déployer les nouvelles règles XP/trophées/scores dont le statut n'est pas **APPROUVÉ** ou **SANS OBJET explicitement validé**. Les tâches techniques indépendantes peuvent avancer.

## 3. Contrat retenu, technique et tests

- **Règles approuvées** : liens/barème versionné ; exemples de cas limites et résultat attendu (premier gain, répétition, erreurs, reset) … ; `SANS OBJET` si absent.
- **Progression et déblocage professeur** : seuil de référence 80 %, seuil réellement atteignable et adapté au nombre de questions/barème, prérequis et modes d’ouverture partielle/normale validés … ; mode « Tout débloquer » intégral sans prérequis … ; tests sous/au seuil, ouverture partielle et intégrale, conditions de réussite et de récompense inchangées … ; SANS OBJET motivé si aucune progression.
- **Favicon local distinct — charte du 05/12/2026** : relever **fond dominant réel** (écran/valeur CSS …) et **accent de sélection réellement visible** (cases/boutons actifs, écran/valeur CSS …) ; fond favicon = première couleur, pictogramme = seconde (ajustement limité pour contraste si nécessaire) ; concept pédagogique à montrer en **formes simples, sans chiffres** (opération et structure du calcul posé, colonnes/flèche d’abaque…) … ; **mini M commun bleu clair fixe `#42B0D4`** (**trait 1 px à 16 px, 2 px à 32 px**) (dérivé du bleu intermédiaire du grand logo, **sans contour sombre**, sans pastille), même dessin/couleur/proportions en haut à gauche, sans pastille ; aperçu et jugement à 16/32 px sur fond clair/sombre … ; véritable URL d’onglet, lanceur partagé, redirections, favicon local et renouvellement du cache … ; validation visuelle professeur … ; **SANS OBJET pour les liens tiers**. Voir [charte favicons](applications/favicons-20261204.md).
- **Connect** : `app_key`, identité/session, limites serveur, preuve de fin + UUID/ACK et restauration, état/trophées permanents … .
- **Parcours** : HUB → jeu → score/XP/coupes → professeur → projection volontaire si existante ; interface et petits écrans … .
- **Monsieur T joueur — obligatoire** : capacité serveur et identité dédiées … ; inventaire exhaustif des exercices, difficultés et modes … ; accès immédiat depuis un profil sans acquis et avec verrous élèves actifs … ; client ET serveur … ; élève fictif toujours bloqué + URL falsifiée refusée … ; aucun crédit artificiel ni changement de catalogue … ; preuve / SHA / état … .
- **Tests** : contrat logique … ; Auth/Edge/SQL … ; Chromium vrai moteur … ; isolement autres apps … ; **démarrage mode libre/hors connexion Connect OBLIGATOIRE** (HUB + URL directe, classe présente/absente, SDK injoignable, jeu guidé et Classique réellement lancé, stockage local isolé, pas de XP Connect, `requireConnect=1` bloqué sans Auth), **recette Pages authentifiée fictive** … . Distinguer jeu sans compte et véritable mode avion sans réseau/cache. Pour chaque case : OK/ÉCHEC/NON EXÉCUTÉ/SANS OBJET, date, run et SHA.

## 4. Livraison et prochaine conversation

- **PR et commit** … ; **`main`** … ; **Pages servi** … ; **Edge/version et JWT** … ; **SQL/migration** … ; **catalogue et classes réellement ouverts** … . Distinguer **NON VÉRIFIÉ** de **SANS OBJET**.
- **Incidents / leçons** : symptôme … → cause vérifiée … → solution … → test/PR … → **raccourci pour le prochain jeu** … ; lien au [RETEX](https://github.com/Mr-Tat/Mathas-Connect/blob/main/docs/integrations/RETEX_OPERATIONNEL.md) si récurrent dans plusieurs apps.
- **Prochaine action exacte / blocage / autorisation nécessaire** : …
- **Passation** : 3–8 lignes de conclusion, avec liens, tests et statut ; mettre **une seule ligne** dans [l'index actif](https://github.com/Mr-Tat/Mathas-Connect/blob/main/docs/integrations/SUIVI_COURANT.md). Ne pas recopier ce fichier en entier dans la conversation suivante.

**Sécurité :** aucun secret, nom d'élève réel, export privé, reset global ou activation non autorisée.


**Exception de dernier recours (05/12/2026) :** si la lisibilité ou l'espace du pictogramme pédagogique l'exige, les deux jambes extérieures du mini M peuvent être raccourcies uniquement par le bas d'un pixel à 16 × 16 px (4 unités SVG sur viewBox 64, soit 2 px à 32 × 32). Le modèle complet reste préférable ; préserver le haut, la largeur, la position, la couleur, l'épaisseur des traits et le V central. Documenter et faire valider cette exception au cas par cas ; ne pas modifier les favicons existants sans demande.
