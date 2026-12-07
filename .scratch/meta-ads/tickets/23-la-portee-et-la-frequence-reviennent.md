# 23: La portée et la fréquence reviennent, par période entière

Type: task
Status: ready-for-human

Retirées de la vue Notoriété au ticket 07 (« on a meilleur temps de ne pas la
prendre ») parce que la somme des portées journalières est fausse. David les
redemande le 2026-11-16. Ce ticket prend la seconde des « deux voies honnêtes »
du `BACKLOG.md` : **la portée de la période, pour les raccourcis fixes.**

## Ce qui change

**La récolte** (`fetchers/reach.py`, `sync.py::_portee`) : à chaque passage,
`/insights` sans découpage par jour, pour les cinq raccourcis du Bandeau et
leur période d'avant (dix périodes), aux trois niveaux que le Bandeau filtre
(compte, campagne, groupe d'annonces). Trente appels par passage. Les périodes
finissent la veille du dernier Jour de travail, comme sur la page. Best-effort :
un échec ne coûte jamais la récolte des insights.

**La base** (section 28 du `000`) : `meta_reach_periods`, une ligne par
(niveau, objet, période). Créée avant la section 15.1 pour que le partage
d'équipe la prenne dès le premier rejeu.

**La page** (`lib/meta/portee.ts`, `components/meta/portee.tsx`) : dans la vue
Notoriété, sous la Tendance, le module « Qui a vu tes annonces » — la portée,
la fréquence avec ses ronds, et la ligne « impressions = personnes × fois ».
Pas de courbe : la portée d'une période n'est pas la somme de ses jours.
L'écart de la fréquence reste gris : ni bon ni mauvais, Pulse ne juge pas.

**Quand il n'y a pas de chiffre**, le module écrit pourquoi : période choisie à
la main, sélection qui n'a pas diffusé, sélection sans ID Meta, table pas
encore lue.

- [x] Harnais `../harnais/23-la-portee/` : `test_recolte.py` (16 constats) et
      `lancer.sh` (11 tests TypeScript) verts
- [x] `python3.12 -m py_compile`, `npx tsc --noEmit`, `npm run build` verts,
      18 routes
- [ ] **Pour David** : jouer la section 28 de `000_run_me_all.sql`
- [ ] **Pour David** : un passage du worker (`weekly-fetch.yml`, `user_id`),
      puis ouvrir `/meta?vue=notoriete` et comparer la portée des 7 derniers
      jours à celle d'Ads Manager sur les mêmes dates
- [ ] **Pour David** : juger le rendu — il n'a été vu sur aucun écran

## Ce qui n'a pas pu être vérifié

Aucun appel réel à Meta, aucune ligne en base, aucun rendu regardé. À lire sur
le premier passage : que `frequency` revient bien au niveau `adset`, et que la
portée du compte est celle d'Ads Manager.

## Ce que ce ticket ne règle pas

- **Une période choisie à la main n'a pas de portée.** C'est la limite de cette
  voie, écrite à l'écran. L'autre voie (une courbe par jour au niveau compte)
  reste au `BACKLOG.md`.
- **Un lien partagé d'il y a plusieurs semaines** retrouve sa portée seulement
  si la récolte était déjà passée avec ce ticket ce jour-là.
- **La carte du Sélecteur de vue** montre toujours les impressions en
  Notoriété : la portée n'y est pas, pour ne pas y écrire « — » sur une période
  à la main.
- **`JOURS_DES_PERIODES` (Python) et `RACCOURCIS` (TypeScript)** sont deux
  listes à garder égales à la main.
- **Numéro de section** : la branche `connexions/echeance` porte aussi une
  section 27 du `000`. Celle-ci est donc la 28 ; les deux se fusionnent à la main.

## Comments
