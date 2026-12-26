// Toute l'API : /api?a=<action>. Les actions qui modifient passent par POST.
import { avecBase, champs, compte, ecris, ecrisChamp, efface, effaceChamp, journal, lis, lisChamp, lisJournal, prends, reglages } from '../lib/base.js';
import { Refus, alea, cleValide, COOKIE_VIDE, egal, empreinte, fermeSession, hache, limite, lisCompte,
  ouvreSession, session, verifie } from '../lib/securite.js';
import { SUIVIS, estItm, valide } from '../lib/releves.js';

const INVITATION = 72 * 3600;
const TAILLE_MAX = 1_000_000;
const JOURS_MAX = 730;

const identifiant = v => {
  const id = String(v ?? '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._@+-]{1,99}$/.test(id)) throw new Refus(400, 'Identifiant incorrect : lettres, chiffres, point, tiret ou adresse e-mail.');
  return id;
};
const nomDe = v => {
  const nom = String(v ?? '').trim();
  if (!nom || nom.length > 60) throw new Refus(400, 'Indique un nom de 60 caractères au plus.');
  return nom;
};
const motDePasse = (v, id) => {
  if (typeof v !== 'string' || v.length < 12 || v.length > 200) throw new Refus(400, 'Le mot de passe doit faire au moins 12 caractères.');
  if (new Set(v).size < 5 || v.toLowerCase().includes(id)) throw new Refus(400, 'Mot de passe trop facile à deviner.');
  return v;
};
const saisi = v => typeof v === 'string' ? v.slice(0, 200) : '';
const ip = req => (req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || 'inconnue').split(',')[0].trim();
const public_ = c => ({ id: c.id, nom: c.nom, role: c.role });
const enregistre = (id, c) => ecrisChamp('comptes', id, JSON.stringify(c));

async function invite(id, details) {
  const t = alea();
  await ecris('invitation:' + empreinte(t), JSON.stringify({ id, ...details }), INVITATION);
  return { invitation: t };
}

/** Dit pourquoi le code manque, sans jamais montrer sa valeur. */
function codeAbsent(code) {
  if (code) return `CODE_INSTALLATION est trop court dans Vercel : ${code.length} caractères reçus, il en faut 10.`;
  const proche = Object.keys(process.env).find(k => /code.?inst|^inst.*code/i.test(k) && k !== 'CODE_INSTALLATION');
  const ou = process.env.VERCEL_ENV || 'local', version = (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7);
  return `Le serveur ne reçoit pas CODE_INSTALLATION (environnement « ${ou} », version ${version || 'inconnue'}).`
    + (proche ? ` Une variable au nom proche existe : « ${proche.slice(0, 60)} ».` : '');
}

const GET = {
  async etat({ req }) {
    const moi = await session(req);
    return { moi: moi && public_(moi), installer: !moi && !(await champs('comptes', 1)).length };
  },
  async donnees({ req }) {
    await connecte(req);
    const releves = {};
    for (const id of Object.keys(SUIVIS)) {
      const r = releves[id] = (await champs('releves:' + id, JOURS_MAX)).map(x => JSON.parse(x[1]));
      r.slice(0, -1).forEach(x => delete x.liste); // la page n'affiche que la dernière liste d'articles
    }
    return { suivis: SUIVIS, releves, traites: (await champs('traites', 5000)).map(x => x[0]) };
  },
  async admin({ req }) {
    await administre(req);
    const comptes = (await champs('comptes')).map(([id, c]) => public_({ id, ...JSON.parse(c) }));
    return { comptes, journal: await lisJournal(20), cle: Boolean(await lis('cle')) };
  },
};

const POST = {
  async connexion({ req, corps }) {
    const id = saisi(corps.identifiant).trim().toLowerCase(), qui = empreinte(id);
    await limite('ip:' + ip(req), 50);
    await limite('compte:' + qui + ':' + ip(req), 10);
    await limite('compte:' + qui, 100);
    const c = await lisCompte(id);
    if (!await verifie(saisi(corps.motdepasse), c?.hache)) {
      if (c) await journal(id, 'Échec de connexion');
      throw new Refus(401, 'Identifiant ou mot de passe incorrect.');
    }
    await efface('essais:compte:' + qui + ':' + ip(req));
    await journal(id, 'Connexion');
    return { cookie: await ouvreSession(id, c), moi: public_({ id, ...c }) };
  },
  async deconnexion({ req }) {
    await fermeSession(req);
    return { cookie: COOKIE_VIDE };
  },
  async installer({ req, corps }) {
    if ((await champs('comptes', 1)).length) throw new Refus(409, 'L’app est déjà installée.');
    const code = (process.env.CODE_INSTALLATION || '').trim();
    if (code.length < 10) throw new Refus(503, codeAbsent(code));
    await limite('installer:' + ip(req), 10);
    if (!egal(saisi(corps.code).trim(), code)) throw new Refus(401, 'Code d’installation incorrect.');
    const id = identifiant(corps.identifiant), nom = nomDe(corps.nom), mdp = motDePasse(corps.motdepasse, id);
    if ((await champs('comptes', 1)).length || await compte('installe', 60) > 1) throw new Refus(409, 'L’app est déjà installée.');
    const c = { nom, role: 'admin', hache: await hache(mdp), version: 1 };
    await enregistre(id, c);
    await journal(id, 'Installation de l’app');
    return { cookie: await ouvreSession(id, c), moi: public_({ id, ...c }) };
  },
  async rejoindre({ req, corps }) {
    await limite('rejoindre:' + ip(req), 20);
    const cle = 'invitation:' + empreinte(saisi(corps.invitation)), perime = new Refus(410, 'Ce lien n’est plus valable. Demande-en un nouveau.');
    const lue = JSON.parse(await lis(cle) || 'null');
    if (!lue) throw perime;
    const mdp = motDePasse(corps.motdepasse, lue.id), h = await hache(mdp);
    if (!await prends(cle)) throw perime; // à usage unique, même en cas d'envois simultanés
    const deja = await lisCompte(lue.id);
    if (lue.version ? deja?.version !== lue.version : deja) throw perime;
    const c = deja ? { ...deja, hache: h, version: deja.version + 1 } : { nom: lue.nom, role: lue.role, hache: h, version: Date.now() };
    await enregistre(lue.id, c);
    await journal(lue.id, deja ? 'Mot de passe réinitialisé' : 'Compte activé');
    return { cookie: await ouvreSession(lue.id, c), moi: public_({ id: lue.id, ...c }) };
  },
  async motdepasse({ req, corps }) {
    const moi = await connecte(req);
    await limite('motdepasse:' + empreinte(moi.id), 10);
    if (!await verifie(saisi(corps.ancien), moi.hache)) throw new Refus(401, 'Mot de passe actuel incorrect.');
    const { id, ...reste } = moi, c = { ...reste, hache: await hache(motDePasse(corps.nouveau, id)), version: moi.version + 1 };
    await enregistre(id, c);
    await journal(id, 'Mot de passe changé');
    return { cookie: await ouvreSession(id, c) }; // les autres appareils sont déconnectés
  },
  async inviter({ req, corps }) {
    const moi = await administre(req), id = identifiant(corps.identifiant), nom = nomDe(corps.nom);
    if (!['admin', 'membre'].includes(corps.role)) throw new Refus(400, 'Rôle inconnu.');
    if (await lisCompte(id)) throw new Refus(409, 'Cet identifiant existe déjà.');
    await journal(moi.id, 'Invitation créée pour ' + id);
    return invite(id, { nom, role: corps.role });
  },
  async reinitialiser({ req, corps }) {
    const moi = await administre(req), id = identifiant(corps.identifiant), c = await lisCompte(id);
    if (!c) throw new Refus(404, 'Compte introuvable.');
    await journal(moi.id, 'Lien de réinitialisation créé pour ' + id);
    return invite(id, { version: c.version });
  },
  async supprimer({ req, corps }) {
    const moi = await administre(req), id = identifiant(corps.identifiant);
    if (id === moi.id) throw new Refus(400, 'Tu ne peux pas supprimer ton propre compte.');
    if (!await effaceChamp('comptes', id)) throw new Refus(404, 'Compte introuvable.');
    await journal(moi.id, 'Compte supprimé : ' + id);
    return {};
  },
  async cle({ req }) {
    const moi = await administre(req), cle = 'pm_' + alea();
    await ecris('cle', empreinte(cle));
    await journal(moi.id, 'Nouvelle clé des coworks');
    return { cle };
  },
  async cocher({ req, corps }) {
    await connecte(req);
    if (!estItm(corps.itm)) throw new Refus(400, 'Article inconnu.');
    await (corps.vu ? ecrisChamp('traites', corps.itm, new Date().toISOString().slice(0, 10)) : effaceChamp('traites', corps.itm));
    return {};
  },
  async releve({ req, corps }) {
    const qui = await cleValide(req) ? 'coworks' : (await administre(req)).id;
    const r = valide(corps.suivi, corps.releve);
    const groupe = 'releves:' + corps.suivi, texte = JSON.stringify(r);
    if (await lisChamp(groupe, r.date) === texte) return { date: r.date, valeur: r.valeur, inchange: true };
    await ecrisChamp(groupe, r.date, texte);
    await journal(qui, `Relevé ${corps.suivi} du ${r.date}`);
    return { date: r.date, valeur: r.valeur };
  },
};

async function connecte(req) {
  const moi = await session(req);
  if (!moi) throw new Refus(401, 'Connecte-toi pour continuer.');
  return moi;
}
async function administre(req) {
  const moi = await connecte(req);
  if (moi.role !== 'admin') throw new Refus(403, 'Réservé aux administrateurs.');
  return moi;
}

/** Une page d'un autre site ne doit pas pouvoir agir avec la session du visiteur. */
function memeSite(req) {
  const o = req.headers.get('origin');
  if (o && (!URL.canParse(o) || new URL(o).host !== req.headers.get('host'))) throw new Refus(403, 'Origine refusée.');
  if (!/^application\/json\b/.test(req.headers.get('content-type') || '')) throw new Refus(415, 'Format attendu : JSON.');
}

async function lisCorps(req) {
  const texte = await req.text();
  if (texte.length > TAILLE_MAX) throw new Refus(413, 'Envoi trop volumineux.');
  let corps;
  try { corps = JSON.parse(texte); } catch { throw new Refus(400, 'JSON illisible.'); }
  if (!corps || typeof corps !== 'object') throw new Refus(400, 'JSON illisible.');
  return corps;
}

const repond = (statut, corps, cookie) => new Response(JSON.stringify(corps), {
  status: statut,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(cookie && { 'Set-Cookie': cookie }) },
});

async function traite(req, actions) {
  try {
    if (!reglages.configuree()) throw new Refus(503, 'La base de données n’est pas encore reliée à l’app.');
    const a = new URL(req.url, 'http://local').searchParams.get('a');
    if (!Object.hasOwn(actions, a)) throw new Refus(404, 'Action inconnue.');
    const post = actions === POST;
    if (post) memeSite(req);
    const recu = post ? await lisCorps(req) : null;
    const { cookie, ...corps } = await avecBase(() => actions[a]({ req, corps: recu }));
    return repond(200, corps, cookie);
  } catch (e) {
    if (e instanceof Refus) return repond(e.statut, { erreur: e.message });
    console.error(e);
    return repond(500, { erreur: 'Erreur du serveur. Réessaie dans un instant.' });
  }
}

const get = req => traite(req, GET), post = req => traite(req, POST);
export { get as GET, post as POST };
