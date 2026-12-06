// ── LE MODULE D'INFORMATION DU MODULE CLUSTERS ──────────────────────────────
//
// Ticket 17 : « Comment lire ce module, et ce qu'on peut en faire », le texte
// de la maquette v15 repris tel quel (décisions de David du 2026-12-06,
// ticket 12). Pulse explique les marches possibles, il ne désigne jamais un
// cluster ni une action — « Pulse ne conseille rien » (`CLAUDE.md` §1) : on
// apprend à lire, on ne prescrit pas. Le premier bloc décrit déjà la carte et
// la mini-carte du ticket 18, et le dernier les rôles du ticket 15 : le texte
// validé est celui du module entier.

const BLOC = "min-w-0 rounded-[10px] border border-line px-3 py-2.5 text-[12.5px] text-ink";
const LISTE = "ml-4 mt-1 space-y-1.5";

export function GuideClusters() {
  return (
    <details open className="min-w-0 rounded-2xl border border-line bg-white p-4">
      <summary className="cursor-pointer text-[12.5px] font-semibold uppercase tracking-[0.06em] text-muted">
        Comment lire ce module, et ce qu&apos;on peut en faire
      </summary>
      <p className="mb-2 mt-1 text-[12.5px] text-muted">
        Pulse explique les marches possibles ; il ne choisit pas de cluster à ta place. C&apos;est toi qui décides lequel est intéressant.
      </p>
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))]">
        <div className={BLOC}>
          <h4 className="mb-1.5 text-[13.5px] font-semibold">Lire le graphe</h4>
          <ul className={`${LISTE} list-disc`}>
            <li>
              <b>Un disque = un cluster</b> : un paquet de termes de recherche que Google range ensemble par le sens. Sa taille = ses impressions, sa couleur = le
              cluster.
            </li>
            <li>
              <b>Sa place</b> : près des termes qui s&apos;écrivent comme les siens. Les axes ne mesurent rien ; seul le voisinage compte.
            </li>
            <li>
              <b>La mini-carte</b> : chaque cluster en impressions × clics. <b>Plus haut et plus à droite = plus vu et plus cliqué.</b> Les pointillés : CTR de 5 % et
              de 20 %. ◆ = un mot-clé, à sa place dans le cluster choisi.
            </li>
            <li>
              <b>La vue</b> suit l&apos;objectif de la campagne et règle les colonnes : Notoriété (impressions, CPM, CTR), Trafic (clics, CTR, CPC), Conversion (la
              conversion choisie).
            </li>
          </ul>
        </div>
        <div className={BLOC}>
          <h4 className="mb-1.5 text-[13.5px] font-semibold">En haut, les clusters : trois marches</h4>
          <ol className={`${LISTE} list-decimal`}>
            <li>
              <b>Un cluster intéressant, qu&apos;aucun mot-clé ne vise</b>. <i>Regarde</i> : son volume sur la mini-carte, le constat « aucun mot-clé ne vise ce
              cluster », la colonne Ciblage, puis ses termes dépliés. <i>Marche possible</i> : faire d&apos;un de ses termes un mot-clé exact. <i>Piège</i> : les
              petits nombres (50 % de CTR sur 2 impressions ne disent rien).
            </li>
            <li>
              <b>Un cluster qui ne sert pas la campagne</b>. <i>Regarde</i> : ses chiffres dans la vue de l&apos;objectif. <i>Marche possible</i> : exclure ses termes
              (mots-clés négatifs). <i>Pièges</i> : un négatif bloque la recherche pour <b>tout le groupe d&apos;annonces ou toute la campagne</b> ; un négatif exact
              ne couvre pas les variantes ; Google ne détaille pas tous les termes, on n&apos;exclut que ce qu&apos;on voit.
            </li>
            <li>
              <b>Une thématique qui marche, mais qui n&apos;est pas celle de la campagne</b>. <i>Marche possible</i> : un groupe d&apos;annonces à part, si trois signes
              sont réunis : 1. assez de volume (impressions et clics) ; 2. une intention distincte, qui appelle une annonce ou une page à part (ça, c&apos;est ton
              jugement, Pulse ne le mesure pas) ; 3. rien ne le vise aujourd&apos;hui : aucun mot-clé avec un bon ciblage, et des chiffres faibles.
            </li>
          </ol>
        </div>
        <div className={BLOC}>
          <h4 className="mb-1.5 text-[13.5px] font-semibold">En bas, les mots-clés</h4>
          <ul className={`${LISTE} list-disc`}>
            <li>
              <b>Un mot-clé trop dilué</b> : il touche beaucoup de clusters et son cluster principal n&apos;a qu&apos;une petite part de ses termes (vue d&apos;ensemble
              : « Clusters touchés » et la ligne de la matrice). <i>Marche possible</i> : le resserrer (large → expression → exact). Sauf si c&apos;est voulu : son{" "}
              <b>rôle</b> le dit.
            </li>
            <li>
              <b>Des mots-clés qui se concurrencent</b> : un même terme arrive par plusieurs de tes mots-clés (« Termes ici » dépasse 100 % au total).
            </li>
            <li>
              <b>Des écarts de CPC</b> : les termes d&apos;un même cluster coûtent différemment selon le mot-clé qui les amène.
            </li>
            <li>
              <b>Une autre langue ou un autre marché</b> : la carte isole les langues ; un groupe de termes dans une autre langue se voit à part.
            </li>
          </ul>
        </div>
        <div className={BLOC}>
          <h4 className="mb-1.5 text-[13.5px] font-semibold">Les rôles du mot-clé, posés par toi</h4>
          <dl>
            <dt className="mt-1 font-semibold">Conversion</dt>
            <dd className="text-muted">Il doit amener des conversions. On le juge sur la conversion choisie.</dd>
            <dt className="mt-1 font-semibold">Trafic</dt>
            <dd className="text-muted">Il doit amener des visites, pas forcément des conversions.</dd>
            <dt className="mt-1 font-semibold">Exploration</dt>
            <dd className="text-muted">Il sert à découvrir de nouveaux clusters : qu&apos;il soit dilué est voulu.</dd>
            <dt className="mt-1 font-semibold">Marque</dt>
            <dd className="text-muted">Il protège le nom de la marque.</dd>
            <dt className="mt-1 font-semibold">Test</dt>
            <dd className="text-muted">Il vient d&apos;être ajouté, il reste à évaluer.</dd>
          </dl>
          <p className="mt-1.5 text-[12.5px] text-muted">Un seul rôle par mot-clé. Pulse ne le devine jamais : « sans rôle » tant que tu ne l&apos;as pas posé.</p>
        </div>
      </div>
    </details>
  );
}
