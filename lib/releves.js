import { Refus } from './securite.js';

const LECTURE = 'Lecture seule dans Mercalys.';
export const SUIVIS = {
  valorisation: { nom: 'Valeur du stock', court: 'Stock', ordre: 1, unite: '€', maxJours: 1,
    consigne: `Lance la valorisation du stock, ajoute le relevé du jour à l'historique et mets à jour l'app Pilotage. ${LECTURE}` },
  nonvendus: { nom: 'Stock sans vente depuis 6 mois', court: 'Non vendus', ordre: 2, unite: '€', maxJours: 8,
    consigne: `Fais le tableau des stocks non vendus depuis 6 mois et mets à jour l'app Pilotage. ${LECTURE}` },
  marge: { nom: 'Marge théorique à date', court: 'Marge', ordre: 3, unite: '%', maxJours: 35,
    consigne: `Calcule la marge théorique et le point de surbine, puis mets à jour l'app Pilotage. ${LECTURE}` },
};

// Forme attendue : 'n' nombre, 't' texte, 'd' date, 'd?' date ou rien, [objet] liste. Clé finissant par « ? » : champ facultatif
const n = 'n', t = 't';
const FORMES = {
  valorisation: { date: 'd', heure: t, valeur: n, hors70: n, vente: n, marge: n, articles: n, negNb: n, negVal: n,
    rayons: [{ r: t, v: n, nb: n, nn: n, nv: n }] },
  nonvendus: { date: 'd', valeur: n, base: n, direct: n, articles: n, top50: n,
    ages: [{ n: t, base: n, direct: n, nb: n }], liste: [{ itm: 'itm', lib: t, liv: 'd?', st: n, t: t, v: n }] },
  marge: { date: 'd', periode: t, valeur: n, theorique: n, margeRealisee: n, margeTheorique: n, ca: n, servie: n,
    indice: n, point: n, pointEuros: n, rayons: [{ r: t, ca: n, real: n, theo: n, 'cat?': n }],
    'aDate?': { du: 'd', au: 'd', jours: n, part: n, marge: n, ca: n, rayons: [{ r: t, ca: n, real: n }] } },
};

export const estDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s)
  && !isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
export const estItm = s => typeof s === 'string' && /^\d{13}$/.test(s);

const OK = {
  n: v => typeof v === 'number' && Number.isFinite(v),
  t: v => typeof v === 'string' && v.length <= 200,
  d: estDate, 'd?': v => v === null || estDate(v), itm: estItm,
};

function controle(v, forme, ou) {
  if (typeof forme === 'string') {
    if (!OK[forme](v)) throw new Refus(400, `Relevé refusé : « ${ou} » absent ou incorrect.`);
    return v;
  }
  if (Array.isArray(forme)) {
    if (!Array.isArray(v) || !v.length || v.length > 500) throw new Refus(400, `Relevé refusé : liste « ${ou} » vide ou trop longue.`);
    return v.map((x, i) => controle(x, forme[0], `${ou}[${i}]`));
  }
  if (!v || typeof v !== 'object') throw new Refus(400, `Relevé refusé : « ${ou} » incorrect.`);
  // On ne recopie que les champs connus
  return Object.fromEntries(Object.entries(forme).map(([cle, f]) => [cle.replace('?', ''), f, cle.endsWith('?')])
    .filter(([k, , facultatif]) => !facultatif || v[k] !== undefined)
    .map(([k, f]) => [k, controle(v[k], f, ou ? ou + '.' + k : k)]));
}

export function valide(suivi, releve) {
  if (!Object.hasOwn(FORMES, suivi)) throw new Refus(400, 'Suivi inconnu.');
  const r = controle(releve, FORMES[suivi], '');
  if (r.valeur <= 0) throw new Refus(400, 'Relevé refusé : valeur nulle ou négative.');
  return r;
}
