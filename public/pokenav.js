'use strict';
// Where to find every Pokemon: pokemon-places.json is made from the server's tables (E:\\unova-tests\\where-guide\\make.js)
{
const T='Normal Fighting Flying Poison Ground Rock Bug Ghost Steel Fire Water Grass Electric Psychic Ice Dragon Dark'.split(' '),
C='#c9c6b0 #f08a78 #b5a8f5 #d18ad6 #e3c878 #cdb968 #b9c93c #a998d8 #bfc3d8 #ff9a55 #7fb0ff #86d36b #ffdb4a #ff8fb0 #9fe3e0 #a58bff #a9968a'.split(' '),
W=['Grass or cave','Dark grass','Rustling grass','Surfing','Rippling water','Fishing','Fishing in ripples'],
K=[['every Pokémon',()=>1],['in the wild',x=>x[3].some(r=>!r[7])],['wild after the game',x=>x[3].some(r=>r[7])],['other ways only',x=>!x[3].length]],
$=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`),low=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''),
ART='https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/versions/generation-v/black-white/';
let D=[],kind=0,ver='';
const link=i=>`<button class="go" data-go="${+i}">${esc(D[i-1][1])}</button>`;
const row=r=>`<li><b>${esc(r[0])}</b><span class="lv">Level ${r[2]}${r[3]>r[2]?'–'+r[3]:''}</span><span class="pc">${r[4]}%</span><span>${W[r[1]]}</span>${r[5]==='B'?'<em class="bk">Black only</em>':r[5]==='W'?'<em class="wt">White only</em>':''}${r[6]?`<em>${esc(r[6])}</em>`:''}${r[7]?'<em class="post">After the game</em>':''}${r[8]?'<em class="live">Event now</em>':''}</li>`;
const draw=()=>{const q=low($('q').value.trim()),pl=$('place').value||[...$('place').options].map(o=>o.value).find(v=>v&&low(v)===q)||'',ty=$('type').value,exact=/^#?\d+$/.test(q)?+q.replace('#',''):0;
 const pick=x=>x[3].filter(r=>(!ver||r[5].includes(ver))&&(!pl||r[0]===pl)&&(kind===1?!r[7]:kind===2?r[7]:1));
 const S=D.map(x=>[x,pick(x)]).filter(([x,r])=>K[kind][1](x)&&(ty===''||x[2].includes(+ty))&&(!pl||r.length||x[5].some(e=>e.startsWith(pl)))&&(kind!==1&&kind!==2||r.length)&&(!q||low(pl)===q||(exact?x[0]===exact:low(x[1]).includes(q)||r.some(y=>low(y[0]).includes(q))||x[5].some(e=>low(e).includes(q)))));
 $('count').textContent=S.length?`${S.length} Pokémon`:'Nothing matches. Try another name or place, or clear a filter.';
 $('list').innerHTML=S.map(([x,r])=>`<article><img src="${ART}${x[0]}.png" alt="" width="96" height="96" loading="lazy" decoding="async"><div><span class="no">#${String(x[0]).padStart(3,'0')}</span><h2>${esc(x[1])}</h2><div class="ty">${x[2].map(t=>`<span><i style="background:${C[t]}"></i>${T[t]}</span>`).join('')}</div></div><ul>${r.map(row).join('')}${x[5].map(e=>`<li><span>${esc(e)}</span></li>`).join('')}${x[6]?'<li><span>Rare wild encounter: PokéNav shows where it is now</span></li>':''}${x[4].map(([a,h])=>`<li><span>Evolve ${link(a)} ${esc(h)}</span></li>`).join('')}${ver&&!r.length&&x[3].length&&!pl?`<li><span>Not in the wild in ${ver==='B'?'Black':'White'}</span></li>`:''}</ul></article>`).join('');
 document.querySelectorAll('.orb').forEach((b,i)=>b.setAttribute('aria-pressed',i===kind));document.querySelectorAll('#ver button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===ver))};
// the page's own list has everything; the server's list (functions/api/[what].js) takes over the wild places, so
// changes in the game show by themselves. No answer: the list as it was made.
const SE=['spring','summer','autumn','winter'];
const use=l=>{const wild=l&&l.wild;$('fresh').textContent=wild?`Live from the game, ${new Date(l.at||Date.now()).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})}.`:'The live list isn’t available right now, so events and recent changes may be missing.';
 if(wild)for(const x of D){x[3]=(wild[x[0]]||[]).filter(r=>W[r[1]]).map(r=>[...r.slice(0,6),[...r[6]].map(c=>SE[c]).join(', '),r[7],r[8]]);x[5]=x[5].filter(e=>!e.endsWith('5%, for everyone'))}};
const live=fetch('/api/pokenav').then(r=>r.ok?r.json():null).catch(()=>null);
Promise.all([fetch('pokemon-places.json?v=1').then(r=>r.json()),live]).then(([j,l])=>{D=j;use(l);
 $('orbs').innerHTML=K.map(([n,f],i)=>`<button class="orb" id="kind-${i}" data-k="${i}"><span class="big">${D.filter(f).length}</span>${n}</button>`).join('');
 const P=[...new Set(D.flatMap(x=>x[3].map(r=>r[0])))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
 for(const p of P)$('place').add(new Option(p,p));T.forEach((t,i)=>$('type').add(new Option(t,i)));
 $('q').oninput=$('place').onchange=$('type').onchange=draw;
 document.addEventListener('click',e=>{const k=e.target.closest('[data-k]'),v=e.target.closest('[data-v]'),g=e.target.closest('[data-go]');
  if(k)kind=+k.dataset.k;else if(v)ver=v.dataset.v;else if(g){kind=0;ver='';$('place').value=$('type').value='';$('q').value=D[g.dataset.go-1][1];scrollTo(0,0)}else return;draw()});
 document.addEventListener('error',e=>{if(e.target.matches&&e.target.matches('.pk img'))e.target.style.visibility='hidden'},true);
 draw()}).catch(()=>{$('count').textContent='The list could not load. Reload the page to try again.'});
}
