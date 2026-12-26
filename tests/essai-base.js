// Un vrai Postgres en mémoire (PGlite), pour les tests et l'essai en local.
// Avec DATABASE_URL_TEST, les tests utilisent cette base-là à la place : son contenu est effacé.
import { reglages } from '../lib/base.js';

export async function essaiBase() {
  let q, ferme;
  if (process.env.DATABASE_URL_TEST) {
    process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
    const c = await reglages.ouvre();
    q = s => c.query(s); ferme = () => c.end();
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    const p = new PGlite();
    q = s => p.query(s); ferme = () => p.close();
    reglages.configuree = () => true;
    reglages.ouvre = async () => ({ query: (s, v) => p.query(s, v), end: async () => {} });
  }
  const TABLES = ['valeurs', 'champs', 'journal'];
  return {
    ferme,
    async vide() { for (const t of TABLES) if ((await q(`SELECT to_regclass('${t}') AS t`)).rows[0].t) await q('TRUNCATE ' + t); },
    async contenu() { return JSON.stringify(await Promise.all(TABLES.map(async t => (await q('SELECT * FROM ' + t)).rows))); },
  };
}
