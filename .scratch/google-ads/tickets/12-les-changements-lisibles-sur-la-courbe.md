# 12: Les changements de campagne lisibles sur la courbe

**Status:** needs-triage — **à faire absolument** (David, 2026-12-01 : « il faut
absolument qu'on travaille là-dessus et pas qu'on l'oublie »)

**Demande de David :** quand une campagne a été modifiée, on doit le voir sur les
graphes, et d'abord sur la courbe de la Tendance : quelle modification, à quel
moment. Il faut le même principe que les changements sur Meta ou les posts publiés
sur Instagram pendant la période.

**Ce qui existe déjà (vérifié le 2026-12-01) :**
- `components/google/tendance.tsx` pose un point orange (`ORANGE_REPERE`) chaque
  jour qui porte au moins un changement. Le libellé dit seulement « N changements ·
  clique pour les voir », et le clic ouvre le panneau du jour (ticket 06).
- `platform_changes` contient 805 lignes `channel = 'google'`, du 2026-07-28 au
  2026-11-30. Les données sont donc là.
- On ne lit **pas encore la nature** du changement sur la courbe (budget, statut,
  enchère, annonce…), et rien n'est visible sur les autres graphes (Comparaison).

**À trancher avec David avant de construire** (grilling) :
1. Que montrer au survol, sans clic : la catégorie, le résumé, la campagne ?
2. Sur quels graphes : la Tendance seule, ou aussi la Comparaison ?
3. Faut-il filtrer les points par la campagne choisie au Bandeau ? (Aujourd'hui,
   ce sont « les changements dans ton compte ».)
4. Faut-il distinguer les catégories par la couleur ou par la forme ?
5. Faut-il aligner Meta et Instagram sur le même rendu ? Un module a le même rôle
   sur chaque plateforme (`CONTEXT.md`, Module).

**Limite connue :** `change_event` de Google ne remonte pas au-delà de 30 jours.
L'historique antérieur à la première récolte n'existera jamais
(`docs/mesures-impossibles.md`). La courbe doit le dire, pas laisser croire qu'il
ne s'est rien passé.

## Extension : les clusters avant / après un jour de travail (David, 2026-12-01)

**Demande** : cliquer sur un jour de travail (« mercredi : 2 mots-clés ajoutés, 1
négatif ») et voir les clusters de la semaine avant à côté de ceux de la semaine
après. Ce qui est apparu, ce qui a disparu, ce qui a grossi, en même temps que la
courbe des conversions. Même chose pour un rapport : « au début, ces clusters ;
maintenant, ceux-là ». David : « on n'est pas loin de pouvoir avoir un truc
extrêmement pertinent ».

**Faits vérifiés** :
- **Fenêtre libre** : la fenêtre de 90 jours est un choix de Pulse
  (`clusters_termes.py`, `JOURS_FENETRE`). Google accepte n'importe quelle plage
  dans le WHERE, avec un historique depuis mars 2023. Seul `segments.date` dans le
  SELECT est refusé (Reports overview v21).
- **Aucun historique** : la clé de `google_ads_search_term_clusters` est
  (`user_id`, `campaign_id`, `cluster_id`), donc chaque passage écrase le précédent.
  1 657 lignes, 2,5 Mo.
- **Changements déjà là** : `platform_changes` contient 173 changements Google de
  catégorie `motcle`.

**À tester sur un vrai compte avant de construire** :
- les `cluster_id` sont-ils stables entre deux semaines qui ne se chevauchent pas ?
- quelle part des termes tombe dans le fourre-tout sur 7 jours ?

**Limites à écrire à l'écran** : pas de coût ; « en même temps », jamais « grâce
à » ; la saison.

### Décisions de David (2026-12-01, suite)

- **Une lecture par jour de modification** : la récolte lit les clusters 1 à 2
  semaines avant et 1 à 2 semaines après. Un clic sur la modification les montre
  côte à côte. **2 semaines par défaut**, 1 semaine au choix ; de toute façon, il
  faut attendre que l'après soit écoulé.
- **La vue sur 90 jours reste** : c'est elle qui dit sur quoi travailler.
- **Lecture seule** : on ajoute le mot-clé ou le négatif dans Google Ads, et Pulse
  montre l'avant et l'après. C'est une hypothèse posée en Q3 et non contredite.

### Nouveau : la part de chaque mot-clé dans un cluster

David : « ce cluster appartient peut-être à 90 % à un mot-clé et à 10 % à l'autre ;
quel mot-clé a réellement créé ce cluster ? »

C'est faisable, et vérifié le 2026-12-01 sur « weihnachtsmarkt bern » : on
rapproche chaque terme du cluster de `google_ads_search_terms`, sur le même texte,
la même campagne et la même fenêtre. Résultat :
- weihnachtsmarkt bern [Exacte] : 56 % des clics ;
- weihnachten in bern [Large] : 19 % ;
- weihnachtsmarkt bern 2026 [Large] : 19 % ;
- puis 4 %, 2 %, et trois mots-clés à environ 0 %.

À savoir :
- **C'est un rapprochement de Pulse** : Google ne donne pas le lien entre un
  cluster et un mot-clé. Il faut le dire à l'écran.
- **Un terme peut venir de plusieurs mots-clés** : la part se calcule sur les
  clics (ou les impressions), pas sur le nombre de termes.
- **Termes sans mot-clé** : ceux qu'on ne retrouve pas, servis par PMax ou masqués
  par Google, ont leur propre ligne, jamais répartie.

### Décisions de David (2026-12-02)

- **Une lecture par jour de modification et par campagne touchée** : 2 semaines
  avant et 2 semaines après, attachées à cette modification et cliquables. Les
  doublons entre deux modifications proches sont voulus ; l'écran signale l'autre
  changement qui tombe dans la fenêtre. Chiffre réel : 173 changements de mots-clés
  pour 10 couples (jour, campagne), donc 10 lectures.
- **La part d'un mot-clé dans un cluster** se montre en clics et en impressions. Le
  **CTR** s'affiche à côté de chaque mot-clé, jamais comme une part : il ne
  s'additionne pas.
- **Conversions** : on écrit « toutes conversions confondues » dans le module. Le
  choix de la conversion est un autre chantier (ticket 13).
- **Nom des parties du module Groupes de termes** : le graphe à bulles, le
  Classement, la liste des termes. Le bloc « les mots-clés qui alimentent ce
  cluster » s'ouvre au clic sur un cluster.

### Ce qui déclenche une lecture : faits vérifiés (2026-12-02)

David voulait : les ajouts, les négatifs et les changements de type (Large,
Expression, Exacte).
- **Le changement de type** apparaît chez Google comme une **suppression suivie
  d'un ajout** (exemple réel : « webcams bern » supprimé, puis « "webcams bern" »
  ajouté). Il faut donc compter les suppressions : 136 ajouts et 37 suppressions
  en base.
- **Les négatifs sont mal récoltés** : 0 en base. Dans `changes.py`, branche
  `AD_GROUP_CRITERION`, un négatif de groupe d'annonces s'écrit « a été ajouté »
  sans dire qu'il est négatif. Les négatifs de campagne (`CAMPAIGN_CRITERION`) et
  les listes partagées ne sont pas lus. À vérifier dans la doc de `change_event`
  v26 : quels types de ressource sont couverts.

### Décisions de David (2026-12-02, suite)

- **Déclencheurs validés** : l'ajout, la suppression (qui couvre le changement de
  type), la pause ou la réactivation, et le négatif ajouté ou retiré, quel que soit
  le niveau. Les enchères, les budgets et les statuts de campagne restent dehors.
- **Réparer la récolte des négatifs EN PREMIER**, avant l'avant / après.
- **Les lectures sont gardées sans limite de durée** ; à revoir si la table dépasse
  100 Mo.

### Format proposé (en attente de validation)

Une ligne par (jour de modification, campagne) :
- `changements` : la liste de ce jour-là (quoi, mot-clé, type, niveau) ;
- `avant` et `apres` : chacun avec ses dates `du` et `au` (le jour même est
  exclu), et ses `clusters` = [{id, nom, impressions, clics, conversions,
  termes: [{terme, impressions, clics, conversions}]}].

Ce qu'on ne fait pas :
- **On ne stocke pas la répartition par mot-clé** : elle se calcule à l'affichage,
  depuis les termes et `google_ads_search_terms`, sans copie qui puisse diverger.
- **Pas de série par jour côté clusters** : Google refuse `segments.date` dans le
  SELECT, sauf avec un cluster par requête. Le côté mots-clés et termes, lui, a
  déjà ses jours.

Noms donnés à David pour les parties du module Groupes de termes : le sélecteur
de mode, le graphe à bulles, le Classement, la liste des termes, et la nouvelle
**répartition par mot-clé** (une barre à 100 %).

### Décisions de David (2026-12-02, fin du tour)

- **Format validé.**
- **Pas de nouvelle courbe** : la courbe, c'est la Tendance en haut de page (la
  campagne qui s'améliore, et le point orange du changement). Un clic sur le point
  ouvre les clusters avant et après.
- **La comparaison se fait dans la métrique regardée** (clics ou impressions). On
  y lit le nouveau, le disparu, la hausse et la baisse : « avant on avait ces
  clusters, on a ajouté un mot-clé, de nouveaux clusters apparaissent ».
- **Pulse ne juge pas** un cluster « mauvais » : il montre le CTR et les
  conversions, et David juge.

### Décisions de David (2026-12-02, maquette demandée)

- **Le module Groupes de termes en mode Clusters** montre l'état actuel (90 jours),
  filtré par campagne, avec **seulement les bulles des clusters et leur nom**. Aucun
  terme ne s'affiche tant qu'on n'a pas cliqué.
- **Au clic sur un cluster**, sous son nom : les **mots-clés qui l'alimentent** (la
  répartition), puis **ses termes de recherche**. On n'affiche pas, dans le graphe,
  quel terme vient de quel mot-clé : ce serait trop complexe.
- **L'avant / après se fait sur 1 semaine**, ce qui remplace les 2 semaines prévues
  plus tôt. C'est aussi le délai minimum : tant que la semaine d'après n'est pas
  écoulée, la modification est **« en cours »**. Hypothèse : l'avant est montré
  quand même, avec la date où l'après sera lisible.
- **Une maquette jetable** avec les vraies données est demandée.

### Nouvelle direction après la maquette v1 (David, 2026-12-02)

La maquette v1 (bulles, puis avant / après en tableau dans le panneau du jour) ne
répond pas à la façon dont David veut analyser. Il veut :
1. **Une carte de performance des clusters** : position = impressions × CTR,
   taille = clics, avec le nombre de mots-clés et de termes au survol. Il veut y
   repérer les gros qui rapportent le trafic, les clusters peu vus mais très
   cliqués (« trouver des mots-clés qui donnent plus d'impressions là-dedans »), et
   ceux qui sont hors sujet.
2. **L'avant / après comme un DÉPLACEMENT** sur cette carte : une flèche de la
   position d'avant à la position d'après, en moyenne par jour. La Tendance seule
   « n'apporte pas grand-chose » à part dire qu'il y a eu des changements.
3. **Une carte de proximité des termes** (« k-means, neighbors ») : les termes
   proches sont groupés, et un groupe isolé saute aux yeux, ce qui peut donner un
   sujet de nouvelle campagne.

Maquette v2 faite : TF-IDF sur des n-grammes de 3 à 4 lettres, puis t-SNE (cosinus),
sur 594 termes.
- **Constat** : la carte isole naturellement les langues (FR, IT, EN) et les
  sous-thèmes écrits de façon proche.
- **Limite, à écrire à l'écran** : elle ne rapproche pas les synonymes ni les
  traductions.
- **Contrainte** : aucun modèle de langage dans le produit (`CLAUDE.md` §1). Des
  embeddings sémantiques sont donc exclus, sauf décision contraire de David
  consignée dans un ADR.

### Maquettes v3 à v5 : choix de David (2026-12-02)

- **La carte retenue est la variante 2** : la proximité en grand (un disque par
  cluster, posé parmi les termes qui lui ressemblent ; taille = impressions,
  couleur = CTR), avec une **mini-carte impressions × clics** dans le coin. Ce
  qu'on écarte : la C (des termes qui éclatent au clic), les cartes liées côte à
  côte, et la bascule animée.
- **Au clic sur un cluster** : aucun trait. Ses termes se colorent (bleu, et orange
  s'ils ressemblent davantage à un autre cluster), son disque s'allège, et les
  autres restent visibles. Un nouveau clic, un clic dans le vide ou Échap
  désélectionnent. La carte peut s'agrandir.
- **La mesure « ressemble plutôt à un autre cluster »** passe de la distance sur la
  carte (fragile, car le t-SNE écrase les distances) au **cosinus TF-IDF**
  (n-grammes de 3 à 4 lettres) entre le terme et le centre de chaque cluster,
  calculé avant la projection. 116 termes sur 594 sont signalés.
- **Définitions à écrire dans le module** :
  - **Part du cluster** : les clics des termes de CE cluster déclenchés par le
    mot-clé, divisés par les clics de tous les termes du cluster.
  - **De ses clics, ici** : les clics du mot-clé dans ce cluster, divisés par ses
    clics dans tous les clusters de la campagne.
- **Le module du dessous est en cours de choix** entre trois présentations : des
  tableaux expliqués, des phrases, ou une matrice « où vit chaque mot-clé ».

### Maquette v6 : la matrice retenue, le signal orange retiré (David, 2026-12-02)

- **David retient la matrice.** Les phrases aident à comprendre, mais il n'en veut
  pas comme module. Ce qui manquait : savoir si « 80 % » parle des termes ou du
  mot-clé, ce que veut dire « 2 % », et **voir les termes de recherche** du cluster.
- **À dire dans le module, une fois pour toutes** : mot-clé → déclenche → terme
  de recherche → Google le range dans → cluster. Les clics appartiennent toujours
  aux termes ; un mot-clé n'a que les clics des termes qu'il a déclenchés. C'est
  Google qui range, par le sens, et Pulse ne juge pas ce rangement.
- **Le signal « s'écrit plutôt comme un autre cluster » est retiré.** Il se trompait
  sur l'exemple de David : « adventmarkt in der nähe jetzt geöffnet » est bien
  rangé par Google dans « weihnachtsmarkt in der nähe », mais le cosinus le
  rapprochait de « wo hat der weihnachtsmarkt… ». « adventsmarkt in meiner nähe »
  passait pour proche de « bern » parce qu'il partage le mot « adventsmarkt ». Une
  mesure d'écriture ne voit pas le sens, et elle contredisait Google.
- **Une donnée nouvelle est nécessaire** : le lien terme ↔ mot-clé (clics et
  impressions par couple cluster × terme × mot-clé), lu dans
  `google_ads_search_terms` sur la fenêtre du cluster. On en compte 1 242 sur la
  campagne de test. Le format avant / après devra le porter (`termes[]` par
  mot-clé), sinon on ne peut pas montrer « ce mot-clé a amené ces termes ».
- **Écart à afficher** : Google compte 46 clics pour « weihnachtsmarkt in der
  nähe », et Pulse en retrouve 45 terme par terme. On montre les deux, sans en
  choisir un.
- **Trois matrices sont proposées** : 1, dépliable (une ligne par mot-clé, un clic
  déplie ses termes ici et ailleurs) ; 2, les termes du cluster × les mots-clés ;
  3, des nombres, où une case cliquée affiche ses termes. Il y a une bascule
  Clics / Impressions. Le choix est en attente.
- **Ensuite** : le module de comparaison avant / après, qui reprendra la matrice
  retenue.

### Maquette v7 : la matrice dépliable, reliée à la carte (David, 2026-12-02)

- **David retient la matrice 1, dépliable.** Ce qu'il aime : déplier une ligne
  pour voir ses termes. Les variantes 2 et 3 sont écartées.
- **Une couleur, partout la même** : bleu = ce cluster, orange = ailleurs. La
  première colonne de la matrice est bleue, les autres orange. Sur la carte, la
  ligne ouverte colore ses termes : bleu s'ils sont rangés ici, orange s'ils sont
  rangés ailleurs. Les disques qui reçoivent au moins 5 % sont cerclés d'orange,
  avec « reçoit 73 % de ses clics ». Ligne repliée : tous les mots-clés du cluster
  sont suivis ensemble.
- **Les pourcentages comptent des clics (ou des impressions), jamais des termes.**
  David lisait « 73 % des termes ». Chaque case montre donc le pourcentage, et
  dessous le nombre de clics. Les en-têtes disent « sur 100 clics de ce mot-clé »
  et « sur 100 clics d'ici ». La ligne ouverte se lit en une phrase : « Sur 2 149
  clics… 40 ici (1,9 %, 27 termes), 1 563 dans… ».
- **La lecture de David est confirmée par les faits** : aucun mot-clé n'envoie la
  moitié de ses clics dans « weihnachtsmarkt in der nähe ». 88,9 % de ses clics
  arrivent par « weihnachten in bern [Large] », qui n'y met que 1,9 % des siens.
  Le CTR du cluster est de 3,5 %, contre 17,6 % pour le cluster médian de la
  campagne ; ce repère est désormais affiché. **La cause (pas de mot-clé ni
  d'annonce dédiés) n'est pas mesurée** : Pulse montre le fait, il ne
  l'explique pas.
- **À trancher** : la vue par défaut au clic sur un cluster (ligne du premier
  mot-clé ouverte, ou tous les mots-clés). Un mot-clé en correspondance large
  colore presque toute la carte en orange (437 termes sur 594 pour « weihnachten
  in bern »).

### Maquette v8 : une couleur par cluster, et c'est le mot-clé qui s'étale (David, 2026-12-02)

- **La confusion de David** : « pourquoi ce cluster a tant de termes dans
  d'autres clusters ? ». Il n'en a pas. **Un terme est rangé dans un seul
  cluster, presque toujours** : sur 594 termes, Google en liste 7 dans deux
  clusters à la fois, avec les mêmes chiffres des deux côtés (4 d'entre eux
  touchent « in der nähe » et « weihnachtsmarkt »). Ce qui s'étale, ce sont **les
  mots-clés** : les 12 sont en correspondance large, et « weihnachten in bern »
  déclenche des termes dans les 27 clusters. La v7 entretenait la confusion en
  colorant d'office les termes du mot-clé dès le clic sur un cluster.
- **Corrigé** :
  - un clic sur un cluster ne colore que **ses** termes ;
  - une ligne ouverte colore les termes du mot-clé **à la couleur de leur
    propre cluster** : bleu pour ici, puis 5 couleurs pour les 5 clusters où ce
    mot-clé envoie le plus, et gris pour les autres ;
  - les colonnes de la matrice portent les mêmes couleurs ;
  - la ligne ouverte le dit en une phrase : « a déclenché 467 termes, rangés
    dans 27 clusters ; 27 sont ici, les 440 autres ne font pas partie de ce
    cluster ».
- **Le mode Termes devient la vue par défaut** : David lit les cases comme
  « X % des termes de ce mot-clé sont rangés dans ce cluster ». En mode Termes,
  c'est exactement ça. Clics et Impressions restent en bascule. Chaque case
  porte « N termes · N clics ».
- **Piège du mode Termes** : la colonne « part du cluster » peut dépasser 100 %,
  parce qu'un terme peut arriver par deux mots-clés. C'est écrit dans le module.
- **Note de vérification** : un premier contrôle sur la carte disait « 0 terme
  dans deux clusters », parce que la carte garde un seul point par terme. Les
  liens complets donnent 7. Il faut toujours vérifier sur la source la plus
  complète.

### Maquette v9 : un cluster choisi n'affiche que lui (David, 2026-12-02)

- **Décision de David** : quand on choisit un cluster, on analyse ce cluster, pas
  les mots-clés. Les colonnes des autres clusters perdaient le lecteur (« j'ai
  l'impression que je dois m'intéresser aux autres clusters »). Elles quittent la
  vue du cluster.
- **Vue du cluster** : une ligne par mot-clé qui y amène des termes, avec :
  - le nombre de termes ici et leur part du cluster ;
  - les clics, les impressions et le CTR de ces termes ;
  - le **ciblage du mot-clé** : de tous ses termes, la part rangée ici. Un
    mot-clé proche du cluster a un ciblage élevé ; les repères sont 70 % et 30 %.

  Le dépliage montre les termes d'ici. Sur la carte, seuls les termes du cluster
  se colorent ; la ligne ouverte passe en plein, le reste du cluster en pâle.
- **Vue d'ensemble, sans sélection** : la répartition de chaque mot-clé sur les
  clusters (les 6 principaux en couleur, les autres en gris). Un clic sur un
  mot-clé colore ses termes sur la carte, à la couleur de leur cluster ; un clic
  sur un nom de cluster l'ouvre. C'est la place de « ce mot-clé est un peu
  partout ».
- **Trois variantes du module** : 1, tableau dépliable ; 2, composition (une
  barre du cluster par mot-clé, puis une carte par mot-clé) ; 3, les termes
  d'abord, groupés par mot-clé. Le choix est en attente.
- **Fait mesuré** : les 50 termes de « in der nähe » arrivent par 123 couples
  terme × mot-clé, soit 2,5 mots-clés par terme en moyenne. Les mots-clés larges
  se recouvrent, et les parts du cluster dépassent 100 % au total. C'est écrit
  dans le module.
- **Constat affiché pour « in der nähe »** : aucun mot-clé ne vise ce cluster. Le
  plus ciblé, « öffnungszeiten weihnachtsmärkte bern », n'y envoie que 19,6 % de
  ses termes.

### Maquette v10 : la variante Tableau, une couleur par cluster, le survol relié (David, 2026-12-02)

- **David retient la variante 1 (Tableau)** et la vue d'ensemble des mots-clés
  (« tu cliques sur un mot-clé et tu vois où ils sont exactement »).
- **Une couleur par cluster, partout et légère** : sur les disques, en plus clair
  sur les termes au repos, sur les points de la mini-carte et sur les colonnes de
  la vue d'ensemble. Les 10 premiers clusters (par clics) prennent la palette
  Tableau10, pour qu'ils restent bien distincts ; les suivants, une teinte à
  l'angle d'or. Le cluster choisi prend sa couleur forte au lieu du bleu.
- **La couleur des disques ne montre plus le CTR.** Le CTR se lit sur la
  mini-carte, avec des lignes de CTR constant (5 % et 20 %), dans les infobulles
  et en tête du module.
- **Le survol prévisualise, le clic fixe** :
  - un mot-clé survolé (dans le tableau du cluster ou dans la vue d'ensemble)
    allume ses termes sur la carte ;
  - un disque ou un terme survolé allume le point du cluster sur la mini-carte,
    et inversement.
- **La mini-carte dit ce qu'elle montre** : « Performance des clusters · un point
  = un cluster ». David ne savait pas si c'étaient des mots-clés ou des clusters.
- **Risque à surveiller** : 27 couleurs, c'est beaucoup. Elles restent claires au
  repos et ne deviennent fortes que pour ce qui est en jeu.
