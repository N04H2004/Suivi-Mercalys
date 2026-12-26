// Accès à la base Redis (Upstash) par son API REST. Aucune dépendance.
const url = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const jeton = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export const configuree = () => Boolean(url() && jeton());

async function envoie(chemin, corps) {
  const r = await fetch(url().replace(/\/$/, '') + chemin, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + jeton(), 'Content-Type': 'application/json' },
    body: JSON.stringify(corps),
  });
  if (!r.ok) throw new Error('base indisponible : HTTP ' + r.status);
  return r.json();
}

/** Une commande : redis('GET', 'cle') */
export async function redis(...commande) {
  const r = await envoie('/', commande);
  if (r.error) throw new Error('base : ' + r.error);
  return r.result;
}

/** Plusieurs commandes, toutes ou aucune. */
export async function ensemble(...commandes) {
  const l = await envoie('/multi-exec', commandes);
  if (!Array.isArray(l)) throw new Error('base : ' + l.error);
  return l.map(r => {
    if (r.error) throw new Error('base : ' + r.error);
    return r.result;
  });
}

/** HGETALL rend une liste [champ, valeur, ...] : la transformer en paires. */
export const paires = l => Array.from({ length: (l?.length || 0) / 2 }, (_, i) => [l[2 * i], l[2 * i + 1]]);
