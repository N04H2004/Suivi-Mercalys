{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=(v,d=0)=>(+v||0).toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d}).replace('-','−');
const eur=v=>nf(v)+'\u00a0€',sg=(v,f)=>(v>0?'+':'')+f(v),pc=v=>nf(v,2)+'\u00a0%';
const jd=s=>{const [a,m,j]=String(s).split('-').map(Number);return new Date(a,m-1,j)},dd=s=>jd(s).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}),dc=s=>jd(s).toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit'});
const ecart=(a,b)=>Math.round((jd(b)-jd(a))/864e5),auj=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const AC={epicerie:'épicerie',sucree:'sucrée',salee:'salée',cremerie:'crèmerie',leger:'léger',surgeles:'surgelés',legumes:'légumes',destockage:'déstockage',boul:'boul.',pat:'pât.'};
const lib=s=>{const t=String(s).replace(/^[\d ]+ - /,'').toLowerCase().replace(/[a-z]+/g,m=>AC[m]||m).replace('..','.');return ({'d.p.h.':'DPH'})[t]||(t.charAt(0).toUpperCase()+t.slice(1)).replace(/\bls\b/g,'LS').replace(/ emb\./,' emballée')};
const MARQUE='<b><img src="/icones/logo.svg" alt="" width="36" height="36">Pilotage</b>';
const S={suivis:{},rel:{},vus:{},per:30,ray:null,ind:null};let moi=null,brut='';
const suivis=()=>Object.entries(S.suivis).map(([id,x])=>({id,...x})).sort((a,b)=>(a.ordre||99)-(b.ordre||99));
/* Marge : dès qu'un relevé est calculé depuis le 1er janvier, les anciens (12 mois) ne sont plus comparables. */
const R=id=>{const l=S.rel[id]||[];return l.at(-1)?.aDate?l.filter(r=>r.aDate):l},der=id=>R(id).at(-1);
const val=(s,v)=>s.unite==='%'?pc(v):s.unite==='€'||!s.unite?eur(v):nf(v)+'\u00a0'+s.unite;

/* graphique en courbe : l'axe du temps est a l'echelle, un jour manque reste un vide */
const obs=new ResizeObserver(es=>es.forEach(e=>e.target._d&&e.target._d()));
function courbe(el,pts,f,ec=f,h=300){
 const bul=el.querySelector('.bul'),svg=el.querySelector('svg');let act=pts.length-1;
 const dit=i=>{const p=pts[i],q=pts[i-1];bul.innerHTML=`<strong>${esc(dd(p.d))}</strong> : ${esc(f(p.v))}`+(q?` <span class="mut">(${esc(sg(p.v-q.v,ec))} depuis le ${esc(dc(q.d))})</span>`:'')};
 const des=()=>{
  const w=Math.max(280,svg.clientWidth),g=62,b=30,t0=+jd(pts[0].d),t1=+jd(pts.at(-1).d),vs=pts.map(p=>p.v);let lo=Math.min(...vs),hi=Math.max(...vs);
  const m=Math.max((hi-lo)*.2,Math.abs(hi)*.01)||1;lo-=m;hi+=m;const br=(hi-lo)/4,pw=10**Math.floor(Math.log10(br)),st=[1,2,5,10].map(k=>k*pw).find(k=>k>=br);lo=Math.floor(lo/st)*st;hi=Math.ceil(hi/st)*st;
  const X=d=>pts.length<2?g+(w-g-12)/2:g+8+(w-g-24)*((+jd(d)-t0)/(t1-t0)),Y=v=>12+(h-b-12)*(1-(v-lo)/(hi-lo));let o='';
  const ax=v=>hi>=20000?nf(v/1000)+' k€':f(v);
  for(let v=lo;v<=hi+st/2;v+=st)o+=`<line x1="${g}" x2="${w}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${g-8}" y="${Y(v)+4}" text-anchor="end">${esc(ax(v))}</text>`;
  let dx=1e9;for(let i=pts.length-1;i>=0;i--){const x=X(pts[i].d);if(dx-x>58){o+=`<text x="${x}" y="${h-6}" text-anchor="${i===pts.length-1&&i?'end':'middle'}">${esc(dc(pts[i].d))}</text>`;dx=x-(i===pts.length-1&&i?18:0)}}
  o+=`<path d="${pts.map((p,i)=>(i?'L':'M')+X(p.d).toFixed(1)+' '+Y(p.v).toFixed(1)).join('')}" fill="none" stroke="var(--bar)" stroke-width="2.5" stroke-linejoin="round"/>`;
  if(pts.length<=45)o+=pts.map(p=>`<circle cx="${X(p.d)}" cy="${Y(p.v)}" r="3.5" fill="var(--bar)"/>`).join('');
  o+=`<line x1="${X(pts[act].d)}" x2="${X(pts[act].d)}" y1="12" y2="${h-b}" stroke="var(--gr)"/><circle cx="${X(pts[act].d)}" cy="${Y(pts[act].v)}" r="6" fill="var(--bar)" stroke="var(--bg)" stroke-width="2"/>`;
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.style.height=h+'px';svg.innerHTML=o;svg._x=e=>{const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)*w/r.width;let k=0;pts.forEach((p,i)=>{if(Math.abs(X(p.d)-x)<Math.abs(X(pts[k].d)-x))k=i});return k}};
 svg._d=des;des();dit(act);obs.observe(svg);
 const va=i=>{if(i!==act){act=i;des();dit(i)}};svg.onpointermove=svg.onpointerdown=e=>va(svg._x(e));
 svg.tabIndex=0;svg.onkeydown=e=>{const k={ArrowLeft:-1,ArrowRight:1}[e.key];if(k){e.preventDefault();va(Math.min(pts.length-1,Math.max(0,act+k)))}};
}
const gph=(id,al)=>`<div class="gph" id="${id}"><p class="bul" aria-live="polite"></p><svg role="img" aria-label="${esc(al)}. Flèches gauche et droite pour parcourir les dates."></svg></div>`;
const vide=t=>`<p class="vide">${t}</p>`;
const barre=(n,v,max,t,c='')=>`<div class="r"><span>${esc(n)}</span><span class="p"><i class="${c}" style="width:${Math.max(.6,v/max*100)}%"></i></span><span class="num">${esc(t)}</span></div>`;
function ecarts(l,f){const lo=Math.min(0,...l.map(x=>x.v)),hi=Math.max(0,...l.map(x=>x.v)),e=(hi-lo)||1,z=-lo/e*100;return l.map(x=>`<div class="r"><span>${esc(x.n)}</span><span class="z" style="--z:${z}%"><i class="${x.v<0?'o':''}" style="left:${x.v<0?z+x.v/e*100:z}%;width:${Math.abs(x.v)/e*100}%"></i></span><span class="num">${esc(sg(x.v,f))}${x.p==null?'':' · '+esc(sg(x.p,pt))}</span></div>`).join('')}
const frais=s=>{const d=der(s.id);if(!d)return 'Aucun relevé pour l’instant';const n=ecart(d.date,auj());return (n<=0?'Relevé aujourd’hui':n===1?'Relevé hier':'Relevé il y a '+n+' jours')+(d.heure?' à '+d.heure:'')};
const tard=s=>{const d=der(s.id);return d&&s.maxJours&&ecart(d.date,auj())>s.maxJours};
const boutons=s=>`<div class="lg"><button class="btn on" data-lance="${esc(s.id)}">Faire un relevé</button>${s.id==='valorisation'&&moi?.role==='admin'?'<button class="btn" data-imp>Importer l’historique Excel</button>':''}</div>`;

/* Marge à date et écart de chaque rayon avec le forecast 12 mois ramené à la même durée. */
const pt=v=>nf(v,2)+'\u00a0pt';
function margeADate(d){const a=d.aDate||{marge:d.margeRealisee,ca:d.ca,part:1,rayons:d.rayons},y=Object.fromEntries(a.rayons.map(r=>[r.r,r]));
 return {...a,taux:a.marge/a.ca*100,ecart:a.marge-d.margeTheorique*a.part,parRayon:d.rayons.map(r=>{const x=y[r.r]||{ca:0,real:0};return {n:lib(r.r),v:x.real-r.theo*a.part,p:r.cat>0&&x.ca>0?(x.real/x.ca-r.theo/r.cat)*100:null}}).sort((p,q)=>p.v-q.v)}}
const V={
accueil(){
 const l=suivis();if(!l.length)return vide('Aucun suivi enregistré.');const al=[];
 const v=der('valorisation'),n=der('nonvendus'),m=der('marge');
 l.filter(tard).forEach(s=>al.push([s.id,`${s.nom} : relevé en retard`,dc(der(s.id).date)]));
 if(v){const r=[...v.rayons].sort((a,b)=>a.nv-b.nv)[0];if(r&&r.nv<0)al.push(['valorisation',`${lib(r.r)} : ${nf(r.nn)} articles en stock négatif`,eur(r.nv)])}
 if(n){const a=n.ages[0];if(a.nb)al.push(['nonvendus',`${nf(a.nb)} articles livrés depuis moins d’un mois, sans vente depuis 6 mois`,eur(a.base+a.direct)])}
 if(m){const r=margeADate(m).parRayon[0];if(r.v<0)al.push(['marge',`${r.n} : marge à date sous le forecast 12 mois`,eur(r.v)])}
 return `<h1>Le magasin en un coup d’œil</h1><div class="cartes">${l.map(s=>{const d=der(s.id),p=R(s.id).at(-2);return `<section class="carte"><div class="sec"><h2 style="font-size:17px">${esc(s.nom)}</h2><div class="v">${d?esc(val(s,d.valeur)):'–'}</div><p class="mut">${esc(frais(s))}${p?`<br>${esc(s.unite==='%'?sg(d.valeur-p.valeur,x=>nf(x,2)+' pt'):sg(d.valeur-p.valeur,x=>val(s,x)))} depuis le ${dc(p.date)}`:''}</p></div><div class="lg"><button class="btn on" data-lance="${esc(s.id)}">Faire un relevé</button><a class="btn" href="#${esc(s.id)}">Voir le détail</a></div></section>`}).join('')}</div>
 <div class="duo"><section class="sec al"><h2>À regarder en premier</h2><div>${al.length?al.map(a=>`<a href="#${esc(a[0])}"><span>${esc(a[1])}</span><strong>${esc(a[2])}</strong></a>`).join(''):vide('Rien à signaler.')}</div></section>
</div>`},
valorisation(s){
 const d=der(s.id);if(!d)return `<h1>${esc(s.nom)}</h1>`+boutons(s);const p=R(s.id).at(-2),tri=[...d.rayons].sort((a,b)=>b.v-a.v),mx=tri[0].v;
 const neg=d.rayons.filter(r=>r.nv<0).sort((a,b)=>a.nv-b.nv).slice(0,6);let ch=vide('La comparaison apparaîtra dès le deuxième relevé.');
 if(p){const o=Object.fromEntries(p.rayons.map(r=>[r.r,r.v])),l=d.rayons.map(r=>({n:lib(r.r),v:r.v-(o[r.r]||0)})).filter(x=>Math.abs(x.v)>=.5).sort((a,b)=>Math.abs(b.v)-Math.abs(a.v)).slice(0,8).sort((a,b)=>a.v-b.v);ch=l.length?ecarts(l,eur):vide('Aucune variation.')}
 return `<section class="tete"><div><h1 style="font-size:24px">Valeur du stock, prix d’achat HT</h1><div class="big">${eur(d.valeur)}</div><p class="mut">Stocks positifs, ${dd(d.date)}${d.heure?' à '+esc(d.heure):''}</p></div><div><strong>${eur(d.hors70)}</strong><span class="mut">sans les fournitures</span></div><div><strong>${nf(d.articles)}</strong><span class="mut">articles en stock</span></div></section>${boutons(s)}
 <section class="sec"><div class="lg"><h2 id="ct"></h2>${[[7,'7 jours'],[30,'30 jours'],[90,'3 mois'],[9999,'Tout']].map(x=>`<button class="btn ${S.per===x[0]?'on':''}" data-per="${x[0]}" aria-pressed="${S.per===x[0]}">${x[1]}</button>`).join('')}</div>${gph('c1','Évolution de la valeur du stock')}<p class="mut" id="cn"></p></section>
 <div class="duo"><section class="sec"><h2>Valeur du stock par rayon</h2><p class="mut">Touche un rayon pour voir sa courbe.</p><div>${tri.filter(r=>r.v>0).map((r,i)=>`<button class="clic" data-ray="${esc(r.r)}" aria-pressed="${S.ray===r.r}" ${i>11?'data-plus hidden':''}>${barre(lib(r.r),r.v,mx,eur(r.v))}</button>`).join('')}</div>${tri.length>12?'<div><button class="btn" data-tout>Voir tous les rayons</button></div>':''}</section>
 <div class="sec" style="gap:40px"><section class="sec"><h2>Ce qui a bougé${p?' depuis le '+dc(p.date):''}</h2>${ch}</section><section class="sec"><h2>Stocks négatifs</h2><p><strong>${eur(d.negVal)}</strong> sur ${nf(d.negNb)} articles : réceptions ou inventaires à vérifier.</p>${neg.map(r=>barre(lib(r.r),-r.nv,-neg[0].nv,eur(r.nv),'o')).join('')}</section></div></div>`},
nonvendus(s){
 const d=der(s.id);if(!d)return `<h1>${esc(s.nom)}</h1>`+boutons(s);const mx=Math.max(...d.ages.map(a=>a.base+a.direct),1);
 return `<section class="tete"><div><h1 style="font-size:24px">Stock dormant, sans vente depuis 6 mois</h1><div class="big">${eur(d.valeur)}</div><p class="mut">${nf(d.articles)} articles, valeur d’achat, ${dd(d.date)}</p></div><div><strong>${eur(d.base)}</strong><span class="mut">fournisseurs base</span></div><div><strong>${eur(d.direct)}</strong><span class="mut">fournisseurs directs</span></div></section>${boutons(s)}
 <section class="sec"><div class="lg"><h2>À quand remonte la dernière livraison ?</h2><span class="puce" style="--c:var(--bar)">Base</span><span class="puce" style="--c:var(--or)">Direct</span></div>${d.ages.map(a=>`<div class="r"><span>${esc(a.n)}</span><span class="p"><i style="width:${a.base/mx*100}%"></i><i class="o" style="width:${a.direct/mx*100}%"></i></span><span class="num"><strong>${eur(a.base+a.direct)}</strong> · ${nf(a.nb)} art.</span></div>`).join('')}<p class="mut">Livré récemment sans aucune vente : commande à couper, ou vente passée sous un autre code.</p></section>
 <section class="sec"><h2>Est-ce que ça baisse ?</h2>${R(s.id).length>1?gph('c1','Évolution du stock dormant'):vide('La courbe commencera au prochain relevé.')}</section>
 <section class="sec"><div class="lg"><h2>Articles à traiter</h2><label class="puce" style="--c:transparent"><span class="mut">Rechercher</span></label><input id="q" type="search" placeholder="Libellé ou ITM8" aria-label="Rechercher un article" style="font:inherit;min-height:44px;padding:0 12px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:inherit;max-width:100%"></div><p class="mut" id="nvu"></p><div class="scroll"><table class="arts"><thead><tr><th scope="col">Article</th><th scope="col">Dernière livraison</th><th scope="col" class="num">Stock</th><th scope="col" class="num">Valeur</th></tr></thead><tbody id="tb">${d.liste.map(a=>`<tr data-k="${esc((a.lib+' '+a.itm).toLowerCase())}" id="t${esc(a.itm)}"><td><label><input type="checkbox" id="k${esc(a.itm)}" data-vu="${esc(a.itm)}"><span>${esc(a.lib)}<br><small class="mut">${esc(a.itm)} · ${a.t==='direct'?'direct':'base'}<span class="et"><br>Livré : ${a.liv?jd(a.liv).toLocaleDateString('fr-FR'):'aucune trace'} · stock ${nf(a.st,a.st%1?2:0)}</span></small></span></label></td><td>${a.liv?jd(a.liv).toLocaleDateString('fr-FR'):'Aucune'}</td><td class="num">${nf(a.st,a.st%1?2:0)}</td><td class="num">${eur(a.v)}</td></tr>`).join('')}</tbody></table></div><p class="mut">Les ${nf(d.liste.length)} plus grosses valeurs. Cocher ici ne change rien dans Mercalys.</p></section>`},
marge(s){
 const d=der(s.id);if(!d)return `<h1>${esc(s.nom)}</h1>`+boutons(s);if(S.ind==null)S.ind=d.indice;
 const a=margeADate(d),g=a.parRayon,gl=[...g.filter(x=>x.v<0).slice(0,8),...g.filter(x=>x.v>0).slice(-3)];
 const st=der('valorisation'),o=st?Object.fromEntries(st.rayons.map(r=>[r.r,r.v])):{},fx=st?st.rayons.filter(r=>-r.nv>r.v*.5).map(r=>r.r):[],rot=d.rayons.filter(r=>o[r.r]>500&&r.real>0&&!fx.includes(r.r)).map(r=>({n:lib(r.r),v:r.real/o[r.r]})).sort((a,b)=>b.v-a.v);
 return `<section class="tete"><div><h1 style="font-size:24px">Marge théorique à date</h1><div class="big">${pc(a.taux)}</div><p class="mut">${a.du?`${eur(a.marge)} HT, du ${dd(a.du)} au ${dd(a.au)}`:`Encore calculée sur 12 mois, du ${esc(d.periode)}. Le prochain relevé la calculera depuis le 1er janvier.`}</p></div><div><strong>${pc(d.servie)}</strong><span class="mut">marge TAVR</span></div><div><strong>${nf(d.indice,2)}</strong><span class="mut">indice prix</span></div></section>${boutons(s)}
 <section class="sec"><h2>Marge théorique forecast 12 mois</h2><p class="mut">Ce que le magasin gagnerait en 12 mois aux prix d’aujourd’hui : quantités vendues ces 12 derniers mois × marge actuelle de chaque article.</p>
 <div class="chif"><div><strong>${pc(d.theorique)}</strong><span class="mut">${eur(d.margeTheorique)} HT sur 12 mois</span></div><div><strong>${sg(a.taux-d.theorique,pt)}</strong><span class="mut">écart de taux, à date moins forecast</span></div><div><strong>${sg(a.ecart,eur)}</strong><span class="mut">écart en euros${a.du?`, forecast ramené à ${nf(a.jours)} jour${a.jours>1?'s':''}`:' sur 12 mois'}</span></div></div>${a.du?'<p class="mut">Le taux est le plus fiable : ramener les euros au nombre de jours suppose des ventes régulières, sans fêtes ni saisons.</p>':''}</section>
 <section class="sim"><div class="lg"><h2>Et si l’on changeait l’indice prix ?</h2><span>1 point de surbine = <strong>${nf(d.point,2)} point de marge</strong>, soit ${eur(Math.round(d.pointEuros/1000)*1000)} par an</span></div><div class="jauge"><div style="width:${d.servie/28*100}%;background:var(--gr)">Marge TAVR ${pc(d.servie)}</div><div id="jg" style="background:var(--bar)"></div></div><label for="ind"><strong>Indice prix visé : <span id="iv"></span></strong></label><input id="ind" type="range" min="100" max="${Math.ceil(d.indice+6)}" step="0.01" value="${S.ind}"><div class="cartes"><div><div class="v" style="font-size:32px;font-weight:700" id="im"></div><span class="mut">marge estimée</span></div><div><div style="font-size:32px;font-weight:700" id="ig"></div><span class="mut">par an, par rapport à aujourd’hui</span></div><div><button class="btn" data-raz>Revenir à l’indice actuel</button></div></div><p class="mut">Estimation sur les 12 derniers mois, à ventes constantes : elle ignore les clients gagnés ou perdus avec le prix.</p></section>
 ${R(s.id).length>1?`<section class="sec"><h2>Marge théorique à date, relevé après relevé</h2>${gph('c1','Évolution de la marge théorique à date')}</section>`:''}
 <div class="duo"><section class="sec"><h2>Marge théorique à date vs 12 derniers mois</h2><p class="mut">Écart par rayon entre la marge à date et le forecast 12 mois (ventes des 12 derniers mois aux prix d’aujourd’hui)${a.du?', ramené à la même durée':''}. Principaux rayons. En orange : vendu moins cher ou acheté plus cher qu’aux prix d’aujourd’hui${a.du?', ou période plus calme':''}. Casse et dons non compris.</p>${ecarts(gl,eur)}</section><section class="sec"><h2>Ce que rapporte 1 € de stock</h2><p class="mut">Marge de 12 mois divisée par le stock ${st?'du '+dc(st.date):''}, rayons de plus de 500 € de stock. Les rayons aux stocks négatifs trop élevés, donc au stock faux, sont écartés${fx.length?' ('+esc(fx.map(lib).join(', '))+')':''}.</p>${rot.length?(rot.length>13?[...rot.slice(0,6),null,...rot.slice(-6)]:rot).map(r=>r?barre(r.n,r.v,rot[0].v,nf(r.v,1)+' €'):`<p class="mut">… ${rot.length-12} rayons entre les deux …</p>`).join(''):vide('Il faut un relevé de stock.')}</section></div>`},
autre(s){
 const d=der(s.id);if(!d)return `<h1>${esc(s.nom)}</h1>${vide('Aucun relevé pour l’instant.')}`+boutons(s);const l=(d.lignes||[]).slice(0,30),mx=Math.max(...l.map(x=>Math.abs(x.v)),1);
 return `<section class="tete"><div><h1 style="font-size:24px">${esc(s.nom)}</h1><div class="big">${esc(val(s,d.valeur))}</div><p class="mut">${dd(d.date)}</p></div>${(d.indicateurs||[]).slice(0,4).map(i=>`<div><strong>${nf(i.v,i.v%1?2:0)} ${esc(i.u||'')}</strong><span class="mut">${esc(i.n)}</span></div>`).join('')}</section>${boutons(s)}<section class="sec"><h2>Évolution</h2>${R(s.id).length>1?gph('c1','Évolution'):vide('La courbe commencera au prochain relevé.')}</section>${l.length?`<section class="sec"><h2>Détail</h2>${l.map(x=>barre(x.n,Math.abs(x.v),mx,val(s,x.v),x.v<0?'o':'')).join('')}</section>`:''}`}
};
const ici=()=>{const h=location.hash.slice(1);return Object.hasOwn(S.suivis,h)||h==='compte'?h:'accueil'};
function trace(){
 const id=ici(),c=$('c1');if(!c)return;let l=R(id).map(r=>({d:r.date,v:r.valeur}));const s=S.suivis[id];
 if(id==='valorisation'){if(S.ray)l=R(id).map(r=>({d:r.date,v:r.rayons.find(x=>x.r===S.ray)?.v})).filter(p=>p.v!=null);const fin=l.at(-1).d,n=l.length;l=l.filter(p=>ecart(p.d,fin)<S.per);
  $('ct').textContent=S.ray?lib(S.ray)+', jour après jour':'Évolution jour après jour';$('cn').textContent=n<2?'Un seul relevé pour l’instant : la courbe se dessinera à partir du deuxième.':n+' relevés enregistrés. Un jour sans relevé reste vide.'}
 courbe(c,l,v=>val(s,v),s.unite==='%'?pt:undefined)}
function simul(){const d=der('marge'),e=$('ind');if(!e||!d)return;S.ind=+e.value;const m=d.servie+d.point*(S.ind-100),g=(S.ind-d.indice)*d.pointEuros;$('iv').textContent=nf(S.ind,2)+' ('+nf(S.ind-100,2)+' points de surbine)';$('im').textContent=pc(m);$('ig').textContent=Math.abs(S.ind-d.indice)<.006?'0 €':sg(Math.round(g/1000)*1000,eur);$('jg').style.width=Math.max(0,(m-d.servie)/28*100)+'%'}
function vus(){const d=der('nonvendus');if(!$('nvu')||!d)return;let n=0;d.liste.forEach(a=>{const v=!!S.vus[a.itm],k=$('k'+a.itm);n+=v;if(k){k.checked=v;$('t'+a.itm).classList.toggle('vu',v)}});$('nvu').textContent=nf(n)+' article'+(n>1?'s':'')+' marqué'+(n>1?'s':'')+' comme vu'+(n>1?'s':'')+' sur '+nf(d.liste.length)+'.'}
function dessin(){
 const id=ici(),s=S.suivis[id];$('nav').innerHTML=MARQUE+[{id:'accueil',nom:'Accueil'},...suivis(),{id:'compte',nom:'Compte'}].map(x=>`<a href="#${esc(x.id)}" ${x.id===id?'aria-current="page"':''}>${esc(x.court||x.nom)}</a>`).join('');
 obs.disconnect();$('vue').hidden=id==='compte';$('compte').hidden=id!=='compte';if(id==='compte'){$('vue').innerHTML='';if(!$('compte').childElementCount)self.Compte.affiche();return}
 $('compte').innerHTML='';
 $('vue').innerHTML=id==='accueil'?V.accueil():(Object.hasOwn(V,id)&&id!=='autre'?V[id]:V.autre)({id,...s});trace();simul();vus()}
let att=0;const redess=()=>{cancelAnimationFrame(att);att=requestAnimationFrame(()=>{const a=document.activeElement?.id,q=$('q')?.value;dessin();if(q){$('q').value=q;filtre()}if(a)$(a)?.focus({preventScroll:true})})};
const filtre=()=>{const q=$('q').value.trim().toLowerCase();document.querySelectorAll('#tb tr').forEach(t=>t.hidden=!t.dataset.k.includes(q))};
const dire=t=>{$('etat').textContent=t;$('etat').hidden=!t;$('etat').classList.toggle('ok',/^(Import terminé|Mot de passe changé|Lecture|Enregistrement \d)/.test(t))};
function ouvre(t,h){$('dlt').textContent=t;$('dlc').innerHTML=h;$('dl').showModal()}

document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const x=b.dataset;
 if(x.per){S.per=+x.per;document.querySelectorAll('[data-per]').forEach(k=>{const o=+k.dataset.per===S.per;k.classList.toggle('on',o);k.setAttribute('aria-pressed',o)});trace()}
 else if(x.ray){S.ray=S.ray===x.ray?null:x.ray;document.querySelectorAll('[data-ray]').forEach(k=>k.setAttribute('aria-pressed',k.dataset.ray===S.ray));trace();$('ct').scrollIntoView({block:'center'})}
 else if('tout' in x){document.querySelectorAll('[data-plus]').forEach(k=>k.hidden=false);b.remove()}
 else if('raz' in x){$('ind').value=der('marge').indice;simul()}
 else if('imp' in x)$('imp').click();
 else if(x.lance){const s=S.suivis[x.lance];ouvre('Faire un relevé : '+s.nom.toLowerCase(),`<ol><li>Ouvre la machine du magasin et laisse Mercalys connecté et affiché.</li><li>Copie la consigne ci-dessous.</li><li>Colle-la dans une conversation Claude reliée à cette machine, ou lance la tâche programmée correspondante.</li></ol><pre id="cs">${esc(s.consigne)}</pre><div class="lg"><button class="btn on" data-copie type="button">Copier la consigne</button><a class="btn" href="https://claude.ai/scheduled-task" target="_blank" rel="noopener">Tâches programmées</a></div><p class="mut">Le relevé apparaît ici tout seul une fois terminé.</p>`)}
 else if('copie' in x){try{await navigator.clipboard.writeText($('cs').textContent);b.textContent='Copié'}catch{const r=document.createRange();r.selectNodeContents($('cs'));getSelection().removeAllRanges();getSelection().addRange(r);b.textContent='Texte sélectionné, copie-le'}}
});
document.addEventListener('input',e=>{if(e.target.id==='ind')simul();if(e.target.id==='q')filtre()});
document.addEventListener('change',async e=>{const k=e.target.dataset?.vu;
 if(k){const v=e.target.checked;e.target.disabled=true;try{await self.Compte.api('cocher',{itm:k,vu:v});v?S.vus[k]=true:delete S.vus[k];vus();dire('')}catch(x){e.target.checked=!v;dire('La coche n’a pas pu être enregistrée. '+x.message)}e.target.disabled=false}
 if(e.target.id==='imp'&&e.target.files[0]){const f=e.target.files[0];e.target.value='';importe(f)}});
async function importe(f){

 dire('Lecture de '+f.name+'…');
 try{if(!self.XLSX)await new Promise((ok,ko)=>{const s=document.createElement('script');s.src='/vendor/xlsx.full.min.js';s.onload=ok;s.onerror=()=>ko(Error('lecteur Excel indisponible'));document.head.append(s)});
  const w=XLSX.read(await f.arrayBuffer(),{cellDates:false}),h=w.Sheets['Données'];if(!h)throw Error('ce n’est pas le fichier « Historique valorisation »');
  const J={},n=x=>+x||0;for(const l of XLSX.utils.sheet_to_json(h)){const c=XLSX.SSF.parse_date_code(l['Date']);if(!c)continue;const k=c.y+'-'+String(c.m).padStart(2,'0')+'-'+String(c.d).padStart(2,'0'),j=J[k]??={date:k,heure:String(l['Heure']||''),valeur:0,hors70:0,vente:0,marge:0,articles:0,negNb:0,negVal:0,ray:{}};
   const a=n(l['Valeur achat HT positifs (€)']),nb=n(l['Articles stock > 0']),nn=n(l['Articles stock négatif']),nv=n(l['Valeur achat HT négatifs (€)']);j.valeur+=a;if(!String(l['Activité']).startsWith('70'))j.hors70+=a;j.vente+=n(l['Valeur vente TTC positifs (€)']);j.marge+=n(l['Marge HT positifs (€)']);j.articles+=nb;j.negNb+=nn;j.negVal+=nv;const r=j.ray[l['Rayon']]??={r:l['Rayon'],v:0,nb:0,nn:0,nv:0};r.v+=a;r.nb+=nb;r.nn+=nn;r.nv+=nv}
  const L=Object.values(J);if(!L.length)throw Error('aucun relevé dans l’onglet Données');const a2=v=>Math.round(v*100)/100;let i=0;
  for(const {ray,...j} of L){for(const k of['valeur','hors70','vente','marge','negVal'])j[k]=a2(j[k]);j.rayons=Object.values(ray).map(r=>({...r,v:a2(r.v),nv:a2(r.nv)}));dire(`Enregistrement ${++i} sur ${L.length}…`);await self.Compte.api('releve',{suivi:'valorisation',releve:j})}
  await charge();
  dire(`Import terminé : ${L.length} jour${L.length>1?'s':''} dans l’historique.`)
 }catch(x){dire('Import non abouti : '+(x.message||'fichier illisible')+'.')}}
addEventListener('hashchange',()=>{if(!moi)return;S.ray=null;dessin();scrollTo(0,0)});

const recois=t=>{if(t===brut)return;brut=t;const d=JSON.parse(t);S.suivis=d.suivis;S.rel=d.releves;S.vus=Object.fromEntries(d.traites.map(k=>[k,true]));redess()};
let lu=0;async function charge(){lu=Date.now();recois(await self.Compte.lire('donnees',true))}
let minuteur;
/* demarre(compte) apres connexion ; arrete() efface tout de l'ecran */
self.App={
 async demarre(m){moi=m;dire('Chargement des relevés…');try{await charge();dire('')}catch(x){dire(x.message)}
  clearInterval(minuteur);minuteur=setInterval(()=>document.hidden||charge().catch(()=>{}),30*60000)},
 arrete(){clearInterval(minuteur);moi=null;brut='';Object.assign(S,{suivis:{},rel:{},vus:{},ray:null,ind:null});obs.disconnect();$('vue').innerHTML='';$('nav').innerHTML=MARQUE;if($('dl').open)$('dl').close()},
 dire
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&moi&&Date.now()-lu>5*60000)charge().catch(()=>{})});
}
