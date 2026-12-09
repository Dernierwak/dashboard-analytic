// Les repères de la frise et des courbes du plan Budget. Sans directive : lus
// par les composants client ET par la page serveur (`CLAUDE.md` §8).

/** Une teinte par Poste, dans l'ordre d'affichage — celles du prototype validé. */
export const COULEURS_POSTES = ["#6d5bd0", "#0f8a8a", "#c2703d", "#b04a7a", "#5a7d2a", "#3b6fb6", "#8a6d0f"];
export const COULEUR_NON_RANGEES = "#8b8e98";
export const TEINTE_PLATEFORME = { meta: "#1a56ff", google: "#1a7a4a" } as const;
export const MOIS_FRISE = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];

export const couleurPoste = (i: number) => COULEURS_POSTES[i % COULEURS_POSTES.length];

const jourUtc = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};

/** 365 ou 366. */
export const joursDansAnnee = (annee: number) => jourUtc(`${annee + 1}-01-01`) - jourUtc(`${annee}-01-01`);

/** Rang du jour dans l'année, 0 = 1er janvier. */
export const rangDuJour = (annee: number, iso: string) => jourUtc(iso) - jourUtc(`${annee}-01-01`);

export const jourDuRang = (annee: number, rang: number) =>
  new Date((jourUtc(`${annee}-01-01`) + rang) * 86_400_000).toISOString().slice(0, 10);

export const debutsDeMois = (annee: number) =>
  Array.from({ length: 12 }, (_, m) => rangDuJour(annee, `${annee}-${String(m + 1).padStart(2, "0")}-01`));
