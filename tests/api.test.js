// Données entièrement fictives.
import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { essaiBase } from './essai-base.js';
import { GET, POST } from '../api/index.js';

let base;
before(async () => { base = await essaiBase(); process.env.CODE_INSTALLATION = 'code-de-test-assez-long'; });
after(() => base.ferme());
beforeEach(() => base.vide());

const MDP = 'quatre mots faciles a retenir', H = { host: 'app.test', 'content-type': 'application/json' };
async function va(a, corps, cookie, plus = {}) {
  const headers = { ...H, ...(cookie && { cookie }), ...plus }, url = 'https://app.test/api?a=' + a;
  const r = await (corps ? POST(new Request(url, { method: 'POST', headers, body: JSON.stringify(corps) })) : GET(new Request(url, { headers })));
  const brut = r.headers.get('set-cookie');
  return { statut: r.status, brut, cookie: brut?.split(';')[0], ...(await r.json()) };
}
const installe = async () => (await va('installer', { code: 'code-de-test-assez-long', identifiant: 'Chef', nom: 'Chef', motdepasse: MDP })).cookie;
async function membre(admin) {
  const { invitation } = await va('inviter', { identifiant: 'membre', nom: 'M', role: 'membre' }, admin);
  return { invitation, cookie: (await va('rejoindre', { invitation, motdepasse: MDP })).cookie };
}
const RELEVE = { date: '2026-01-02', heure: '14:00', valeur: 10, hors70: 10, vente: 20, marge: 5, articles: 1, negNb: 0, negVal: 0,
  rayons: [{ r: 'A', v: 10, nb: 1, nn: 0, nv: 0 }] };

test('rien n’est lisible ni modifiable sans connexion', async () => {
  await installe();
  for (const a of ['donnees', 'admin']) assert.equal((await va(a)).statut, 401, a);
  for (const a of ['motdepasse', 'inviter', 'reinitialiser', 'supprimer', 'cle', 'cocher', 'releve']) assert.equal((await va(a, {})).statut, 401, a);
  assert.equal((await va('donnees', null, '__Host-session=faux')).statut, 401);
  assert.equal((await va('constructor')).statut, 404);
});

test('installation : code exigé, une seule fois', async () => {
  const d = { code: 'mauvais', identifiant: 'chef', nom: 'Chef', motdepasse: MDP };
  assert.equal((await va('installer', d)).statut, 401);
  const r = await va('installer', { ...d, code: 'code-de-test-assez-long' });
  assert.equal(r.statut, 200);
  for (const x of ['__Host-', 'HttpOnly', 'Secure', 'SameSite=Strict']) assert.ok(r.brut.includes(x), x);
  assert.equal((await va('installer', { ...d, code: 'code-de-test-assez-long', identifiant: 'autre' })).statut, 409);
});

test('installation : le message dit ce qui manque, sans la valeur', async () => {
  const bon = process.env.CODE_INSTALLATION, d = { code: 'x', identifiant: 'chef', nom: 'Chef', motdepasse: MDP };
  try {
    process.env.CODE_INSTALLATION = 'court';
    const court = await va('installer', d);
    assert.ok(court.statut === 503 && court.erreur.includes('5 caractères') && !court.erreur.includes('court»'));
    delete process.env.CODE_INSTALLATION;
    process.env.CODE_INSTALATION = 'valeur-secrete';
    const absent = await va('installer', d);
    assert.ok(absent.erreur.includes('CODE_INSTALATION') && !absent.erreur.includes('valeur-secrete'));
  } finally { delete process.env.CODE_INSTALATION; process.env.CODE_INSTALLATION = bon; }
});

test('mot de passe et jetons ne sont jamais stockés en clair', async () => {
  const cookie = await installe();
  const { cle } = await va('cle', {}, cookie);
  const tout = await base.contenu();
  assert.ok(tout.includes('chef'));
  for (const s of [MDP, cookie.split('=')[1], cle]) assert.ok(!tout.includes(s));
});

test('connexion : même réponse si le compte est inconnu, puis blocage', async () => {
  await installe();
  const faux = await va('connexion', { identifiant: 'chef', motdepasse: 'non' }), inconnu = await va('connexion', { identifiant: 'personne', motdepasse: 'non' });
  assert.deepEqual([faux.statut, faux.erreur], [inconnu.statut, inconnu.erreur]);
  assert.equal((await va('connexion', { identifiant: 'CHEF ', motdepasse: MDP })).statut, 200);
  const l = await Promise.all(Array.from({ length: 12 }, () => va('connexion', { identifiant: 'chef', motdepasse: 'non' })));
  assert.equal(l.filter(r => r.statut === 429).length, 2);
  assert.equal((await va('connexion', { identifiant: 'chef', motdepasse: MDP })).statut, 429);
});

test('un membre consulte et coche, sans administrer', async () => {
  const admin = await installe(), { cookie, invitation } = await membre(admin);
  assert.equal((await va('donnees', null, cookie)).statut, 200);
  assert.equal((await va('cocher', { itm: '0000000000001', vu: true }, cookie)).statut, 200);
  assert.deepEqual((await va('donnees', null, cookie)).traites, ['0000000000001']);
  assert.equal((await va('admin', null, cookie)).statut, 403);
  for (const a of ['inviter', 'reinitialiser', 'supprimer', 'cle', 'releve']) assert.equal((await va(a, {}, cookie)).statut, 403, a);
  assert.equal((await va('rejoindre', { invitation, motdepasse: MDP })).statut, 410);
});

test('réinitialiser, changer ou supprimer coupe les sessions', async () => {
  const admin = await installe(), { cookie } = await membre(admin);
  const lien = (await va('reinitialiser', { identifiant: 'membre' }, admin)).invitation;
  const c2 = (await va('rejoindre', { invitation: lien, motdepasse: MDP + ' bis' })).cookie;
  assert.equal((await va('donnees', null, cookie)).statut, 401);
  const c3 = (await va('motdepasse', { ancien: MDP + ' bis', nouveau: MDP + ' ter' }, c2)).cookie;
  assert.equal((await va('donnees', null, c2)).statut, 401);
  assert.equal((await va('donnees', null, c3)).statut, 200);
  const perdu = (await va('reinitialiser', { identifiant: 'membre' }, admin)).invitation;
  await va('supprimer', { identifiant: 'membre' }, admin);
  assert.equal((await va('donnees', null, c3)).statut, 401);
  assert.equal((await va('rejoindre', { invitation: perdu, motdepasse: MDP })).statut, 410);
  assert.equal((await va('supprimer', { identifiant: 'chef' }, admin)).statut, 400);
});

test('déconnexion', async () => {
  const c = await installe();
  await va('deconnexion', {}, c);
  assert.equal((await va('donnees', null, c)).statut, 401);
});

test('un autre site ne peut pas agir avec la session', async () => {
  const c = await installe();
  assert.equal((await va('cle', {}, c, { origin: 'https://pirate.test' })).statut, 403);
  assert.equal((await va('cle', {}, c, { 'content-type': 'text/plain' })).statut, 415);
  assert.equal((await va('cle', {}, c, { origin: 'https://app.test' })).statut, 200);
});

test('la clé des coworks envoie des relevés et rien d’autre', async () => {
  const c = await installe(), { cle } = await va('cle', {}, c), cw = { authorization: 'Bearer ' + cle };
  assert.equal((await va('releve', { suivi: 'valorisation', releve: { ...RELEVE, intrus: 1 } }, null, cw)).statut, 200);
  assert.deepEqual((await va('donnees', null, c)).releves.valorisation, [RELEVE]);
  assert.equal((await va('donnees', null, null, cw)).statut, 401);
  assert.equal((await va('inviter', {}, null, cw)).statut, 401);
  await va('cle', {}, c);
  assert.equal((await va('releve', { suivi: 'valorisation', releve: RELEVE }, null, cw)).statut, 401);
});

test('relevés mal formés refusés', async () => {
  const c = await installe();
  for (const x of [{ valeur: '10' }, { valeur: 0 }, { date: '2026-02-30' }, { date: '../x' }, { rayons: [] }, { rayons: [{ r: 'A' }] }, { heure: undefined }])
    assert.equal((await va('releve', { suivi: 'valorisation', releve: { ...RELEVE, ...x } }, c)).statut, 400, JSON.stringify(x));
  assert.equal((await va('releve', { suivi: '__proto__', releve: RELEVE }, c)).statut, 400);
});

test('un relevé identique renvoyé ne laisse pas de trace, un relevé corrigé remplace', async () => {
  const c = await installe(), envoie = r => va('releve', { suivi: 'valorisation', releve: r }, c);
  assert.equal((await envoie(RELEVE)).inchange, undefined);
  assert.equal((await envoie(RELEVE)).inchange, true);
  assert.equal((await envoie({ ...RELEVE, valeur: 11 })).inchange, undefined);
  assert.deepEqual((await va('donnees', null, c)).releves.valorisation.map(r => r.valeur), [11]);
  assert.equal((await va('admin', null, c)).journal.filter(j => j.quoi.startsWith('Relevé')).length, 2);
});

test('la marge à date est facultative, mais contrôlée si elle est là', async () => {
  const c = await installe(), rayons = [{ r: 'L', ca: 10, real: 2, theo: 3 }];
  const m = { date: '2026-07-01', periode: 'x', valeur: 20, theorique: 21, margeRealisee: 2, margeTheorique: 3, ca: 10, servie: 19, indice: 110, point: 0.1, pointEuros: 1, rayons };
  const aDate = { du: '2026-01-01', au: '2026-06-30', jours: 181, part: 0.5, marge: 1, ca: 5, rayons: [{ r: 'L', ca: 5, real: 1 }] };
  const envoie = r => va('releve', { suivi: 'marge', releve: r }, c), lu = async () => (await va('donnees', null, c)).releves.marge[0];
  await envoie(m); assert.deepEqual(await lu(), m);
  await envoie({ ...m, aDate }); assert.deepEqual((await lu()).aDate, aDate);
  assert.match((await envoie({ ...m, aDate: { ...aDate, part: 'x' } })).erreur, /aDate.part/);
});
