# 16: Les positions de la carte des clusters

**Status:** construit — PR #26, branche `google-ads/16-positions`, section 32. Harnais verts. Attend que la section 32 soit jouée en production (refusé au coordinateur par le contrôle des permissions : à faire par David), puis un passage du worker. Pas encore `resolved`.
**Bloqué par:** 14 (même fichier de schéma et même passage du worker)
**Couches:** traitement, schéma

La carte de proximité (maquettes v2 à v15, ticket 12) place chaque terme de
recherche près des termes qui **s'écrivent** comme lui, et chaque cluster au
milieu de ses termes. Il n'y a **aucun modèle de langage** (`CLAUDE.md` §1) :
- vecteurs TF-IDF `char_wb`, n-grammes de 3 à 4 lettres, sur les termes listés
  par Google dans les clusters d'une campagne ;
- projection t-SNE en 2D, métrique cosinus, `init="random"`, perplexité
  min(30, n − 1), **graine fixe** pour que la carte ne saute pas d'un passage à
  l'autre ;
- positions ramenées à [0, 1].

Le calcul de référence est le script de la maquette (`carte_termes.py`, hors
dépôt) : il place 594 termes à la campagne A et 259 sur la campagne B.

**À faire** :
- une étape après la récolte des clusters, qui calcule les positions par
  campagne et les écrit dans `google_ads_term_positions` (user_id, campaign_id,
  cluster_id, term, x, y, calculé_le). Elle est **écrasée à chaque passage**,
  comme les clusters ;
- `scikit-learn` dans `requirements.txt` (vérifier que le workflow GitHub
  Actions l'installe) ;
- un cluster sans terme détaillé par Google n'a pas de position : il ne s'écrit
  pas, et l'écran le nommera « hors carte » ;
- moins de 5 termes dans une campagne : pas de carte (le t-SNE n'a pas de
  sens), et on écrit pourquoi.

**Vérification** : harnais Python qui calcule les positions sur un jeu fixe et
vérifie qu'elles sont stables d'un appel à l'autre. Les vraies positions ne se
voient qu'**après un passage du worker** (`weekly-fetch.yml` lancé à la main,
`force`) ; le dire.
