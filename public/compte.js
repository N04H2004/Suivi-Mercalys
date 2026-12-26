// Connexion, mot de passe, comptes et clé des coworks.
{
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let moi = null;

async function appel(url, options, texte) {
  let r, t;
  try { r = await fetch(url, options); t = await r.text(); } catch { throw Error('Connexion au serveur impossible.'); }
  if (r.ok) return texte ? t : JSON.parse(t);
  let m = 'Erreur du serveur.';
  try { m = JSON.parse(t).erreur || m; } catch {}
  if (r.status === 401 && moi && m.startsWith('Connecte-toi')) { sortie(); m = 'Ta session a expiré.'; }
  throw Error(m);
}
const lire = (a, texte) => appel('/api?a=' + a, {}, texte);
const api = (a, corps = {}) => appel('/api?a=' + a, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });

const champ = (nom, libelle, attributs = '') => `<label>${libelle}<input name="${nom}" required ${attributs}></label>`;
const nouveau = nom => champ(nom, 'Nouveau mot de passe', 'type="password" autocomplete="new-password" minlength="12" maxlength="200"')
  + '<p class="mut">12 caractères au moins. Une phrase de quatre ou cinq mots convient très bien.</p>';
const formu = (id, corps, bouton) => `<form class="formu" id="${id}">${corps}<p class="err" role="alert"></p><button class="btn on">${bouton}</button></form>`;

/** Branche un formulaire : désactive le bouton pendant l'envoi, affiche l'erreur sous les champs. */
function envoi(id, faire) {
  const f = $(id);
  f.onsubmit = async e => {
    e.preventDefault();
    const b = f.querySelector('button'), err = f.querySelector('.err');
    err.textContent = ''; b.disabled = true;
    try { await faire(Object.fromEntries(new FormData(f)), f); } catch (x) { err.textContent = x.message; }
    b.disabled = false;
  };
}

const montre = html => { App.dire(''); $('vue').hidden = true; $('compte').hidden = false; $('compte').innerHTML = html; $('compte').querySelector('input')?.focus(); };
function entre(m) {
  moi = m;
  $('compte').innerHTML = ''; $('compte').hidden = true; $('vue').hidden = false;
  if (/^#(invitation=|compte$)/.test(location.hash)) history.replaceState(null, '', '/');
  App.demarre(m);
}
function sortie() { moi = null; App.arrete(); connexion(); }

const IDENTIFIANT = champ('identifiant', 'Identifiant', 'autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="100"');
function connexion() {
  montre('<h1>Connexion</h1>' + formu('fc', IDENTIFIANT + champ('motdepasse', 'Mot de passe', 'type="password" autocomplete="current-password" maxlength="200"')
    + '<p class="mut">Mot de passe oublié ? Demande un nouveau lien à un administrateur.</p>', 'Se connecter'));
  envoi('fc', async d => entre((await api('connexion', d)).moi));
}
function installation() {
  montre('<h1>Créer le premier compte</h1><p class="mut">Ce compte sera administrateur. Le code est celui que tu as choisi dans Vercel (CODE_INSTALLATION).</p>'
    + formu('fi', champ('code', 'Code d’installation', 'type="password" autocomplete="off"') + champ('nom', 'Ton prénom', 'maxlength="60" autocomplete="given-name"')
      + IDENTIFIANT + nouveau('motdepasse'), 'Créer le compte'));
  envoi('fi', async d => entre((await api('installer', d)).moi));
}
function invitation(jeton) {
  montre('<h1>Choisis ton mot de passe</h1>' + formu('fr', nouveau('motdepasse'), 'Entrer dans l’app'));
  envoi('fr', async d => entre((await api('rejoindre', { invitation: jeton, motdepasse: d.motdepasse })).moi));
}

function secret(titre, texte, valeur) {
  $('dlt').textContent = titre;
  $('dlc').innerHTML = `<p>${esc(texte)}</p><pre id="cs" class="lien">${esc(valeur)}</pre><div><button class="btn on" data-copie type="button">Copier</button></div>`;
  $('dl').showModal();
}
$('dl').addEventListener('close', () => { $('dlc').innerHTML = ''; });
const donneLien = (r, nom) => secret('Lien pour ' + nom, 'Envoie ce lien à la personne : il lui permet de choisir son mot de passe. Il sert une seule fois et expire dans 3 jours.', location.origin + '/#invitation=' + r.invitation);

async function affiche() {
  $('compte').innerHTML = `<section class="tete"><div><h1>${esc(moi.nom)}</h1><p class="mut">${esc(moi.id)} · ${moi.role === 'admin' ? 'administrateur' : 'membre'}</p></div><button class="btn" id="sortir">Se déconnecter</button></section>
  <div id="adm"></div><section class="sec"><h2>Changer mon mot de passe</h2>${formu('fm', champ('ancien', 'Mot de passe actuel', 'type="password" autocomplete="current-password"') + nouveau('nouveau'), 'Changer')}</section>`;
  $('sortir').onclick = async () => { try { await api('deconnexion'); sortie(); } catch (x) { App.dire(x.message); } };
  envoi('fm', async (d, f) => { await api('motdepasse', d); f.reset(); App.dire('Mot de passe changé. Tes autres appareils ont été déconnectés.'); });
  if (moi.role === 'admin') await administration();
}

async function administration() {
  let d;
  try { d = await lire('admin'); } catch (x) { return App.dire(x.message); }
  if (!$('adm')) return;
  const quand = s => new Date(s).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  $('adm').innerHTML = `<div class="duo"><section class="sec"><h2>Comptes</h2>${d.comptes.map(c => `<div class="lg"><span style="margin-right:auto"><strong>${esc(c.nom)}</strong><br><span class="mut">${esc(c.id)} · ${c.role === 'admin' ? 'administrateur' : 'membre'}</span></span>${c.id === moi.id ? '' : `<button class="btn" data-reinit="${esc(c.id)}">Nouveau mot de passe</button><button class="btn" data-suppr="${esc(c.id)}">Supprimer</button>`}</div>`).join('')}</section>
  <section class="sec"><h2>Inviter une personne</h2>${formu('fv', champ('nom', 'Prénom', 'maxlength="60" autocomplete="off"') + champ('identifiant', 'Identifiant', 'autocapitalize="none" autocomplete="off" maxlength="100"')
    + '<label>Droits<select name="role"><option value="membre">Membre : consulter et cocher les articles</option><option value="admin">Administrateur : tout, y compris les comptes</option></select></label>', 'Créer le lien')}</section>
  <section class="sec"><h2>Clé des coworks</h2><p class="mut">Elle permet seulement d’envoyer des relevés, pas de lire les chiffres. ${d.cle ? 'Une clé est active : en créer une autre la remplace.' : 'Aucune clé pour l’instant.'}</p><div><button class="btn" id="cle">${d.cle ? 'Remplacer la clé' : 'Créer la clé'}</button></div></section>
  <section class="sec"><h2>Activité récente</h2><div class="scroll"><table><tbody>${d.journal.slice(0, 20).map(j => `<tr><td>${esc(quand(j.le))}</td><td>${esc(j.qui)}</td><td>${esc(j.quoi)}</td></tr>`).join('')}</tbody></table></div></section></div>`;
  envoi('fv', async v => { const r = await api('inviter', v); await administration(); donneLien(r, v.nom); });
  $('cle').onclick = async () => {
    if (d.cle && !confirm('L’ancienne clé cessera aussitôt de fonctionner. Continuer ?')) return;
    try { const r = await api('cle'); await administration(); secret('Clé des coworks', 'Copie-la maintenant : elle ne sera plus jamais affichée.', r.cle); } catch (x) { App.dire(x.message); }
  };
  $('adm').onclick = async e => {
    const { reinit, suppr } = e.target.dataset, c = d.comptes.find(x => x.id === (reinit || suppr));
    if (!c) return;
    try {
      if (reinit) donneLien(await api('reinitialiser', { identifiant: c.id }), c.nom);
      else if (confirm(`Supprimer le compte de ${c.nom} ? La personne sera déconnectée aussitôt.`)) { await api('supprimer', { identifiant: c.id }); await administration(); }
    } catch (x) { App.dire(x.message); }
  };
}

self.Compte = { api, lire, affiche };

async function ouvre() {
  const jeton = /^#invitation=([\w-]{20,})$/.exec(location.hash)?.[1];
  if (jeton) return invitation(jeton);
  try {
    const e = await lire('etat');
    if (e.moi) entre(e.moi); else if (e.installer) installation(); else connexion();
  } catch (x) { App.dire(x.message); }
}
addEventListener('hashchange', () => { if (location.hash.startsWith('#invitation=')) location.reload(); });
ouvre();
}
