import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { lis, ecris, efface, compte, lisChamp } from './base.js';

const derive = promisify(scrypt);
const COUT = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };
export const DUREE_SESSION = 30 * 24 * 3600;
const COOKIE = '__Host-session';

export const empreinte = s => createHash('sha256').update(s).digest('hex');
export const alea = () => randomBytes(32).toString('base64url');
export const egal = (a, b) => timingSafeEqual(Buffer.from(empreinte(a)), Buffer.from(empreinte(b)));

export class Refus extends Error {
  constructor(statut, message) { super(message); this.statut = statut; }
}

export async function hache(motDePasse) {
  const sel = randomBytes(16);
  return sel.toString('base64') + ':' + (await derive(motDePasse.normalize('NFKC'), sel, 32, COUT)).toString('base64');
}

// Compte inconnu : on calcule quand même, pour que la durée ne révèle pas quels comptes existent.
const FACTICE = Buffer.alloc(16).toString('base64') + ':' + Buffer.alloc(32).toString('base64');
export async function verifie(motDePasse, stocke) {
  const [sel, attendu] = (stocke || FACTICE).split(':').map(x => Buffer.from(x, 'base64'));
  const obtenu = await derive(motDePasse.normalize('NFKC'), sel, 32, COUT);
  return timingSafeEqual(obtenu, attendu) && Boolean(stocke);
}

/** Compte la tentative avant de l'examiner, pour que des essais simultanés ne passent pas. */
export async function limite(cle, max, secondes = 900) {
  if (await compte('essais:' + cle, secondes) > max) throw new Refus(429, 'Trop de tentatives. Réessaie dans 15 minutes.');
}

export const lisCompte = async id => JSON.parse((await lisChamp('comptes', id)) || 'null');

export async function ouvreSession(id, { version }) {
  const t = alea();
  await ecris('session:' + empreinte(t), JSON.stringify({ id, version }), DUREE_SESSION);
  return `${COOKIE}=${t}; Path=/; Max-Age=${DUREE_SESSION}; HttpOnly; Secure; SameSite=Strict`;
}
export const COOKIE_VIDE = `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;

const jetonDe = req => (req.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);

/** Compte connecté, ou null. Un changement de `version` coupe toutes les sessions du compte. */
export async function session(req) {
  const t = jetonDe(req);
  if (!t) return null;
  const s = JSON.parse((await lis('session:' + empreinte(t))) || 'null');
  const c = s && await lisCompte(s.id);
  return c && c.version === s.version ? { id: s.id, ...c } : null;
}

export async function fermeSession(req) {
  const t = jetonDe(req);
  if (t) await efface('session:' + empreinte(t));
}

/** Clé des coworks : ne permet que d'envoyer des relevés. */
export async function cleValide(req) {
  const m = /^Bearer (\S+)$/.exec(req.headers.get('authorization') || '');
  const attendu = m && await lis('cle');
  return Boolean(attendu) && egal(empreinte(m[1]), attendu);
}
