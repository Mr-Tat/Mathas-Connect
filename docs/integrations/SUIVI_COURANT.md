# Suivi courant — index léger des intégrations

> **Suivi démarré le 09/11/2026, nouvelle série uniquement.** Aucun historique effacé, aucune application remise à zéro. Pour démarrer : [synthèse](00_DEMARRER_ICI.md) → résumé ci-dessous → **ligne de l'app concernée** → sa fiche. Ne jamais charger toutes les fiches à la suite.

## Reprise en 30 secondes

- **Travail documentaire initialisé le 09/11/2026.** Aucune nouvelle intégration enregistrée dans cet index à sa création ; cela **ne signifie pas** absence de PR anciennes ou de chantiers antérieurs.
- **Chantier actif :** projection du jour des quatre calculs écrits : [PR #277](https://github.com/Mr-Tat/Mathas-Connect/pull/277) fusionnée, SQL et GitHub Pages publiés le 10/11/2026. **Recette hébergée avec profil fictif approuvé non exécutée** ; voir la fiche.
- **Verrou pédagogique :** XP, trophées et scores d'une **nouvelle** app nécessitent chacun une proposition de l'IA et **l'accord explicite du professeur avant codage** ; état de décision dans la fiche.
- **Signal transversal à traiter :** aucun nouveau signal classé à la création ; voir [les tendances et raccourcis](RETEX_OPERATIONNEL.md) si incident similaire.
- **Chantiers hérités** : cinq PR anciennes **toujours ouvertes et non fusionnées lors de la vérification GitHub du 10/11/2026** ; voir le bref inventaire plus bas. L'ancien [suivi du 07/11](SUIVI_DECISIONS_OUVERTES_20261107.md) reste à revalider, sans présumer ses tâches terminées.
- **Dernière consolidation** : 10/11/2026 — chantier #277 fusionné (`0572059a`) ; SQL live `20261110110523` et déploiement Pages [réussi](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/42804980643). Recette de bout en bout sur profil fictif hébergé encore non exécutée ; cinq PR héritées inchangées.

## Applications en cours depuis cette nouvelle série

- Favicons : charte du 05/12 (fond/accent réels, dessins épurés sans chiffres), M commun bleu clair `#42B0D4` sans contour, **traits de 1 px à 16 px**. Pilote Addition multiple simplifié (signe +, cases, barre), Abaque conservé ; PR #397 en vérification, recette visuelle avant généralisation. [Fiche](applications/favicons-20261204.md).

- 01/12/2026 — Portail professeur / Applications : tableau compact, en-tête fixe au défilement et commande d’ordre commune classes + Toutes ; aucune modification automatique des réglages existants. Voir `docs/integrations/applications/teacher-apps-compact.md`.

| Application / `app_key` | Étape | XP / coupes / scores approuvés ? | PR et prochaine action | Fiche |
| --- | --- | --- | --- | --- |
| Connexion scolaire obligatoire — transversal HUB et jeux | **PUBLIÉ (01/12) : #366, SQL/Edge, Pages ; 42/42 CI candidat, 11/11 push, 30/30 fichiers servis identiques** | Presets/catalogue inchangés ; aucune écriture sur les comptes réels ; Mélange ancien endpoint transitoire jusqu'au 08/12 13 h Belgique | [#366](https://github.com/Mr-Tat/Mathas-Connect/pull/366) · [contrôle Pages](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46638415012) · reste recette Auth fictive et vérification stricte après échéance | [Fiche](applications/connexion-scolaire-obligatoire-20261127.md) |
| Projection Score du jour — quatre calculs écrits | `main` + SQL + Pages publiés 10/11 ; recette TEST à faire | Barèmes inchangés ; consentement quotidien validé | [PR #277](https://github.com/Mr-Tat/Mathas-Connect/pull/277) fusionnée ; prochaine action : recette sur profil fictif | [Fiche](applications/projection-score-du-jour-calculs-ecrits.md) |

| Multiplication simple — Guidé collectif | Pilote SQL/Edge/Pages opérationnel ; #294 sauvegarde F5 et #295 synchro sur clic publiées le 11/11/2026 | XP, trophées, scores : SANS OBJET | [#295](https://github.com/Mr-Tat/Mathas-Connect/pull/295) : élèves = Suivant/Rejoindre seuls déclencheurs réseau guidé, rendu événementiel, sauvegardes groupées ; présence professeur 25 s inchangée ; [CI 31/31](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/43006386483), [Pages](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/43006650293). Recette réelle Monsieur T + Élève A reste à faire. [Passation 3 autres jeux](applications/PASSATION_GUIDE_COLLECTIF_AUTRES_CALCULS_20261110.md) | [Fiche](applications/multiplication-guide-collectif.md) |
| Guidé collectif — Addition simple, Addition multiple, Soustraction | **LIVE publié 17/11/2026** : clients Pages, table privée RLS, Edge `connect-guided-written` v1 JWT ; **recette hébergée TEST prof/élève à confirmer** | XP / trophées / scores / projection : **SANS OBJET** | PR fusionnées : [Addition simple #27](https://github.com/Mr-Tat/CE-Addition-simple/pull/27) · [Multiple #297](https://github.com/Mr-Tat/Mathas-Connect/pull/297) · [Soustraction #298](https://github.com/Mr-Tat/Mathas-Connect/pull/298) · [Service #299](https://github.com/Mr-Tat/Mathas-Connect/pull/299). [Pages CE OK](https://github.com/Mr-Tat/CE-Addition-simple/actions/runs/44053092622), [Pages Connect OK](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/44053182710) ; test Chromium ciblé des 3 jeux vert, 10 échecs de suite générale identiques à avant fusion. Prochaine porte : [PR #332 fusionnée](https://github.com/Mr-Tat/Mathas-Connect/pull/332), guidé collectif raccordé aux deux additions « Objectif record » ; [Pages OK 20/11](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/44725302430), 4 parcours prof/élève simulés verts ; recette Auth réelle avec professeur + élève fictifs encore NON EXÉCUTÉE. Visibilités par classe inchangées. | [Fiche](applications/guided-written-shared-backend.md) |

**Étapes distinctes** : `AUDIT` → `ARBITRAGE PROF` → `CODE` → `CI` → `PAGES` → `EDGE/SQL` → `RECETTE FICTIVE` → `OUVERTURE AUTORISÉE`. N'afficher une étape comme franchie qu'avec **date + preuve** ; `SANS OBJET` si le jeu n'a pas cette capacité. Une fusion GitHub ne certifie pas le reste.

| Fiabilité 4 calculs écrits — libre, score du jour, consentement | **#333 fusionnée et Pages publiées 20/11** : lancement libre sans SDK, score certifié du jour et OUI/NON en un clic ; recette réelle Auth TEST à faire | XP/trophées/scores inchangés | [PR #333](https://github.com/Mr-Tat/Mathas-Connect/pull/333) · [Pages](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/44733984213) | [Fiche](applications/calculs-ecrits-fiabilite-libre-projection-20261120.md) |

| Multiplication simple — exercice autonome malgré verrou de progression | **#334 fusionnée le 20/11**, Pages publiées : verrou de niveau noté indépendant du guidé libre ; recette Auth réelle professeur/élève TEST à faire | Aucun barème/droit modifié | [#334](https://github.com/Mr-Tat/Mathas-Connect/pull/334) · [Chromium](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/44738712575) | [Fiche](applications/multiplication-guide-collectif.md) |

| Robustesse des calculs écrits — Soustraction / Addition multiple | **#335 et #336 fusionnées + Pages publiées 21/11** : reprise Soustraction après erreur ACK, partage en un clic, reprise F5 Addition multiple sans double lancement ; test 20 parcours additions et guidage vert. Recette réelle Auth TEST non exécutée | XP/coupes/scores inchangés | [#335](https://github.com/Mr-Tat/Mathas-Connect/pull/335) · [#336](https://github.com/Mr-Tat/Mathas-Connect/pull/336) · [Pages](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/44910025381) | [Soustraction](applications/soustraction-guide-collectif.md) · [Addition multiple](applications/addition-multiple-guide-collectif.md) |

| Tests de contrat — 10 échecs historiques | **#337 fusionnée 21/11** : comparaison stricte des moteurs originaux avec titres approuvés, Master, miniatures et guide actualisés. **Suite globale 752 PASS / 0 FAIL / 1 SKIP** sur `main` final. Le banc jetable Auth/Edge de Calculs mélangés révèle encore un `db_error` local distinct ; tous les tests spécialisés ne sont pas verts | Aucune règle, classe ni donnée modifiée | [#337](https://github.com/Mr-Tat/Mathas-Connect/pull/337) · [CI finale](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/44913948882) | [Fiche](applications/tests-realignement-socle-20261121.md) |
| HUB libre — visibilité de classe en cas de panne du catalogue | **#338 fusionnée + Pages publiées 21/11** : si Edge indisponible, Abaque alors masqué en Observation/Phase1 et Soustraction alors masquée partout (instantané historique, non normatif) ; accès direct `?space=phase2b` réparé. En ligne, la matrice serveur reste l'autorité ; un instantané hors ligne ne reflète pas une modification récente | Aucun droit Supabase ni score modifié | [#338](https://github.com/Mr-Tat/Mathas-Connect/pull/338) · [Chromium libre](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/44913673845) · [Pages](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/44913948783) | [Fiche](applications/hub-secours-visibilites-20261121.md) |

## Chantiers hérités — PR ouvertes constatées sur GitHub le 10/11/2026

> **Inventaire de continuité, pas un nouvel état de livraison.** Ces PR précèdent ce suivi et ne comptent pas comme « nouvelles intégrations ». Le statut ci-dessous vient de GitHub au 10/11/2026 ; **le recontrôler au moment de reprendre**. Une PR ouverte peut contenir un travail devenu obsolète ou repris ailleurs sur `main`. **Ne pas la fusionner, la fermer, ni rejouer sa migration sans audit du diff actuel et autorisation pertinente.**

| PR héritée et objet | Branche (HEAD observé) | État vérifié | Action à la reprise |
| --- | --- | --- | --- |
| [#213 — Soustraction scolaire finale](https://github.com/Mr-Tat/Mathas-Connect/pull/213) | `work/soustraction-finale-eleve-20261104` (`0f540bc2`) | Ouverte, non fusionnée | Examiner portée, chevauchement avec `main`, tests et état SQL/Edge ; ne pas redéployer implicitement |
| [#248 — Fermeture proposition projection Oui/Non](https://github.com/Mr-Tat/Mathas-Connect/pull/248) | `fix/projection-consent-one-click-20261106` (`47365b35`) | Ouverte, non fusionnée | Comparer le comportement et le correctif aux changements plus récents |
| [#249 — Avatars des quatre calculs écrits](https://github.com/Mr-Tat/Mathas-Connect/pull/249) | `feat/avatars-four-written-calculations-20261106` (`bd46dea7`) | Ouverte, non fusionnée | Comparer les quatre interfaces à `main` ; vérifier si déjà repris ailleurs |
| [#250 — Points du jour Soustraction](https://github.com/Mr-Tat/Mathas-Connect/pull/250) | `fix/subtraction-today-points-restoration-20261106` (`28c626b2`) | Ouverte, non fusionnée | Contrôler persistance du jour, tests et éventuels correctifs ultérieurs |
| [#251 — Meilleur score du jour Additions](https://github.com/Mr-Tat/Mathas-Connect/pull/251) | `fix/addition-daily-score-reopen-20261106` (`853ce262`) | Ouverte, non fusionnée | Contrôler les deux additions et la reconnexion avant toute reprise |

**Méthode de reprise :** partir de la PR/branche **et de `main` actuels**, comparer les commits, vérifier que le problème existe encore, puis créer/compléter **une fiche propre au sujet réellement repris**, sur la branche appropriée. Consigner dans l'index une seule ligne si le sujet devient actif. Les preuves d'anciennes PR ne prouvent pas un déploiement LIVE en 2026-11-10.

## Entretien (pas de journal infini)

- **À chaque nouvelle conversation :** consulter aussi **les PR ouvertes et leur branche** : une fiche en cours peut n'exister que sur cette branche et non sur `main`. Mettre à jour **la ligne du jeu** quand elle est accessible via la PR appropriée, pas raconter tout le fil. Les détails (commits, tests, erreurs, solutions, décisions datées et prochaine action) restent dans sa [fiche](applications/README.md).
- **À la livraison** : déplacer la ligne vers le registre de fiches terminées dans [applications/README.md](applications/README.md), garder dans cet index **les seuls sujets encore actifs ou en attente**.
- **À la rencontre d'un incident** : consigner d'abord dans la fiche. S'il se répète sur plusieurs applications, analyser le **motif commun**, le promouvoir dans [RETEX_OPERATIONNEL.md](RETEX_OPERATIONNEL.md) avec références et nombre de cas ; n'afficher ici qu'**une alerte courte si une action globale est nécessaire**.
- Le [contrat complet](CONTRAT_FONCTIONNEL_COMMUN_APPLICATIONS_20261109.md), la [doctrine historique](DOCTRINE_EFFICACITE_ET_RETEX_20261104.md) et le [suivi hérité](SUIVI_DECISIONS_OUVERTES_20261107.md) restent conservés. Ne pas supposer clos un point historique sans nouvelle preuve.


- La moitié — v0.3.9/v054, [#380](https://github.com/Mr-Tat/Mathas-Connect/pull/380) et [#348 Auth réelle locale](https://github.com/Mr-Tat/Mathas-Connect/pull/348) fusionnées ; [4/4 CI](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46700835918), [HTTP SHA-256 commun 7/7](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46700565022), Edge v6 alignée. Reste Auth hébergée fictive et PC physique. [Fiche](applications/milieu-segment.md). Miniature : #383 fusionnée, 4/4 CI réussies. v0.3.10/v055 : loupe 3 cm publiée (#384, SHA-256 vérifié). v0.3.11/v056 : barème 230 XP publié (#385, Edge v7/v37, Pages/SHA-256 vérifiés), droits historiques conservés. Auth locale réelle : en cours au dernier contrôle (46715087806).


- 27/11/2026 — [Compte unique multiclasse](applications/multiclass-identity-projection-20261127.md) : correction identité, capture et retrait d'inscription ; état de recette dans la fiche.

- 27/11/2026 — [Monsieur T, accès intégral](applications/monsieur-t-acces-integral-20261127.md) : généralisation de la capacité authentifiée sans modification des acquis ni ouverture des catalogues ; voir la fiche pour la recette.

- Rejeu XP commun (30/11) : voir [fiche dédiée](applications/rejeu-xp-commun-20261130.md) ; candidat à recetter puis publier.

- Abaque — [#379](https://github.com/Mr-Tat/Mathas-Connect/pull/379) et [source #5](https://github.com/Mr-Tat/abaque-m-1/pull/5) fusionnées ; 8/8 CI et [nouvelle Auth réelle locale](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46700835309) réussies, [HTTP SHA-256 commun 7/7](https://github.com/Mr-Tat/Mathas-Connect/actions/runs/46700565022), Edge v15/V5 alignées. #347 clôturée obsolète, #346 déjà fusionnée. Reste Auth hébergée fictive et PC physique. [Fiche](applications/abaque-aides-gratuites-v5-20261201.md).

- Abaque — 05/12 : automatique par défaut, zéros retirés fantômes et ajoutés verts ; source #8 et candidat Connect, CI et publication à vérifier. [Fiche](applications/abaque-aides-gratuites-v5-20261201.md).
