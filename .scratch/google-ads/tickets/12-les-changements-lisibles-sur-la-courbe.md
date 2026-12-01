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
