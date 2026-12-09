# Carte — La page Budget devient un plan

Label: `wayfinder:map`
Chartée le 2026-12-06 après un grill avec David (2026-12-01 → 06) : « refaire la
structure de la page […] pouvoir gérer ce budget et faire toute sa planification
dans le module ».

## Destination

`/couts` cesse d'être « où part ton budget » et devient **le plan de l'année
confronté à la réalité** : le client découpe son Enveloppe en Postes datés, y
range ses vraies Campagnes Meta et Google, et lit pour chaque Poste ce qu'il a
alloué, ce que les Campagnes ont planifié, l'écart, et ce qui est dépensé à ce
jour. Pulse ne conseille toujours rien : il montre le plan du client et ce qui
l'empêche d'être lu juste.

Vocabulaire : `CONTEXT.md` — **Enveloppe**, **Allocation**, **Poste**,
**Non rangées**.

## La page, de haut en bas

1. **À régler** — vit **dans le module de l'Enveloppe** : une pastille « N à
   régler » à côté de son titre, qui ouvre un tiroir à droite, les points
   groupés par Poste (prototype, 2026-12-07 : « l'Enveloppe, c'est souvent ce
   qu'on regarde »). Absente quand il n'y a rien. Un clic sur un point déplie
   le Poste, défile jusqu'à la ligne et la met en évidence. Le « ? » d'un
   planifié incomplet y mène aussi : sur un Poste, il amène à la Campagne en
   cause ; sur une Campagne, il ouvre la même explication en bulle.
   **Chaque point se lit pareil** : *cible + problème* (« Vidéo marque n'a pas
   de date de fin »), *pourquoi* (ce que ça empêche Pulse de lire), *correction*
   (le geste, et où il se fait — jamais « tu devrais »). Les cas :
   - Campagne sans date de fin — planifié inconnu ;
   - Campagne lancée une année précédente — son budget couvre aussi cette année-là ;
   - Campagne Non rangée ;
   - Poste qui déborde de ses dates à cause d'une Campagne ;
   - Enveloppe dépassée par les Allocations ;
   - écart Allocation / planifié au-delà de ±10 %.
   Ce qui se corrige **chez Meta ou Google** porte « visible ici au prochain
   passage, le … » avec la vraie date. Ce qui se saisit dans Pulse est immédiat.
2. **L'année** — à gauche l'Enveloppe (seule saisie de l'année), alloué aux
   Postes, reste à allouer, dépensé à ce jour (hors aujourd'hui). À droite la
   **dépense par Poste** dans le temps (et Non rangées), pas par plateforme.
3. **Le plan** — la frise de l'année. Chaque Poste est une barre qu'on tire et
   déplace ; ses Campagnes sont dessous, barres **fixes** aux dates déclarées
   (sans fin : barre ouverte qui s'estompe). Par Poste : Allocation · planifié ·
   écart (Allocation vs planifié, en %, neutre jusqu'à ±10 %, « tolérance 10 % »
   écrit) · dépensé à ce jour. « + Ajouter une campagne » sur chaque Poste.
4. **Non rangées** — la ligne qui fait que tout se réconcilie au franc près.

Partent : budget mensuel ÷ 12, moyenne quotidienne, l'anneau Meta/Google, la
courbe par plateforme (« ça m'intéresse pas tant que ça »).

## Décisions

- **Enveloppe → Postes → Campagnes réelles.** Pas de Prévision (campagne écrite
  dans Pulse avant d'exister) : écartée, au `BACKLOG.md`.
- **Le Poste porte son Allocation et ses dates**, saisies à la main à sa
  création. Ses dates **couvrent toujours** celles de ses Campagnes : une
  Campagne qui sort l'étend (et le signale) ; on ne le resserre pas en deçà.
  Une Campagne sans fin ne l'étend pas ; une Campagne dont le début déclaré
  précède l'année n'étend pas son début.
- **Une Campagne dans un seul Poste.** Arrêtée puis relancée dans l'année, elle
  reste dans son Poste et toute sa dépense de l'année y compte.
- **Restes à deux étages** (année, Poste), négatifs autorisés et montrés, jamais
  bloquants.
- **Planifié d'une Campagne** = budget posé chez la plateforme : total → le
  total ; journalier avec fin → journalier × jours. **Sans fin : aucun chiffre**,
  exclu de la somme, signalé. Aucune estimation (§7).
- **Aucune date posée dans Pulse** (« début retenu » écarté : trop
  d'incertitudes). Pas de `budget_remaining` pour cette version.
- **Meta, budget sur les ad sets** : le planifié de la Campagne devient la somme
  des planifiés de ses ad sets **actifs ou programmés**, chacun avec **ses**
  dates. Un ad set journalier sans fin met la Campagne en « sans fin ».
  Aujourd'hui `_budget_des_adsets` additionne tout, pauses comprises, aux dates
  de la campagne — c'est un correctif de récolte.
- Le propriétaire édite le plan ; un membre invité le lit.

## Prototype — verdict (2026-12-07)

Branche jetable `prototype/budget-plan` (`components/prototype-budget/`,
`/couts?variant=1`). Deux tours : la variante A (frise sous l'année) l'a emporté
au premier, puis la déclinaison « Tiroir » au second, avec « À régler » déplacé
dans l'Enveloppe. David : « on a une bonne base […] on gère pas mal de budget
avec ça, pas forcément besoin de plus ». Retenus tels quels : Postes repliables
et « Tout replier », « Nouveau Poste » en tête du plan, « + Ajouter une
campagne » par Poste, « Retirer » au survol, rangement des Non rangées au
survol, Allocation modifiable en ligne, barres de Poste qu'on déplace et étire,
écart lu à la couleur du planifié (détail au survol), courbe de la dépense
**cumulée** par Poste étiquetée au bout des lignes, page entièrement sur
l'année (pas de bandeau de période).

## Brouillard

Vide. La construction est découpée en tickets : [`tickets/README.md`](tickets/README.md)
(01 les Postes en base, 02 la récolte Meta des ad sets, 03 la lecture du plan,
04 la page).
