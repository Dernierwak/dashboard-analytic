# Backlog — Pulse

Idées et pistes notées en chemin, à reprendre. On y ajoute, on n'y efface pas
sans raison. Une fois lancée, une piste devient un ticket en markdown local
sous `.scratch/<chantier>/` — jamais une issue GitHub, le dépôt est public —
ou un ticket sur une carte `wayfinder` ; elle reste ici en trace de pourquoi
elle existe.

## Le retrait des recommandations (2026-09-21)

David : « Je n'arrive plus à suivre cette application, je veux que tout le code
en lien avec les recommandations IA soit supprimé. Les modules de l'application
aussi, ainsi que les issues. »

**Ce qui est parti** : `saas/recos_ia/` en entier (moteur déterministe, six
règles payantes, constats, composition, labellisation IA, catégorisation IA,
persona, mémoire de thème), le suivi des actions, le Carnet, le module « À
faire », le brief rédigé par Gemini, le savoir-faire de fond, et les trois
tables `reco_feedback` / `suivi_actions` / `theme_plan`.

**Ce qui reste** : ce qui se mesure. Le verdict, la boussole, l'anneau, la
frise, les cartes de thème, les faits de plateforme, et les dashboards par
canal — intacts, ils n'ont jamais lu le rapport.

**Les questions que ça rouvre, si un jour on y revient** — notées ici et
nulle part ailleurs, puisque les tickets correspondants sont partis :

- **Un tableau de bord qui ne conseille rien est-il un produit ?** C'est la
  question que le retrait pose et ne tranche pas. Pulse promettait « quoi faire
  cette semaine » ; il promet maintenant « ce qui a bougé ». Les deux sont des
  produits, ce ne sont pas les mêmes.
- **Le thème se pose entièrement à la main.** La labellisation IA classait les
  nouvelles campagnes et publications en tâche de fond. Sans elle, un compte
  actif accumule du contenu non étiqueté, et tout ce qui se regroupe par thème
  se vide à mesure. C'est le premier endroit où le retrait se paiera.
- **Les 21 tickets et 3 cartes supprimés** contenaient des mesures et des
  décisions qui n'existent nulle part ailleurs — notamment les seuils des
  règles payantes et la grammaire d'un conseil. Ils sont dans l'historique git
  du dépôt (`git log --diff-filter=D -- .scratch/`), pas dans l'arbre.
- **`insight_feedback` a survécu à ce retrait**, le temps que le thème parte à
  son tour : elle portait aussi les thèmes prioritaires (clé
  `priority_label:<nom>`). Le thème parti, plus rien ne la lisait ; elle est
  supprimée en entier par `998_supprimer_le_theme.sql` (validé par David le
  2026-10-01).
- **`saas/commun/` garde des fonctions que plus personne n'appelle**, héritées
  de l'ancien Streamlit et antérieures à ce retrait. Pas touchées : c'est un
  ménage à part.

## Écarté de la carte wayfinder « Refonte : reprendre les bases de Pulse » (2026-09-08)

- **Mise en ligne : OAuth Google en Production** — bloquant réel au lancement.
  Tant que `saas/web/legal/` (Privacy Policy, CGU, vidéo de démo) n'est pas
  publié sur une URL HTTPS, Google garde l'app en mode Testing, limitée à
  quelques comptes. Écarté de la carte parce que c'est une **check-list
  d'exécution, pas une décision** : il n'y a rien à trancher, seulement à faire.
  Voir `saas/web/legal/README.md`. Les pages `app/privacy` et `app/terms`
  n'existent pas encore — les sources sont des `.md` avec des `<PLACEHOLDERS>`.

- **La carte du savoir de `CLAUDE.md` §6 est morte** — 6 des 7 fichiers listés
  n'existent plus, supprimés au commit `7f188f3` (« nettoyage docs obsolètes ») :
  `STATUS.md`, `DECISIONS.md`, `STREAMLIT_REMOVAL.md`,
  `docs/03-grammaire-des-modules.md`, `docs/04-modules-partages-entre-sources.md`,
  `docs/references/`. Effet de bord non vu au moment de la suppression : le
  `CLAUDE.md` de `saas/web/` invoque toujours « la grammaire des modules, neuf
  rangs » que plus personne ne peut lire. Le ticket 01 de la carte refonte
  inventorie ce que chacun portait ; ce qu'on reconstruit se décide dans le
  ticket 05 de cette même carte, `.scratch/refonte/issues/05-carte-du-savoir.md`.

## Trouvé pendant l'état des lieux (ticket 01 de la carte refonte, 2026-09-08)

Rien de tout ça n'était demandé. Aucun de ces points n'est une décision, donc
aucun ne devient un ticket de la carte — mais aucun ne doit se perdre. Détail
et commandes de reproduction : `.scratch/refonte/etat-des-lieux.md`.

- **32 worktrees, 8,6 Go dans `.claude/worktrees/`** — plusieurs portent
  l'**ancienne** arborescence (`saas/worker/`, `saas/core/`, `scripts/`), des
  chemins qui n'existent plus sur `main`. Effet mesuré : une recherche
  récursive de `build_report` renvoie une vingtaine de résultats venant tous de
  worktrees périmés avant d'atteindre le vrai code. C'est une cause matérielle
  de « je n'arrive plus à voir où sont les problèmes ». Un est marqué
  `prunable`. **Rien n'a été supprimé** — un worktree peut porter du travail
  non fusionné, ça se regarde avant. `git worktree list`, `du -sh
  .claude/worktrees`.

- **Deux prototypes non suivis par git, importés par un fichier suivi et
  modifié** — `components/proto-parcours-themes.tsx` (491 l.) et
  `components/prototype-switcher.tsx` sont en `??`, mais
  `saas/web/app/labels/page.tsx` (en `M`) les importe l. 59-60. Ils sont bien
  gardés derrière un paramètre d'URL et invisibles sans lui, et `npx tsc
  --noEmit` passe **parce que les fichiers sont là** : committer
  `app/labels/page.tsx` sans eux casserait le build. Même piège que la règle
  `CLAUDE.md` §7 sur les pages de contrôle, sur un autre chemin.

- **`components/comparaison.tsx` (479 l.) n'est monté nulle part** — il exporte
  `Comparer`, qu'aucun fichier n'importe. Des commentaires de `ecart.tsx`,
  `channel-dash.tsx` et `channels.ts` continuent de parler du « module
  Comparer » comme s'il existait. Listé, pas supprimé.

- **Aucun email hebdomadaire n'est envoyé** — `saas/emailing/` (`render.py`,
  `send.py`) n'est atteint que par `collecte/automatisation/run_weekly.py`, que
  personne n'appelle ; `saas/collecte/CLAUDE.md` l. 73 le dit déjà (« pas
  encore câblé au cron »). `fetch_all.py` ne contient aucune référence à
  `emailing`. À savoir avant toute discussion sur « le rapport hebdo arrive par
  mail ».

- **Deux chiffres invoqués dans `.scratch/refonte/map.md` ne se reproduisaient
  pas** — « 6 appels `_call_gemini` » (il y en a **3** : l. 1470, 1612, 3178 ;
  le 6 comptait la définition et deux commentaires) et « 425 mentions de
  label/theme » (la mesure honnête est **670 lignes sur 4 775, 14 %**, pour 809
  occurrences). Corrigés dans la carte. Rappel de `CLAUDE.md` §7 : un seuil
  invoqué de mémoire se vérifie avant d'être invoqué.

- **`saas/web/app/actions.ts` (1 840 l., 39 actions serveur) est le plus gros
  fichier du web** — plus gros que `channels.ts` (1 637) et `report.ts` (973).
  Il n'apparaissait dans aucune note du projet. `channels.ts` porte en plus des
  lectures qui n'ont rien à voir avec un canal (`getLabelsData`,
  `getThemeEvenements`, `getThemeObjectifs`, `getConversionCategories`).

## Thèmes (issu du grill du 2026-09-07, écarté de la carte wayfinder « Thèmes : démontrer le vrai bénéfice »)

- **Export par thème** — écarté du chantier "vrai bénéfice des thèmes" pour
  ne pas en diluer le périmètre (UX + workflow, pas de nouvelle fonctionnalité).
  Rien n'existe aujourd'hui côté produit. À cadrer avant de construire : qui
  l'utilise (client ou agence), quel format (CSV/PDF), quel contenu (liste
  brute des campagnes/posts du thème, ou aussi les chiffres agrégés — dépense,
  ROAS, conversions).
- **Conversions par thème : élargir au-delà de l'événement GA4 principal** —
  `insights.py::build_matrix` ne calcule le revenu que pour l'événement de
  conversion principal choisi sur `/conversions`. L'élargir à plusieurs
  événements par thème touche le backend, donc écarté du même chantier.

## Reporté par David le 2026-09-08 (ticket `.scratch/refonte/issues/07`)

- **Récolter les mots-clés Google Ads.** Aucune table ne les porte aujourd'hui
  (rien dans `supabase/migrations/`), alors qu'ils sont la vraie nuance Google ↔
  Meta. Ce n'est pas un affichage à faire, c'est une récolte à ajouter. Le
  gabarit de plateforme n'a pas besoin de changer pour les accueillir : un
  mot-clé est le **rang 5** de Google (son détail ligne par ligne), au même titre
  que l'adset chez Meta.
- **Brancher TikTok.** *« On sait qu'on va ajouter, mais on va attendre d'avoir
  une excellente structure avant d'ajouter. »* Le critère d'entrée d'une
  plateforme est écrit dans le ticket 07.

## Reporté par David le 2026-09-09 (ticket `.scratch/refonte/issues/12`)

- **Comparer deux thèmes côte à côte.** Le bandeau de commandes accepte
  plusieurs thèmes, et deux thèmes cochés **s'additionnent** (décision du ticket
  12). David voulait aussi pouvoir les opposer — deux courbes, deux colonnes —
  et l'a reporté lui-même : *« séparer serait super […] mais cela devrait être
  un autre module, comme sur GA4. Cela devrait être à faire plus tard, car nous
  avons déjà beaucoup de choses, et cela est pour des experts. »* Ce n'est donc
  **pas** une option du filtre — un filtre qui compare et un bloc qui compare
  seraient deux endroits pour une même lecture, exactement le défaut mesuré au
  ticket 11 sur « ce qui marche ». C'est un module à part, à poser à côté du
  rang 3 du gabarit (ticket 07), plafonné à deux thèmes si l'UX ne suit pas
  au-delà.

## Reporté par David le 2026-09-10 (ticket `.scratch/refonte/issues/13`)

- **Récolter tous les jours, voire toutes les heures — une offre payante.** Idée
  de David : *« on pourrait faire des fetch tous les jours ou toutes les heures,
  mais c'est une idée à développer que nous n'allons pas développer dans
  refonte. »* Ce que l'outil sait déjà faire : le cron tourne **tous les matins**
  (`weekly-fetch.yml`, `cron: "0 7 * * *"`) et `_due_today` écarte simplement les
  comptes dont ce n'est pas le jour — donc une cadence quotidienne est un
  changement de réglage, pas d'infrastructure. Deux conséquences à trancher le
  jour où on le fera : ça **abîme la promesse « je travaille une fois par
  semaine »** (David l'a noté lui-même), et **le rapport cesse d'être un point
  fixe** — c'est le prix de l'option, il faudra le dire au client qui la prend.
  Place tarifaire mesurée au ticket 02 : entre 49 € et 159 $.

## Relevé en chemin le 2026-09-11 (ticket `.scratch/refonte/issues/16`)

- **`user` ne nomme pas une personne, il nomme un compte — 43 fois.**
  `app/actions.ts` écrit partout `const user = { id: compte.uid };` puis
  `user_id: user.id`. La valeur est le **compte regardé**, jamais la personne
  connectée. C'est ce qui fait marcher tout le partage, et c'est écrit avec le
  mot qui dit le contraire. Le piège est armé pour la prochaine édition : écrire
  `auth.getUser()` là où on croit lire « l'utilisateur » **casserait le partage
  en silence** — la ligne partirait sous l'identité de l'invité, invisible au
  propriétaire, et aucune erreur ne serait levée. Renommer (`compteId`, ou passer
  `compte.uid` directement) est mécanique et sans risque ; à faire quand on ouvre
  `actions.ts` pour la colonne `author_id`, pas avant. Le vocabulaire juste est
  déjà dans `CONTEXT.md` : **Compte** ≠ **Propriétaire** ≠ **Membre**.

## Relevé en chemin le 2026-09-21 (ticket `.scratch/parcours-themes/issues/14`)

- **Le `.env` à la racine vise une base Supabase qui n'existe plus.** Son
  `SUPABASE_URL` porte un hôte **qui ne résout pas** (`socket.gethostbyname` →
  `Errno 8`), alors que le `NEXT_PUBLIC_SUPABASE_URL` de `saas/web/.env.local`
  résout. Conséquence : **aucun script Python local n'atteint la base** —
  `build_report.py` lancé à la main, un harnais qui voudrait lire du réel, une
  requête de vérification. Ce n'est qu'un fichier local, gitignoré, donc rien
  n'est cassé en production (GitHub Actions porte ses propres secrets) ; mais
  tant qu'il n'est pas remis à jour, toute vérification côté Python doit passer
  par l'éditeur SQL de Supabase, à la main. À noter aussi : `app_secrets.secret`
  résout `"supabase.service_role"` en `SUPABASE_SERVICE_ROLE`, quand le `.env`
  écrit `SUPABASE_SERVICE_ROLE_KEY` — les deux noms ne se rencontrent jamais.

## Relevé en chemin le 2026-09-21 (ticket `.scratch/parcours-themes/issues/15`)

- **Une invitation donne par défaut le droit de tout reclasser.**
  `dashboard_members.role` est `NOT NULL DEFAULT 'editor'` (`equipe_partage.sql`)
  et `equipe-manager.tsx` ouvre sur `useState<"editor" | "viewer">("editor")`.
  Inviter quelqu'un sans toucher au sélecteur lui donne « reclasse les campagnes,
  choisit les priorités » — sur le compte de quelqu'un d'autre. Le sens sûr est
  l'inverse : on donne la lecture, on **accorde** l'écriture exprès. Coût : une
  migration (le `DEFAULT`) plus une ligne de TSX ; les invitations déjà posées ne
  bougent pas — les rétro-basculer serait retirer un droit dans le dos de
  quelqu'un, ça se décide à part.
- **Le sélecteur de rôle décrit un geste qui n'existe plus.** L'aide de
  *Peut agir* dit « coche les actions, reclasse les campagnes, choisit les
  priorités » (`equipe-manager.tsx`). Cocher une action est parti avec les
  recommandations le 2026-09-21. À corriger en même temps que le défaut.
- **`conversions-themes.tsx` confond « pas maintenant » et « pas toi ».**
  Trois `disabled={pending || !d.peutEditer}`. `pending` est transitoire — grisé
  est juste. `!peutEditer` ne revient jamais sur ce compte — le contrôle doit être
  **absent**. La règle est écrite au ticket 15 de `parcours-themes` ; c'est le
  seul endroit du dépôt qui la viole aujourd'hui, la page Thèmes ne gérant pas le
  rôle du tout.

---

## Ce que la refonte Meta Ads met de côté (2026-09-28)

Déposé en chartant [la carte du dashboard Meta Ads](.scratch/meta-ads/map.md).
Rien ici n'est abandonné : c'est ce qu'on reprend quand la base est propre.

- **Le thème, et la seule chose qu'il faisait bien.** Il part de tout le produit
  parce qu'il ajoutait une étape à chaque geste sans jamais être fini (David :
  « on se marche sur les pattes et ça ne veut plus rien dire »). Mais il **réduisait
  quarante campagnes à cinq sujets**, et c'est un vrai problème qui revient intact
  le jour où on rouvre le rapport hebdo. Ce qui existait et qui est mesuré :
  l'étiquette à la main sur `/labels`, les thèmes prioritaires
  (`insight_feedback`, clé `priority_label:<nom>`), la vue `theme_regroupement`,
  `theme_objectifs`, `theme_ga4_events`, et les ADR 0001, 0002, 0003 qui le
  cadraient. Avant de le réinventer, relire pourquoi il a échoué : il exigeait un
  travail manuel du client **avant** que le produit lui serve à quelque chose.
  **Les étiquettes posées par les clients ne sont pas archivées** : la `998`
  les détruit sans copie (David, 2026-10-01 : « rien, on perd »). Si le thème
  revient, il repart de zéro — une table `archive_labels` remplie juste avant
  les `DROP` aurait coûté quelques lignes, c'est l'idée écartée.
- **Le rapport hebdo est vide et doit se refaire.** La page `/` garde les trois
  dates, le verdict, la frise et les chiffres du compte ; l'anneau, le carrousel
  et les cartes sont partis sans remplacement (décision assumée : « on met vide,
  il n'y a rien qui apparaît »). La question qui reste ouverte est celle du pivot :
  **par quoi le rapport découpe-t-il ce qui a bougé**, maintenant que ce n'est plus
  le thème ? La campagne est le candidat évident et le mauvais — quarante cartes
  n'est pas un rapport, c'est un export.
- **Trier les campagnes par leur objectif déclaré.** `fetch_campaign_budgets`
  demande déjà `objective` à l'API Meta (`saas/collecte/meta/ads/budgets.py`, `recuperer`)
  et **ne l'écrit nulle part** : `meta_campaign_config` n'a pas la colonne. On jette
  donc, depuis le début, l'information qui dirait quelles métriques ont un sens pour
  quelle campagne. Écarté maintenant pour ne pas compliquer (la bascule reste libre,
  toutes les campagnes dans les trois modules), mais la donnée est à un `ADD COLUMN`
  de distance.
- **Le dashboard organique / Instagram.** La moitié « DASHBOARD 2 » du brief, mise
  de côté entière. Trois trous déjà mesurés, pour ne pas refaire le travail :
  **(1)** `followers_history` existe, mais **la portée de la page n'est récoltée
  nulle part** — seulement la portée par post ; **(2)** `instagram_organic_posts`
  porte `likes, comments, saved, reach, views, follows` : pas de partages, pas de
  visites de profil, pas de clics sur le lien, donc la catégorie « Croissance » du
  brief n'a presque aucune donnée ; **(3)** **les stories n'existent nulle part**,
  et l'API ne les rend que sur une fenêtre courte — chaque jour sans job planifié
  est un jour d'historique perdu définitivement, et ça ne se rattrape pas.
- **Le revenu réel, mesuré par GA4.** `docs/adr/0010` interdit la jointure GA4 ↔
  Meta par nom de campagne, et donc aussi le revenu. C'est une perte réelle : Meta
  ne connaît pas le chiffre d'affaires. Ce qui manque n'est pas l'envie, c'est une
  **clé fiable** entre les deux mondes — pas un nom d'UTM saisi à la main.
- **Trois questions sur l'API Meta que seule une mesure réelle tranchera.** La
  recherche du 2026-09-28
  ([rapport](.scratch/meta-ads/recherche/metriques-par-asset.md)) a buté sur trois
  points que la documentation ne dit pas : **(1)** ce que l'API rend comme
  ventilation par asset pour une annonce à **créa unique** (ni oui, ni non, ni
  exemple) ; **(2)** si `time_increment=1` se combine à un breakdown d'asset — donc
  s'il peut exister une courbe quotidienne par asset ; **(3)** le mode d'échec d'une
  combinaison de breakdowns non supportée, rejet total ou troncature silencieuse
  (le second est le dangereux, et c'est celui que Google Ads pratique sur
  `change_event`). Aucun ne se règle par de la lecture : il faut un appel réel sur
  un compte branché. À faire seulement si le niveau asset revient au programme.
- **Une famille de breakdowns Meta non documentée.** `flexible_format_asset_type`,
  `creative_automation_asset_id`, `gen_ai_asset_type`, `media_type`,
  `media_text_content` existent dans l'énumération de référence de l'API mais
  n'apparaissent nulle part dans le guide : ni définition, ni métriques admises, ni
  périmètre. C'est probablement la voie des annonces Advantage+ / flexible format.
  Non documenté = inutilisable en l'état, mais c'est là qu'il faudra regarder le jour
  où Advantage+ compte pour un client.
- **La portée et la fréquence du dashboard Meta** (ticket 07, 2026-10-01).
  Retirées de la vue Notoriété, qui garde impressions et CPM. David : « on a
  meilleur temps de ne pas la prendre ». Ce qui est établi, pour ne pas refaire
  l'analyse : la portée compte des personnes uniques, **dédupliquées par Meta sur
  la période demandée** (« saw your ads at least once », « This metric is
  estimated », référence Insights) — la somme des portées journalières est donc
  fausse dès qu'une personne revient. Pulse ne récolte aujourd'hui que la portée
  par annonce et par jour. Les deux voies honnêtes : récolter la portée par jour
  **au niveau** compte / campagne / ad set (une courbe juste, trois appels de
  plus), et la portée **de la période** pour des raccourcis fixes (un chiffre
  juste, une période sur mesure à « — »). Au-delà de 13 mois, Meta ne la rend
  plus ventilée.
- **Laisser le client choisir ce qui compte comme conversion** (ticket 07,
  2026-10-01). Pour l'instant Pulse affiche ce qu'Ads Manager affiche
  (« Résultats »). Choisir un type d'action (achat, lead…) parmi ceux que Meta
  rend est possible plus tard sans re-récolter, si les types d'action sont
  stockés — la table `meta_ads_actions` proposée par la recherche 04.
- **Six questions sur l'API Meta que la documentation ne répond pas.** Relevées par
  la recherche du 2026-09-28
  ([rapport](.scratch/meta-ads/recherche/champs-api-meta.md)), et notées parce
  qu'elles reviendront : **(1)** aucun exemple JSON avec `actions` n'existe sur
  developers.facebook.com — 8 pages vérifiées, la forme connue est **déduite des
  types**, pas copiée ; **(2)** la page `AdsInsightsResult` rend 404, alors que
  `objective_result_rate` est peut-être la meilleure réponse à « quelle est LA
  conversion » ; **(3)** `cost_per_conversion` n'a aucune description ; **(4)** la
  fenêtre d'attribution par défaut d'un ad set neuf n'est pas documentée ; **(5)** le
  tier d'accès de l'app Pulse est inconnu et il change le plafond de quota ;
  **(6)** l'expansion de champs sur `creative` n'est vérifiable qu'avec un jeton.
- **La page d'arrivée saisie à la main par campagne** (ticket 14, 2026-10-03).
  `landing_url` sur `meta_campaign_config` / `google_campaign_config`, saisie sur
  `/labels`, servait à « comprendre ce que la campagne VEND » pour des conseils.
  Partie avec son écran (David : « on n'en a plus du tout besoin ») ; la `998`
  détruit la colonne, sans archive. Ce qu'on garde de l'idée : l'adresse vient
  désormais de la créa Meta, **annonce par annonce** — une saisie par campagne
  était au mauvais niveau, deux annonces d'une campagne pouvant envoyer vers
  deux pages. Google la répartit entre `final_urls` et les extensions : à
  regarder le jour où Google entre dans le socle.

## Relevé en chartant la carte « récolte » (2026-10-07, `.scratch/recolte/map.md`)

- **La page Facebook organique.** Rien ne la récolte aujourd'hui : Pulse lit
  Meta Ads et Instagram, pas la page Facebook. Les permissions demandées à Meta
  (`saas/web/app/api/oauth/meta/start/route.ts`) n'y suffisent pas — il
  faudrait vraisemblablement `pages_read_engagement` et `read_insights` (à
  vérifier dans la doc Meta), donc une nouvelle revue d'app. Sa place est
  prévue : `saas/collecte/meta/organique/facebook/`.
- **Les données d'un compte déconnecté** : gardées, masquées ou supprimées ?
  Rien ne le décide.

## Relevé sur la carte « Instagram » (2026-11-03, `.scratch/instagram/map.md`)

- **Relever les posts jeunes heure par heure.** David veut voir « comment un
  post fonctionne » à son démarrage : « on se la note et on voit comment
  faire ». L'API ne rend qu'un cumul `lifetime`, aucune courbe
  (`.scratch/instagram/issues/03-quand-les-chiffres-d-un-post-se-figent.md`) :
  une courbe horaire n'existe que si Pulse relit lui-même chaque post jeune
  toutes les heures — 24 passages par jour, 24 fois le relevé quotidien
  retenu, et le cron GitHub ne garantit pas l'heure de départ. Écarté pour
  l'instant au profit d'un relevé par jour de J+0 à J+7
  (`.scratch/instagram/issues/05-garder-l-historique-d-un-post.md`). À
  reprendre si les relevés quotidiens ne suffisent pas à lire le démarrage
  d'un post.
- **Écarter un post à la main.** Un post de concours, ni boosté ni hors
  norme, fausse la lecture et aucun filtre ne l'attrape. Le geste « écarter
  ce post », avec une note écrite par le client, est laissé de côté : « pour
  l'instant c'est un en trop » (David, 2026-11-03). Seuls deux filtres
  existent, « sans les boostés » et « sans les hors norme »
  (`.scratch/instagram/issues/08-ecarter-un-post.md`). À reprendre si un
  client bute sur un post qu'aucun des deux n'écarte.
- **Où pousser le passage au payant.** David veut lister les endroits où un
  compte gratuit pourrait être invité à acheter : « les appels à faire les
  achats, ça faudrait qu'on se les mette quelque part, pour voir où on
  pourrait appuyer » (2026-11-06). Point de départ : ce que le gratuit n'a
  pas, c'est **l'historique antérieur à son arrivée** — il démarre à 10
  posts et grandit avec chaque post publié
  (`.scratch/instagram/issues/18-le-compte-gratuit-a-10-posts.md`). La page
  `/instagram` elle-même n'en porte aucun : elle dit le fait (« 3 Reels, il
  en faut 6 pour situer un post »), pas l'offre. À reprendre avec l'offre.
- **Bug de production : les abonnés Instagram sont figés au 2026-09-04.**
  Plus rien n'écrit `followers_history` depuis le départ de l'Edge Function
  `fetch-followers` (`7f188f3`) ; la page `/instagram` actuelle lit cette
  table (`saas/web/lib/channels.ts`) et affiche donc un chiffre vieux de deux
  mois sans le dire (constaté le 2026-11-06,
  `.scratch/instagram/issues/16-l-etat-des-abonnes-en-base.md`). La nouvelle
  page le règle par le relevé du compte ; d'ici là, la page actuelle ment.
- **Les stories Instagram.** Sorties du chantier de la page `/instagram`
  (David, 2026-11-06) : non récoltées, Instagram ne les garde que 24 h, et
  les garder exige le webhook `story_insights` (Facebook Login). La
  ventilation du compte les compte déjà (`STORY` dans `reach` et
  `total_interactions`). À reprendre comme un chantier à part si un client
  les demande (`.scratch/instagram/issues/02-ce-que-l-api-donne-d-un-post.md`).
  **2026-11-25 — chantier ouvert** à la demande de David :
  `.scratch/instagram-stories/map.md` (relevé horaire + webhook, regroupées
  par jour, intégrées à `/instagram`).
- **L'onglet Organique de l'hebdo, aux mots de la page Instagram.** La spec
  `/instagram` fixe le vocabulaire (post type, place, format, hors norme,
  boosté) ; l'hebdo doit le reprendre quand il parle d'Instagram (David,
  2026-11-06, `.scratch/instagram/spec.md` § Vocabulaire). Refaire l'onglet
  est un chantier à part.

## Google Ads — reporté par la revue de code de la construction (2026-11-30, `.scratch/google-ads/`)

- **Valeur NULL sur une seule ligne → « — » sur toute la sélection.** Une
  seule ligne d'insights sans `conversions_value` récoltée efface la valeur
  et le ROAS de toute la période choisie (`contenuPage`,
  `saas/web/lib/google/lecture.ts`). C'est la règle « jamais une somme
  partielle », mais son effet réel dépend de la fréquence de ces lignes : à
  confirmer au premier passage du worker (ticket 11), avant d'y toucher.
- **La date du journal des changements est invisible pour un membre invité.**
  La RLS de `couverture_recolte` ne la lui ouvre pas, donc il ne voit pas
  depuis quand le journal Google est lu. Décision de David : l'ouvrir en
  lecture aux invités, ou laisser comme c'est.
- **`|| 0` sur des colonnes NOT NULL DEFAULT 0** (`saas/web/lib/google/donnees.ts`,
  `saas/data/fetch_data/sources/google/ads/fetchers/campaigns.py`). Sans
  effet aujourd'hui (la colonne ne peut pas être NULL), mais le geste se lit
  comme « une absence vaut zéro » (`CLAUDE.md` §7). Héritage documenté ; à
  retirer quand on repasse sur ces lectures.
- **Refactors sans changement de comportement, laissés hors revue.** Les
  étapes de `recolter` (`saas/data/fetch_data/sources/google/ads/sync.py`)
  écrites une à une au lieu d'une table d'étapes ; `lib/google/lecture.ts` à
  scinder (il porte vues, période, totaux et règle de valeur) ; le Data
  Clump `{ debut, fin, aujourdhui, campagne }` qui voyage de module en module
  et mériterait un type « sélection ».
- **Étendre les vues enregistrées à Meta.** La page Google garde ses filtres
  sous un nom (`saas/web/lib/google/vues.ts`, table `vues_enregistrees`,
  section 3nonies du SQL). La table porte déjà une colonne `page` pour
  accueillir `meta` sans migration ; reste un `lib/meta/vues.ts` (les
  paramètres de `lienMeta`, la période glissante des raccourcis Meta) et le
  composant sous le Bandeau Meta. Demande de David (2026-12-01) : « une fois
  qu'on a fait nos filtres, on peut les garder ».

## Relevé en chemin le 2026-11-10 (ticket `.scratch/google-ads/issues/05`)

- **Choisir la conversion affichée sur la page Google.** La première version
  montre la colonne « Conversions » de Google seule ; David veut pouvoir
  choisir ensuite entre « Conversions », « Toutes les conv. »
  (`all_conversions`) et « Conv. après affichage » (`view_through_conversions`).
  Les trois sont récoltées dès la première version, dans la même requête : il
  ne restera que l'écran à construire, et le libellé à aligner sur Google.

## Relevé en chemin le 2026-11-10 (ticket `.scratch/google-ads/issues/06`)

- **Détailler les autres types Google au niveau des quatre types nommés.**
  Shopping (le détail par produit), App (les installations), Local (les visites
  en magasin), Hotel, Demand Gen : la première version les range sous
  « Autres types » avec le seul socle commun. David veut qu'ils aient un jour
  **autant de détail** que Search, PMax, Display et Vidéo — à reprendre dès
  qu'un compte réel y dépense (aucun au relevé du 2026-11-10, ticket 03). Leur
  dépense n'a jamais quitté les totaux.

## Relevé en chemin le 2026-11-10 (ticket `.scratch/google-ads/issues/07`)

- **Une page YouTube organique.** La chaîne YouTube d'un client — abonnés,
  vues, vidéos publiées —, sur sa propre page, comme Instagram : aucun
  contenu payant. Les annonces vidéo restent sous Google Ads, type « Vidéo ».
  David : « YouTube, il faudra aussi l'avoir en organique ».

## Relevé en chemin le 2026-11-10 (ticket `.scratch/google-ads/issues/08`)

- **L'analyse propre à chaque type de campagne Google**, un type à la fois.
  David : « l'explication par type, on la met de côté, on va devoir la faire
  une par une ». Search : mots-clés et termes de recherche ; PMax : audiences
  (mesurabilité à vérifier dans l'API, sinon groupes d'éléments et réseaux) ;
  Display : les emplacements qui amènent le plus de trafic ; Vidéo : vues,
  taux de vue, CPV et la courbe des quartiles (« où le public décroche »),
  « au même niveau » que les autres. Une première forme — la Comparaison qui
  compare les éléments propres au type filtré — a été maquettée puis écartée
  (`.scratch/google-ads/issues/08`).
  - _Vérifié par l'essai réel le 2026-11-10 (`.scratch/google-ads/issues/10`)_ :
    **PMax par audience n'est pas mesurable** — les signaux d'audience
    (`asset_group_signal`) rejettent toute métrique ; PMax se lit par groupe
    d'éléments et par réseau (`segments.ad_network_type`). Les emplacements
    Display rendent impressions, clics et coût, ceux de PMax les impressions
    seules. Quartiles : rendus sur Vidéo et Display, absents sur PMax.
    Volumes sur 90 jours, compte principal : 20 800 lignes élément PMax ×
    jour, 8 400 mot-clé × jour, 8 700 termes.
  - _2026-11-11_ : **Search sort d'ici** — son Analyse (mots-clés, termes de
    recherche, mots récurrents) entre dans la carte `google-ads` (tickets 17
    et 18). David : « on est censé le faire maintenant ». PMax, Display et
    Vidéo restent ici.

## Relevé en chemin le 2026-11-10 (ticket `.scratch/google-ads/issues/12`)

- **Ouvrir un Groupe d'éléments PMax dans le Panneau latéral** — ses titres,
  descriptions, images et vidéos. Écarté de la première page Google : comme
  chez Meta, seul « Lire » sur une annonce ouvre le panneau, et un Groupe
  d'éléments n'est pas une annonce. David : « pour l'instant, les panneaux,
  on va pas aller plus en détail ». À reprendre avec l'analyse PMax
  ci-dessus — les éléments y ont leurs chiffres (`asset_group_asset`).

## Relevé en chemin le 2026-11-11 (ticket `.scratch/google-ads/issues/18`)

- **Choisir librement les deux axes du nuage de l'Analyse Search.** La
  première version n'a que trois préréglages, ceux du Sélecteur de vue
  (Notoriété, Trafic, Conversion). David hésitait entre « un simple déjà » et
  « le fait qu'on peut choisir » ; on commence par le simple.
- **Le choix des actions de conversion sur toute la page Google** (cartes,
  Tendance, Comparaison), et pas seulement dans l'Analyse Search où il existe
  dès la première version. Rejoint l'entrée du 2026-11-10 (choisir la
  conversion affichée) et la même entrée côté Meta.
- **Grouper les termes de recherche par mot récurrent, fait par Pulse**
  (« gratuit » : nombre de termes, coût, conversions ; mots du mot-clé et mots
  de liaison FR/DE/EN écartés). En attente : on part sur les catégories de
  Google ; il revient si l'essai réel (`.scratch/google-ads/issues/19`)
  montre qu'elles ne font pas ressortir un tel mot.

## Relevé en chemin le 2026-11-11 (ticket `.scratch/google-ads/issues/20`, idée de David pendant la maquette)

- **Un nuage des meilleurs mots-clés, filtrable par campagne**, dans la
  section Search de l'Analyse. Aujourd'hui le nuage Performance descend des
  campagnes aux éléments sans niveau « mots-clés », et seul l'onglet Étendue
  montre un point par mot-clé. La donnée existe par jour
  (`keyword_view`, ticket 17). Point ouvert : « meilleurs » selon quoi —
  Pulse ne classe pas (`CLAUDE.md` §1), donc le nuage montre tous les
  mots-clés de la vue, et le filtre campagne (ou groupe d'annonces) les
  resserre.
- **Une carte des termes de recherche reliés à leur catégorie, façon
  Obsidian.** Un nœud par catégorie de termes de Google, ses termes reliés
  autour, une couleur par catégorie, la taille selon les clics : on voit d'un
  coup d'œil quelles catégories pèsent le plus. Filtrable par campagne, ou
  par groupe d'annonces si Google le permet. « Juste des couleurs », un
  écran joli à lire, sans jugement. À faire **après** la première Analyse
  Search. Ce que l'essai réel (`.scratch/google-ads/issues/19`) en dit déjà :
  - **par campagne : oui**, vérifié (`campaign_search_term_insight`, une
    campagne par requête) ; par groupe d'annonces : écrit dans la doc
    (ticket 18), **pas essayé** ;
  - les termes d'une catégorie se lisent, mais **une requête par
    catégorie** (≈ 960 catégories sur 90 jours pour le compte A) : à
    récolter pour les catégories qui pèsent, pas toutes ;
  - une catégorie ne liste qu'une partie de ses termes (termes masqués), et
    la catégorie fourre-tout (≈ 16 % des clics) n'en liste aucun : la carte
    le dit, elle ne fabrique pas les liens manquants (`CLAUDE.md` §7) ;
  - pas de coût par catégorie ; un même sujet y apparaît une fois par langue.

## Relevé en construisant les rôles Google Ads (2026-12-09, ticket 15)

- **Le membre doit savoir qui est le propriétaire.** Aujourd'hui, la page Équipe
  d'un membre dit seulement « Tu regardes le compte de quelqu'un d'autre ».
  David : « la personne sait qui c'est le propriétaire, pour si jamais une
  question ». À montrer : son nom et son adresse, sur la page Équipe et dans le
  choix du compte.
- **Plusieurs propriétaires sur un même compte.** David évoque « le ou les
  propriétaires, si on a plusieurs ». Aujourd'hui, `CONTEXT.md` n'en prévoit
  qu'un (« la seule à gérer les invitations et les rôles »). En ajouter un
  change la définition du compte, des invitations et de la RLS (`a_acces()`,
  `peut_editer()`) : à cadrer par un grilling avant toute construction.
