# 19: Réparer la récolte des mots-clés négatifs

**Status:** construit — PR #25, branche `google-ads/19-negatifs`. Contrôles verts (fusion d'essai avec #22, #24, #23). Vérification en production en cours (passage du worker sur la branche).
**Bloqué par:** — (part de `main` ; la PR #24 touche aussi `sync.py` : ne modifier que le nécessaire)
**Couches:** récolte

Prérequis de l'avant / après (ticket 12 ; David : « réparer la récolte des
négatifs EN PREMIER »). Aujourd'hui, `changes.py` ne lit aucun
`CAMPAIGN_CRITERION` : un négatif ajouté ou retiré au niveau de la campagne
n'apparaît jamais dans `platform_changes`.

**Déclencheurs validés** (ticket 12) : mot-clé ajouté ou supprimé, mis en pause
ou réactivé ; négatif ajouté ou retiré, à **tout niveau** (groupe d'annonces,
campagne, liste partagée).

**À vérifier d'abord** : ce que `change_event` renvoie pour
`CAMPAIGN_CRITERION`, `AD_GROUP_CRITERION` négatif et `SHARED_CRITERION`. La
fenêtre est limitée à 30 jours, et une fenêtre plus large fait rejeter toute la
requête (`CLAUDE.md` §8).

**Vérification** : harnais sur des réponses Google figées ; le résultat réel
n'est visible qu'**après un passage du worker**.
