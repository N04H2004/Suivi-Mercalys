// Imite l'API REST d'Upstash en mémoire, pour les tests et l'essai en local.
import { createServer } from 'node:http';

export function fausseBase() {
  const m = new Map(), fin = new Map();
  const vif = k => { if (fin.get(k) <= Date.now()) { m.delete(k); fin.delete(k); } return m.get(k); };
  const h = k => vif(k) ?? (m.set(k, new Map()), m.get(k));
  const C = {
    GET: k => vif(k) ?? null,
    SET(k, v, ...o) {
      if (o.includes('NX') && vif(k) !== undefined) return null;
      m.set(k, String(v)); fin.delete(k);
      if (o.includes('EX')) fin.set(k, Date.now() + o[o.indexOf('EX') + 1] * 1000);
      return 'OK';
    },
    GETDEL: k => { const v = vif(k) ?? null; m.delete(k); return v; },
    DEL: k => Number(m.delete(k)),
    EXISTS: k => Number(vif(k) !== undefined),
    INCR: k => { const v = Number(vif(k) ?? 0) + 1; m.set(k, String(v)); return v; },
    HSET: (k, f, v) => { h(k).set(String(f), String(v)); return 1; },
    HGET: (k, f) => vif(k)?.get(f) ?? null,
    HDEL: (k, f) => Number(vif(k)?.delete(f) ?? false),
    HLEN: k => vif(k)?.size ?? 0,
    HKEYS: k => [...(vif(k)?.keys() ?? [])],
    HGETALL: k => [...(vif(k) ?? [])].flat(),
    LPUSH: (k, v) => { m.set(k, [v, ...(vif(k) ?? [])]); return m.get(k).length; },
    LTRIM: (k, a, b) => { m.set(k, (vif(k) ?? []).slice(a, b + 1)); return 'OK'; },
    LRANGE: (k, a, b) => (vif(k) ?? []).slice(a, b + 1),
  };
  const lance = ([c, ...a]) => ({ result: C[c](...a) });
  const s = createServer(async (req, res) => {
    let t = ''; for await (const x of req) t += x;
    const corps = JSON.parse(t);
    res.end(JSON.stringify(req.url === '/multi-exec' ? corps.map(lance) : lance(corps)));
  });
  return new Promise(ok => s.listen(0, '127.0.0.1', () => {
    process.env.KV_REST_API_URL = 'http://127.0.0.1:' + s.address().port;
    process.env.KV_REST_API_TOKEN = 'essai';
    ok({ m, ferme: () => s.close() });
  }));
}
