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

## Contrôles de livraison

- **GitHub :** [PR #408](https://github.com/Mr-Tat/Mathas-Connect/pull/408) ; l’état `main`, CI et SHA de fusion doivent être vérifiés après les dernières modifications.
- **Tests :** contrats XP 1/2/3, moteur HTML/JS, autorisations, tickets HARD, droits classe/élève et régression navigateur via CI. Ne pas déclarer la recette authentifiée réelle si seuls des profils simulés ont été employés.
- **Supabase :** vérifier la migration dans `supabase_migrations`, version Edge active, identité et permissions, absence de reset des données et de modifications de catalogue.
- **Pages :** vérifier le workflow réussi, la version de `app.js`, le pont et les fichiers réellement servis (SHA-256 lorsque possible).
- **États des classes :** ne pas activer massivement l’application ; seules les décisions du professeur gouvernent chaque visibilité.
- **Recette réelle restante si absence de compte fictif authentifié accessible :** parcours professeur, exceptions élèves, réseau coupé après ticket, synchronisation des files et consentement Oui/Non de projection.

**Retour arrière :** ciblé aux fichiers de Mélange, en gardant la table et les données de droits et en préservant les résultats/XP et les tickets déjà ouverts. Ne jamais restaurer globalement Supabase.

**Prochaine action :** terminer CI puis suivre la publication SQL → Edge → PR fusionnée/Pages avec preuves datées et mise à jour de la présente fiche.
