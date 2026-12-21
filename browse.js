// Browse every work: search and filter the full collection from local files.
// data/core.js and data/text.js hold all 139,752 records, one column per field (loaded by the page script).
// data/detail/N.js holds the longer fields, split into 128 files by id % 128, loaded when a work is opened.
// Pictures come from the museum's IIIF image server, only for the works on screen.
{
const $=i=>document.getElementById(i), fmt=n=>n.toLocaleString('en-US');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const PAGE=60, KEY='aic-browse-v1';

// Hue bands for the color filter. Same gray rule as the essay: saturation under 10 counts as nearly gray.
const HUES=[['Red',345,15],['Orange',15,45],['Yellow',45,70],['Green',70,165],['Cyan',165,200],['Blue',200,260],['Purple',260,300],['Pink',300,345]];
const hueOf=(h,s)=>h<0?-1:s<10?8:HUES.findIndex(([,a,b])=>a>b?(h>=a||h<b):(h>=a&&h<b));

let C=null,V=null,N=0,hay=null,hueIx=null,list=[],shown=0,deferred=null,started=false;
const detail={};
const ui=['q','type','dept','place','from','to','sort','onview','pd','img'];
let state={q:'',type:'',dept:'',place:'',from:'',to:'',sort:'featured',onview:false,pd:false,img:false,hue:-2};

function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}}
function restore(saved){
  try{Object.assign(state,saved||JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
  for(const k of ui){const e=$('b-'+k);if(!e)continue;if(e.type=='checkbox')e.checked=!!state[k];else e.value=state[k]??''}
  paintHues();
}
window.claude?.hot?.snapshot?.(()=>state);

const rgb=(h,s,l)=>{s/=100;l/=100;const a=s*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))))};return`rgb(${f(0)},${f(8)},${f(4)})`};
const color=i=>C.h[i]<0?'var(--line)':rgb(C.h[i],C.s[i],C.l[i]);
const uuid=x=>x.slice(0,8)+'-'+x.slice(8,12)+'-'+x.slice(12,16)+'-'+x.slice(16,20)+'-'+x.slice(20);
const pic=(i,w)=>C.img[i]?`https://www.artic.edu/iiif/2/${uuid(C.img[i])}/full/${w},/0/default.jpg`:'';
const yearText=y=>y==null?'':y<0?(-y)+' BCE':String(y);

function paintHues(){
  const row=$('b-hues');if(!row)return;
  row.innerHTML=[['Any',-2],...HUES.map((h,i)=>[h[0],i]),['Nearly gray',8],['No color',-1]].map(([n,v])=>{
    const sw=v==-2?'conic-gradient(red,orange,yellow,lime,cyan,blue,magenta,red)':v==8?'#9a979e':v==-1?'transparent':rgb((HUES[v][1]+((HUES[v][2]-HUES[v][1]+360)%360)/2)%360,75,52);
    return`<button type="button" data-h="${v}" aria-pressed="${state.hue==v}"><i style="background:${sw}"></i>${n}</button>`}).join('');
}

async function load(){
  if(started)return;started=true;
  const bar=$('b-load');bar.hidden=false;
  try{
    const[K,T]=await Promise.all([window.AIC_LOAD.core,window.AIC_LOAD.text]);
    C={...K,...T};C.artist=T.artist;V={...K.vocab,artist:T.artistV};N=K.n;
  }catch(e){$('b-progt').textContent='The collection could not be loaded. Try reloading the page.';return}
  hay=new Array(N);hueIx=new Int8Array(N);
  for(let i=0;i<N;i++){hay[i]=fold(C.title[i]+' \u0001 '+V.artist[C.artist[i]]+' \u0001 '+C.date[i]+' \u0001 '+C.id[i]);hueIx[i]=hueOf(C.h[i],C.s[i])}
  const opts=(id,voc,col,limit)=>{
    const n=new Map();for(let i=0;i<N;i++)n.set(col[i],(n.get(col[i])||0)+1);
    const top=[...n].filter(([k])=>voc[k]).sort((a,b)=>b[1]-a[1]).slice(0,limit);
    $(id).insertAdjacentHTML('beforeend',top.map(([k,c])=>`<option value="${k}">${esc(voc[k])} (${fmt(c)})</option>`).join(''));
  };
  opts('b-type',V.type,C.type,99);opts('b-dept',V.dept,C.dept,99);opts('b-place',V.place,C.place,120);
  $('b-total').textContent=fmt(N);
  bar.hidden=true;$('b-tools').inert=false;$('b-tools').classList.remove('off');
  restore(deferred);run();
}

function run(){
  if(!C)return;
  const words=fold(state.q.trim()).split(/\s+/).filter(Boolean);
  const t=state.type===''?-1:+state.type,d=state.dept===''?-1:+state.dept,p=state.place===''?-1:+state.place;
  const y0=state.from===''?null:+state.from,y1=state.to===''?null:+state.to,hu=+state.hue;
  const out=[];
  for(let i=0;i<N;i++){
    if(t>=0&&C.type[i]!==t)continue;if(d>=0&&C.dept[i]!==d)continue;if(p>=0&&C.place[i]!==p)continue;
    if(state.onview&&!C.onview[i])continue;if(state.pd&&!C.pd[i])continue;if(state.img&&!C.img[i])continue;
    if(hu!=-2&&hueIx[i]!==hu)continue;
    if(y0!=null||y1!=null){const y=C.year[i];if(y==null||(y0!=null&&y<y0)||(y1!=null&&y>y1))continue}
    if(words.length){const h=hay[i];let ok=true;for(const w of words)if(!h.includes(w)){ok=false;break}if(!ok)continue}
    out.push(i);
  }
  const s=state.sort,ttl=i=>C.title[i]||'\uffff';
  if(s=='old')out.sort((a,b)=>(C.year[a]??1e9)-(C.year[b]??1e9));
  else if(s=='new')out.sort((a,b)=>(C.year[b]??-1e9)-(C.year[a]??-1e9));
  else if(s=='title')out.sort((a,b)=>ttl(a).localeCompare(ttl(b)));
  else if(s=='color')out.sort((a,b)=>(hueIx[a]<0)-(hueIx[b]<0)||(C.s[a]<10)-(C.s[b]<10)||C.h[a]-C.h[b]||C.l[a]-C.l[b]);
  list=out;shown=0;$('b-grid').innerHTML='';more();
  $('b-count').textContent=out.length==N?`All ${fmt(N)} works`:`${fmt(out.length)} of ${fmt(N)} works`;
  save();
}

function card(i){
  const a=V.artist[C.artist[i]],g=V.gallery[C.gallery[i]];
  return`<li><button type="button" class="card" data-i="${i}"><span class="sw" style="background:${color(i)}">${C.img[i]?`<img src="${pic(i,200)}" alt="" loading="lazy" onerror="this.remove()">`:''}</span>`+
    `<b>${esc(C.title[i]||'Untitled')}</b><span>${esc([a,C.date[i]].filter(Boolean).join(', '))}</span>`+
    (C.onview[i]?`<em>On view${g?' · '+esc(g):''}</em>`:'')+`</button></li>`;
}
function more(){
  const next=list.slice(shown,shown+PAGE);shown+=next.length;
  $('b-grid').insertAdjacentHTML('beforeend',next.map(card).join(''));
  $('b-more').hidden=shown>=list.length;
  $('b-more').textContent=`Show ${fmt(Math.min(PAGE,list.length-shown))} more`;
  $('b-empty').hidden=list.length>0;
}

// Detail files are scripts that call AIC_DETAIL(bucket, records), so they load from disk too.
const waiting={};
window.AIC_DETAIL=(b,recs)=>{detail[b]=recs;(waiting[b]||[]).forEach(f=>f());delete waiting[b]};
const getDetail=b=>detail[b]?Promise.resolve(detail[b]):new Promise(res=>{
  if(!waiting[b]){waiting[b]=[];const t=document.createElement('script');t.src=`data/detail/${b}.js`;
    t.onerror=()=>{detail[b]={};(waiting[b]||[]).forEach(f=>f());delete waiting[b]};document.head.append(t)}
  waiting[b].push(()=>res(detail[b]))});

async function open(i){
  const id=C.id[i],dlg=$('b-dlg'),b=id%128;
  const row=(k,v)=>v?`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`:'';
  const draw=x=>{
    const[artistDisp,medium,dims,credit,ref,desc,alt,style]=x||[];
    const im=$('b-dbody').querySelector('.big img');if(im&&alt)im.alt=alt;
    $('b-dtext').innerHTML=`<h3 id="b-dt">${esc(C.title[i]||'Untitled')}</h3><p class="by">${esc(artistDisp||V.artist[C.artist[i]]||'Artist unknown')}</p>`+
      (desc?`<p>${esc(desc)}</p>`:'')+
      `<dl>${row('Date',C.date[i])}${row('Type',V.type[C.type[i]])}${row('Medium',medium)}${row('Size',dims)}${row('Place of origin',V.place[C.place[i]])}${row('Style',style)}${row('Department',V.dept[C.dept[i]])}`+
      `${row('On view',C.onview[i]?(V.gallery[C.gallery[i]]||'Yes'):'Not on view')}${row('Public domain',C.pd[i]?'Yes':'No')}${row('Credit',credit)}${row('Reference number',ref)}</dl>`+
      (x?'':'<p class="note">Loading more details…</p>')+
      `<p><a href="https://www.artic.edu/artworks/${id}" target="_blank" rel="noopener">See this work on artic.edu</a></p>`;
  };
  $('b-dbody').innerHTML=`<div class="big" style="background:${color(i)}">${C.img[i]?`<img src="${pic(i,843)}" alt="${esc(C.title[i]||'')}" onerror="this.remove()">`:''}<span>${C.img[i]?'Background: the representative color on file':'No image on file'}</span></div><div id="b-dtext"></div>`;
  draw(detail[b]?.[id]);
  if(!dlg.open)dlg.showModal();
  if(!detail[b]){const d=await getDetail(b);if(dlg.open&&C.id[i]===id&&$('b-dt'))draw(d[id]||[])}
}

// Events
for(const k of ui){const e=$('b-'+k);e.addEventListener(e.type=='checkbox'||e.tagName=='SELECT'?'change':'input',()=>{
  state[k]=e.type=='checkbox'?e.checked:e.value;clearTimeout(e._t);e._t=setTimeout(run,k=='q'?180:0)})}
$('b-form').addEventListener('submit',e=>e.preventDefault());
$('b-hues').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;state.hue=+b.dataset.h;paintHues();run()});
$('b-reset').addEventListener('click',()=>{state={q:'',type:'',dept:'',place:'',from:'',to:'',sort:'featured',onview:false,pd:false,img:false,hue:-2};restore(state);run()});
$('b-more').addEventListener('click',more);
$('b-grid').addEventListener('click',e=>{const c=e.target.closest('.card');if(c)open(+c.dataset.i)});
$('b-close').addEventListener('click',()=>$('b-dlg').close());
$('b-dlg').addEventListener('click',e=>{if(e.target===e.currentTarget)e.currentTarget.close()});
$('b-start').addEventListener('click',load);
addEventListener('claude:export',e=>e.detail.setRows('#b-grid',list.slice(0,5000).map(i=>({Title:C.title[i],Artist:V.artist[C.artist[i]],Date:C.date[i],Type:V.type[C.type[i]],Department:V.dept[C.dept[i]],'On view':C.onview[i]?(V.gallery[C.gallery[i]]||'Yes'):'No',Link:'https://www.artic.edu/artworks/'+C.id[i]}))));

paintHues();
const boot=d=>{deferred=d&&Object.keys(d).length?d:null};
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data);
// Start loading once the section is near, or straight away if the page opens at #browse.
const near=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)){near.disconnect();load()}},{rootMargin:'800px 0px'});
near.observe($('browse'));
if(location.hash=='#browse')load();
}
