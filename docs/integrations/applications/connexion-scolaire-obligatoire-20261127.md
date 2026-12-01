# Connexion scolaire obligatoire — passation PR #366 (27/11/2026)

**Décision professeur (prioritaire sur les anciens tests / guides)** :
- HUB de classe (incluant TEST et Toutes) : identité et appareil approuvés, droits de classe avant ouverture ; aucun démarrage Connect ou repli « Jouer librement » si connexion échoue. Une préférence locale, un paramètre `libre=1`, un `joueur=prof` ou un cache ne sont jamais une autorisation serveur.
- Hors classe : moteur autonome sans compte, sans XP / coupes / projection Connect. Aucun HUB Partage à créer à ce stade.
- Coupure après un début scolaire autorisé : finir la partie, conserver les événements durables sous l'identité, classe, app, époque et eventId ; retransmettre en idempotence après retour réseau, sans célébration officielle avant ACK. Aucune nouvelle activité scolaire hors ligne.
- Vérifications réseau aux événements pertinents seulement (entrée HUB, lancement, changement d'activité contrôlée, fin certifiée, retour HUB), pas de polling ni de requête à chaque réponse.

## Dépôts et périmètre

PR : https://github.com/Mr-Tat/Mathas-Connect/pull/366
Branche : `school-connect-required-20261127` (ne pas confondre avec `main`).
Backend de production : Supabase Math'as Connect `awmhpfofacaglewammxt`.
Adaptateurs : HUB, multiplication, soustraction, addition multiple, calculs mélangés, Objectif record, abaque et milieu. Addition simple scolaire : route Objectif record dans les classes, mais dépôt autonome `CE-Addition-simple` séparé ; ne pas modifier sa source sans audit.

## Travail sur la PR

- La première série de commits imposait déjà `requireConnect` depuis les cartes scolaires et supprimait les principaux boutons de secours libre.
- Correctif complémentaire : une URL porteuse d'une classe reste scolaire malgré `libre=1` ou une ancienne préférence locale. Le HUB efface un profil affiché si la session ou la vérification serveur échoue.
- Abaque : nouveau démarrage d'activité, de série ou redémarrage complet de l'activité 2 précédé d'une actualisation ciblée des droits côté serveur ; si réseau absent, le nouveau lancement est refusé tandis que les pages de l'activité déjà engagée restent accessibles. Les verrous internes 75 % et les modes professeur existants sont conservés.
- Milieu : nouvelle activité uniquement avec `begin` certifié ; résultat achevé non confirmé relancé automatiquement à la reconnexion / réouverture ; archivage local isolé d'une preuve devenue incompatible avec une nouvelle époque, sans crédit artificiel.
- Tests navigateur `tests/ce-free-launch.browser.mjs` réorientés vers les parcours autonomes sans SDK **et** les refus scolaires sans authentification. Ne pas supprimer les parcours guidés / classiques.

## Reprise vérifiée du 27 novembre 2026 — branche de la PR #366

- Connecteurs **GitHub (lecture/écriture)** et **Supabase Connect (lecture SQL et inventaire Edge)** vérifiés réellement ; projet `awmhpfofacaglewammxt` en état `ACTIVE_HEALTHY`. Aucun élève réel, aucune écriture SQL, migration, fonction Edge déployée ou changement de classe pendant cette reprise.
- **Commits ajoutés sur la même branche :**
  - [`a21b0cb`](https://github.com/Mr-Tat/Mathas-Connect/commit/a21b0cb7297b60927944aaa95d1e0a4c5dfcb699) : 11 fichiers de tests réalignés sur les nouvelles versions et la suppression du repli scolaire ; objet `window` simulé pour le moteur Node du Milieu.
  - [`ab0d7f8`](https://github.com/Mr-Tat/Mathas-Connect/commit/ab0d7f868e00a4e32b0f408e1f9c8bd934f94c07) : scénarios Chromium Abaque « scolaire sans session refusé » / « autonome libre », et test de reprise automatique ACK du Milieu sans clic fictif à travers la fenêtre de consentement.
  - [`2dda2eb`](https://github.com/Mr-Tat/Mathas-Connect/commit/2dda2eb9565a05d55757d5f9bc6a2041f8ebe0ae) : course asynchrone du contrôle scolaire Abaque, fixture élève fictif du tableau professeur Addition multiple, suppression des anciens scénarios `#freeLaunch` scolaires dans le navigateur Milieu.
- **Échecs CI requalifiés :** les anciennes assertions exigeant `hub.js?v=20261127-milieu-hub-v2`, `eleve.mjs?v=20261110-daily-share-v1`, `bootstrap?v=20261116-guest-mode-v1` ou un bouton libre scolaire n'étaient plus compatibles avec les décisions du professeur. Les assertions ont été remplacées par des vérifications des versions *effectivement attendues* et des refus scolaires ; aucune suppression générale de tests.
- **Décision actualisée du professeur (27/11)** : Observation visible est légitime. Phase 1 peut être activée par le professeur. Aucun changement des presets de production ; le test doit respecter les choix dynamiques.
- **Limites restantes** : workflows GitHub encore à conclure sur le dernier SHA ; essais PostgreSQL/Chromium isolés distincts d'une vraie Auth ; aucun parcours hébergé complet avec deux profils fictifs approuvés et coupure/reconnexion ; revalidation systématique d'identité HUB lors d'un clic droit/nouvel onglet et files des divers calculs à recetter jusqu'au bout. Un lien externe n'est contrôlé qu'au niveau du HUB, pas dans le service tiers.
- **Livraison** : PR volontairement en brouillon, non fusionnée ; aucun nouveau déploiement Pages ni modification SQL/Edge. Ne pas proclamer « tout est vert » sur la base d'une CI antérieure.

## Contrôles et publication (à renseigner sur SHA final)

| Vérification | État | Justificatif ou limite |
| --- | --- | --- |
| Consultation fiches socles, AGENTS, démarrage, suivi et diff PR/main | OK | Comparaison GitHub, branche non fusionnée à la reprise |
| Accès GitHub et Supabase Connect | OK | Connecteurs vérifiés, aucune modification SQL ou de données d'élèves |
| Edge live connect-abaque, connect-milieu, connect-results | OK (inventaire) | Fonctions actives avec JWT ; inventaire ne vaut pas parcours authentifié |
| Validité syntaxique des scripts inline Abaque et Milieu | OK (statique) | Analyse sans exécution du moteur |
| Contrat de verrouillage serveur | PARTIEL | RPC abaque contient identité, époque, vérification `activity_locked`; vrai scénario joueur à recetter |
| Reprise automatique et files tous jeux | PARTIEL | Code abaque et milieu inspecté/corrigé ; autres files et risques de sessions à tester |
| CI de branche et Chromium de non-régression | PARTIEL | Les tests historiques incompatibles ont été corrigés ; ancienne assertion de visibilité obsolète, corrigée selon la décision du 27/11 ; contrôler le SHA final et les autres suites navigateur |
| Recette réelle professeur et élève **fictifs approuvés** avec coupure, reprise, autre appareil et 2 comptes | NON EXÉCUTÉ | Nécessaire avant publication aux classes |
| Fusion PR / Pages / vérification URL servie | NON EXÉCUTÉ | PR à garder en brouillon tant que portes bloquantes ouvertes |
| Nouvelle migration SQL / Edge | SANS OBJET à ce stade | Aucune modification backend dans cette branche |

## Prochaines actions / portes de livraison

1. Analyser chaque échec CI sur SHA actuel ; distinguer les tests historiques de mode libre scolaire devenus obsolètes et les vraies régressions (abaque, mélangés, projection, guidage, LAB).
2. Recetter les moteurs autonomes et scolaires, le cas réseau coupé pendant un exercice, la reprise après fermeture, la protection contre le compte A → B et les changements de parcours. Examiner les files des 4 calculs et de Mélange, sans accepter de crédit XP sur anciennes preuves locales non certifiées.
3. Tester les verrous classe du professeur en temps réel, notamment l'activité 2 abaque ; contrôler côté serveur les tentatives falsifiées, Monsieur T joueur authentifié et un élève fictif bloqué.
4. Une fois les vérifications satisfaisantes seulement : fusion contrôlée, Actions/Pages, URL réellement servie, déploiements Edge/SQL seulement si changés, puis recette hébergée. Ne jamais réinitialiser XP, coupes ni résultats réels.

**Risque** : une source autonome indépendante ou un ancien lanceur pointant hors du HUB Connect ne doit pas être réécrit automatiquement ; aucun résultat libre ne peut être importé à Connect. Aucune donnée élève réelle consultée, modifiée ou réinitialisée par cette PR.

## Reprise technique complémentaire du 27/11 — contrôles encore ouverts

- Corrections GitHub sur la branche PR #366 : `7bbda8e9` (bancs PostgreSQL Mélange, test navigateur Abaque, parcours de réinitialisation professeur), `fd2d1690` (diagnostic Chromium), `9353ff6a` (installation navigateur sans dépôt apt tiers cassé), `3a186f2c` (fixture Mélange conditionnée aux bancs qui possèdent ses tables), `83eac585` (verrou URL des cartes avant profil approuvé, y compris clic droit), `b52ec2b0` (réinitialisation individuelle : portée jamais changée silencieusement en classe), `e28bdcaa` (tests de visibilité librement réglable et d'URL scolaires).
- Cause des nouveaux échecs transversaux constatés et corrigés dans les tests : versions de script volontairement actualisées, entrées par les autorisations réellement affichées et anciennes assertions fixes « Abaque exclu Observation/Phase 1 » désormais interdites. Les corrections SQL ne visent **que la base fictive jetable** ; aucune donnée scolaire n'a été interrogée ou modifiée.
- Supabase LIVE : projet `awmhpfofacaglewammxt` **ACTIVE_HEALTHY**, 15 fonctions Edge, services protégés actifs avec contrôle JWT (connect-api v36, connect-results v52, connect-abaque v13, connect-milieu v6) et 102 migrations. Pas de nouvelle migration ni de publication Edge dans la PR.
- Abaque CSS : PR source #2 et Connect #365 fusionnées ; Pages `main` réussi sur `39d1e704`, workflow #45975842460. Cela **ne prouve pas** le rendu de la page en authentification réelle sur un navigateur hébergé.
- **Livraison : NON** tant que CI sur le SHA final et vraie recette Auth (professeur/élève fictifs approuvés, révocation, classe, reprise ACK et coupure réseau) ne sont pas validées. Garder la PR en brouillon, sans activation de classes ni résultat fictif attribué à un vrai élève.

## Reprise suivante — départs scolaires et visibilité (27/11/2026)

- CI `d09231e3` : **42/43**. Addition multiple Auth locale passée. Mélange : test essayant de cliquer une table obligatoire correctement désactivée. `10eb217f` vérifie actif + désactivé sans clic forcé ; l'étape suivante a révélé une image publique externe dans la recette professeur. La recette bloque désormais localement uniquement les images de trois origines publiques explicites ; API/scripts externes restent interdits.
- `8ffc99ee` : contrôle de connexion à chaque point d'entrée natif (normal/HARD), moteur autonome inchangé, scénarios coupure avant/après départ.
- `bacaa094` + `ce297360` : ticket serveur durable `connect_school_start_tickets` (migration `20261127131500_school_start_tickets.sql`), lié à UUID événement, élève, sujet Auth, classe, app, époque, mode, niveau, taille, opérations. Nouveau résultat `game-record-v2` vérifie le ticket avant RPC atomique existante ; même ID dans la file, même ACK idempotent. Un appel par lancement, aucun par frappe. Le ticket certifie le départ, non chaque calcul du journal navigateur.
- Visibilité : nouveau départ élève refusé si le professeur masque le jeu, même par URL directe ; partie déjà autorisée peut terminer/synchroniser. TEST conserve son accès isolé authentifié ; Monsieur T authentifié peut prévisualiser une app masquée. `4c8ec9a9` applique la même règle aux deux additions (normal et étendu). Ne pas toucher aux réglages réels. Vérifier la cohérence de cette prévisualisation sur les autres apps avant généralisation.
- **Blocage de publication :** `MIXED_REQUIRE_START_TICKET=false` est une transition, pas un état final sécurisé. Les nouveaux clients utilisent uniquement `game-record-v2` sans repli ; les anciennes pages et files légitimes n'ont pas de ticket. Ne jamais en fabriquer rétroactivement. Les tests Edge compilent aussi la variante stricte (refus ancienne route, ticket absent ou discordant). Avant livraison : décision de fenêtre de transition, migration additive, Edge compatible, Pages vérifiées, exigence stricte puis vérification anciennes URLs/caches/files. Tant que l'ancienne route reste ouverte, pas de garantie d'absence de contournement.
- **Blocage confirmé LIVE par métadonnées SQL :** les 7 RPC de fin scolaire des quatre calculs écrits rejettent encore `proof_expired` après 90 minutes en classique ou 8 heures en étendu. Distinguer expiration de l'émission/réutilisation de preuve et envoi d'une fin déjà autorisée. Préserver identité, révision/époque, réponses, droits et idempotence ; tester en PostgreSQL isolé (preuve expirée, collision, reset, révocation).
- **Méthode :** grouper les corrections indépendantes en un changement atomique de ref autant que possible ; tests ciblés pendant développement, CI complète sur le candidat final. Distinguer fixture, moteur, image décorative et service indisponible. Ne pas abaisser les assertions fonctionnelles ni remplacer Auth/Edge/SQL par des mocks.
- Aucune lecture de résultat réel, écriture de données, migration ou publication Edge/Pages effectuées en production. PR en brouillon. Contrôler les workflows sur le dernier SHA effectif, pas sur un SHA antérieur.

## Stabilisation — conservation des preuves et recette professeur

- CI sur a96161a3 : 41/43. Milieu : téléchargement apt Microsoft 403 pendant installation Chromium, pas un défaut pédagogique ; installation Chromium sans réinstaller les bibliothèques préinstallées du runner. Mélange : vraie recette Auth/Edge/SQL passe départ autorisé, refus hors ligne, masquage en cours, ACK durable et refus URL directe masquée. Échec suivant sur le sélecteur du tableau professeur, désormais dupliqué par le tableau flottant ; cibler le tableau principal sans supprimer les assertions.
- 66a60f4a + a8dfc49e : trois migrations additives préparées pour les sept RPC de fin des quatre calculs écrits. Suppression du seul refus fondé sur expiration lors de la fin d'une preuve déjà émise ; contrôles d'identité, classe, révision/époque, calculs, idempotence et privilèges conservés. Expiration des nouvelles émissions inchangée. Tests SQL sur preuves expirées depuis une semaine, collisions et reset. Conservation des résultats terminés côté navigateur, reprise des additions étendues par le serveur, récupération ACK perdu. Les tests restent à valider sur le SHA final.
- Avant publication : vérifier les versions des imports/cache ; valider CI et recette hébergée authentifiée ; planifier la fermeture de game-record historique du Mélange sans fabriquer de tickets rétroactifs. Ne pas fusionner ni déployer avant validation. Aucune donnée réelle modifiée, aucun changement LIVE effectué.


## Réconciliation du 01/12/2026 — candidat de fusion

- Parents du rapprochement : branche `bf104b00` et main `a55277fe` (#372). Les trois derniers fichiers communs et les fichiers exclusifs à main sont incorporés avec leurs blobs d'origine lorsque possible, y compris les migrations et fichiers de rejeu XP (aucune exécution SQL).
- Les PR #371–372 du tableau Applications compact sont combinées avec les classes dynamiques de la branche scolaire : colonnes calculées côté serveur, une commande Ordre commune, catégories indépendantes, défilement de secours si le nombre de classes change. Aucun réglage LIVE modifié.
- Candidat non publié : CI sur nouveau SHA, compatibilité SQL/Edge avec rejeu XP LIVE, transition des tickets Mélange et recette Auth fictive restent des portes de livraison. Ne pas rejouer les migrations LIVE du 30/11 et du 01/12.


### Reprise du 1er décembre — sécurisation de la transition Mélange

- Le candidat impose le ticket serveur pour toute nouvelle partie scolaire. Une fenêtre de compatibilité de l'ancien endpoint peut être explicitement configurée par une date UTC de fin (`CONNECT_MIXED_LEGACY_UNTIL`, ou constante de version `MIXED_LEGACY_RELEASE_UNTIL`), vide/invalide/expirée = strict. Pas de tolérance indéfinie.
- Hors fenêtre, une ancienne requête n'est admise que si le reçu exact existe déjà côté serveur (élève, événement, époque) : récupération de l'ACK idempotent sans XP supplémentaire.
- Un ancien événement sans reçu, refusé explicitement pour absence de ticket, reste archivé sur l'appareil dans le namespace du profil, avec avertissement visible ; il ne bloque plus les nouvelles parties. Aucun faux ACK. Les autres refus ne retirent pas l'événement de la file. Un échec de stockage laisse la file intacte.
- Cette mesure ne permet pas de prouver rétroactivement les parties jamais transmises. Prévoir une fenêtre annoncée et limitée (proposition : sept jours après publication effective), pour synchroniser les anciens appareils avant expiration. Ne pas dater la fenêtre avant la publication réelle.
- Banc Auth local Abaque : installation du rejeu XP et des preuves V5, assertions sur XP acquis et confirmation explicite du nouveau parcours sans rejeu. Aucun changement de données LIVE.
- Livraison : vérifier la CI du SHA final, les sept RPC de fin et les deux nouvelles tables/politiques scolaires, la compatibilité des fonctions Edge, la publication Pages et la recette scolaire réelle avant de déclarer la mise en service terminée. Aucun déploiement de production réalisé à ce stade.


## Publication coordonnée du 01/12/2026 — PR #366

- Candidat `d08f175baf13b402464d6d581c85658e1b72fd6c` : **42/42 workflows PR réussis**, y compris [Calculs mélangés](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46633122742). Main n'avait pas avancé depuis la réconciliation. Fusion réelle [`4b5cfa6`](https://github.com/Mr-Tat/Mathas-Connect/commit/4b5cfa6deab3ff9a789baf67e41cd4d79104e942), [PR #366](https://github.com/Mr-Tat/Mathas-Connect/pull/366) fermée et fusionnée.
- SQL LIVE avant publication Pages : cinq migrations appliquées avec succès, sous les versions d'historique effectivement générées par Supabase :
  - `20261201113347` — `20261127124500_school_dynamic_class_eligibility`
  - `20261201113349` — `20261127131500_school_start_tickets`
  - `20261201113350` — `20261127132000_school_additions_finish_retention`
  - `20261201113351` — `20261127132100_school_multiplication_finish_retention`
  - `20261201113353` — `20261127132200_school_subtraction_finish_retention`
  Les migrations rejeu XP et aides Abaque V5 déjà en production n'ont pas été rejouées. Vérification SQL post-installation : 7/7 RPC de fin modifiées avec ACL service_role seule ; RLS tickets active, anon/authenticated sans accès, service_role INSERT autorisé ; cinq classes scolaires éligibles hors TEST. Empreintes avant/après des entrées presets et connect_apps identiques. Aucun résultat réel lu, modifié ou réinitialisé ; aucun changement de visibilité.
- Edge LIVE avant Pages, sources du SHA candidat et dépendances complètes : connect-catalog v4 (JWT public inchangé), connect-objective-record-school v4, connect-multiplication-school v4, connect-soustraction-school v2, connect-guided-multiplication v6, connect-guided-written v2, connect-results v53 ; les six dernières conservent JWT requis. connect-api v36, connect-abaque v15, connect-milieu v6, connect-projection-v2 v13, connect-lab-catalog v5 inchangées.
- **Transition Mélange retenue dans le cadre du GO : jusqu'au 08/12/2026 12:00 UTC (13 h Belgique)**. Dans le seul bundle LIVE connect-results v53, la constante `MIXED_LEGACY_RELEASE_UNTIL='2026-12-08T12:00:00Z'` est fixée et `mixedLegacyUntil=MIXED_LEGACY_RELEASE_UNTIL` (pas de prolongation par variable d'environnement). Le code source générique du dépôt conserve son défaut strict et sa configuration de release. Source LIVE relue après déploiement. À échéance, l'ancien endpoint n'accepte plus de nouvelle preuve sans ticket, seulement l'ACK exact déjà existant ; les anciens événements refusés sont conservés localement. Pas de ticket rétroactif. Pendant cette fenêtre, ne pas annoncer un mode strict définitif pour l'ancien endpoint. Aucune action automatique supplémentaire nécessaire à expiration ; vérifier ensuite le statut réel et les anciens ACK.
- GitHub Pages [run 46637956186](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46637956186) **success** sur le SHA de fusion. Régression générale push, PostgreSQL multiplication, générateurs guidés et contrôles hébergés lecture seule Soustraction / cinq laboratoires réussis ; contrôles Abaque push à consulter sur ce SHA. Le contrôle complémentaire `school-connect-hosted-smoke.yml` compare les octets des fichiers frontaux modifiés et service workers/manifests présents aux URLs Pages, sans compte ni écriture. Consulter le résultat du run avant de déclarer ce contrôle OK.
- **NON EXÉCUTÉ :** recette hébergée avec professeur et élèves fictifs authentifiés et approuvés, coupure réelle, révocation, changement de compte, écran tactile physique. Le navigateur local existe mais le DNS externe est indisponible ; pas de compte fictif authentifié ni de navigateur distant interactif accessible ici. Les tests isolés Auth/Edge/PostgreSQL/Chromium et les tests Pages lecture seule sont des preuves distinctes. La publication autorisée par le GO est réalisée après CI verte et vérifications backend ; ne pas assimiler cela à la recette authentifiée.
- Règles des futures intégrations intégrées à AGENTS, synthèse commune, contrat et recette sur main. Prochaine action ciblée : consulter le contrôle exact Pages et les derniers runs push, effectuer la recette avec profils fictifs approuvés, synchroniser les anciens appareils Mélange avant le 08/12, confirmer le mode strict à expiration. Ne pas refaire les 42 workflows ni les cinq migrations.


### Vérifications post-publication — 01/12/2026

- **11/11 workflows push/dynamic réussis sur `4b5cfa6`**, y compris les quatre derniers contrôles Abaque et Pages ; aucune erreur.
- Les sept bundles Edge LIVE ont été relus et comparés **fichier par fichier** au dépôt : correspondance exacte pour six fonctions, et correspondance exacte pour connect-results v53 après application des deux lignes de configuration de transition documentées ci-dessus. Dépendances complètes et contrôles JWT conservés.
- **[Contrôle Pages exact 30/30](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46638415012) — réussi** : SHA-256 des 29 fichiers frontaux modifiés et du service worker Milieu, comparés aux véritables réponses HTTP hébergées. Journal du job `142610903059` : `Hosted exact-byte comparison: 30/30`. Pages du commit documentaire `cd1c840` également [réussi](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46638411951). Aucun compte ni écriture Supabase pendant ce contrôle. Il ne valide pas un ancien cache navigateur déjà installé.
- Reste uniquement la recette hébergée authentifiée avec profils fictifs approuvés et, après le 08/12 à 12:00 UTC, la confirmation du mode strict de l'ancien endpoint Mélange. Le chantier est publié ; ces limites ne sont pas déclarées testées. Ne pas rejouer les migrations, les déploiements ni la CI complète sans nouveau motif.
