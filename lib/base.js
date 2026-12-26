// Accès à la base Postgres (Neon, ou toute autre). Une connexion par requête reçue :
// Neon s'endort entre deux visites, une connexion gardée ouverte serait morte au réveil.
import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';

const url = () => process.env.DATABASE_URL || process.env.POSTGRES_URL;
const requete = new AsyncLocalStorage();

export const reglages = {
  configuree: () => Boolean(url()),
  async ouvre() {
    const c = new pg.Client({ connectionString: url(), connectionTimeoutMillis: 10000, query_timeout: 10000 });
    c.on('error', e => console.error('base :', e.message));
    await c.connect();
    return c;
  },
};

const TABLES = [
  'CREATE TABLE IF NOT EXISTS valeurs (cle text PRIMARY KEY, valeur text NOT NULL, expire timestamptz)',
  'CREATE TABLE IF NOT EXISTS champs (cle text, champ text, valeur text NOT NULL, PRIMARY KEY (cle, champ))',
  'CREATE TABLE IF NOT EXISTS journal (id bigserial PRIMARY KEY, le timestamptz NOT NULL DEFAULT now(), qui text NOT NULL, quoi text NOT NULL)',
];
let pretes = false;
async function prepare(c) {
  if (pretes) return;
  await c.query('BEGIN');
  try {
    await c.query('SELECT pg_advisory_xact_lock(7261)'); // deux premiers visiteurs en même temps
    for (const t of TABLES) await c.query(t);
    await c.query('DELETE FROM valeurs WHERE expire < now()'); // ménage, à chaque démarrage du serveur
    await c.query('COMMIT');
  } catch (e) { await c.query('ROLLBACK'); throw e; }
  pretes = true;
}

export async function avecBase(faire) {
  const c = await reglages.ouvre();
  try {
    await prepare(c);
    return await requete.run(c, faire);
  } finally { await c.end().catch(() => {}); }
}
const q = async (sql, ...v) => (await requete.getStore().query(sql, v)).rows;

const VIF = '(expire IS NULL OR expire > now())', DANS = "now() + $3 * interval '1 second'";

/* Valeurs simples, avec durée de vie facultative en secondes */
export const lis = async cle => (await q(`SELECT valeur FROM valeurs WHERE cle = $1 AND ${VIF}`, cle))[0]?.valeur ?? null;
export const ecris = (cle, valeur, secondes = null) =>
  q(`INSERT INTO valeurs VALUES ($1, $2, ${DANS}) ON CONFLICT (cle) DO UPDATE SET valeur = excluded.valeur, expire = excluded.expire`, cle, valeur, secondes);
export const efface = cle => q('DELETE FROM valeurs WHERE cle = $1', cle);
/** Lit et supprime d'un coup : un seul appel simultané obtient la valeur. */
export const prends = async cle => (await q(`DELETE FROM valeurs WHERE cle = $1 AND ${VIF} RETURNING valeur`, cle))[0]?.valeur ?? null;
/** Ajoute 1 à un compteur qui repart de zéro après `secondes`. Rend le nouveau total. */
export const compte = async (cle, secondes) => Number((await q(
  `INSERT INTO valeurs AS x VALUES ($1, $2, ${DANS}) ON CONFLICT (cle) DO UPDATE SET
     valeur = CASE WHEN x.expire > now() THEN (x.valeur::int + 1)::text ELSE '1' END,
     expire = CASE WHEN x.expire > now() THEN x.expire ELSE excluded.expire END
   RETURNING valeur`, cle, '1', secondes))[0].valeur);

/* Fiches rangées par groupe : comptes, relevés, articles cochés */
export const lisChamp = async (cle, champ) => (await q('SELECT valeur FROM champs WHERE cle = $1 AND champ = $2', cle, champ))[0]?.valeur ?? null;
export const ecrisChamp = (cle, champ, valeur) =>
  q('INSERT INTO champs VALUES ($1, $2, $3) ON CONFLICT (cle, champ) DO UPDATE SET valeur = excluded.valeur', cle, champ, valeur);
export const effaceChamp = async (cle, champ) => (await q('DELETE FROM champs WHERE cle = $1 AND champ = $2 RETURNING 1 AS ok', cle, champ)).length > 0;
/** Les `max` derniers, dans l'ordre : [[champ, valeur], ...] */
export const champs = async (cle, max = 1000) =>
  (await q('SELECT champ, valeur FROM champs WHERE cle = $1 ORDER BY champ COLLATE "C" DESC LIMIT $2', cle, max)).map(l => [l.champ, l.valeur]).reverse();

export async function journal(qui, quoi) {
  await q('INSERT INTO journal (qui, quoi) VALUES ($1, $2)', qui, quoi);
  await q('DELETE FROM journal WHERE id <= (SELECT max(id) FROM journal) - 500');
}
export const lisJournal = max => q('SELECT le, qui, quoi FROM journal ORDER BY id DESC LIMIT $1', max);
