# 13: Choisir la conversion qu'on regarde

**Status:** needs-triage. Un grilling à part est à faire, sorti du ticket 12 pour ne
pas mélanger les sujets.

**Demande de David (2026-12-02)** : « des conversions ne valent pas grand chose,
d'autres valent beaucoup ». Il faut pouvoir **choisir la conversion** qu'on regarde
(en haut de page, quand la vue est Conversion), et un **module d'analyse des
conversions**, surtout quand le client n'a pas renseigné de valeurs.

**Ce qui existe** :
- `google_ads_conversion_actions` et `google_ads_conversions_by_action` : les
  conversions par action, par campagne et par jour (ticket 03).
- `lib/google/donnees.ts` les lit déjà pour la valeur de conversion.

**Inconnu** :
- Les clusters (`campaign_search_term_insight`) acceptent-ils
  `segments.conversion_action` ? Ce n'est pas testé. Sinon, les clusters restent
  « toutes conversions confondues ».
- La même question se pose pour les termes de recherche (`search_term_view`).

**Lien** : Meta a-t-il le même besoin ? Un module garde le même rôle sur chaque
plateforme (`CONTEXT.md`).
