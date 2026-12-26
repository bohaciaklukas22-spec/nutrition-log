{
// ---------- nutrients: key, label, unit, group, decimals. Order of K matches the value arrays in foods.json / usda.json
const K='kcal prot carb fat fib sug sat mono poly ala epa dha chol a ret b1 b2 b3 b5 b6 b12 fol choline c d e k ca fe mg p kal na zn cu mn se la'.split(' ');
const IX=Object.fromEntries(K.map((k,i)=>[k,i]));
const NU=[['kcal','Energy','kcal','Macros',0],['prot','Protein','g','Macros',0],['carb','Carbs','g','Macros',0],['fat','Fat','g','Macros',0],['fib','Fibre','g','Macros',0],['sug','Sugars','g','Macros',0],['sat','Saturated fat','g','Macros',0],['mono','Monounsaturated fat','g','Macros',0],['poly','Polyunsaturated fat','g','Macros',0],['chol','Cholesterol','mg','Macros',0],['la','Omega-6 linoleic acid','g','Macros',1],['ala','Omega-3 ALA','g','Macros',1],['n3','Omega-3 EPA + DHA','mg','Macros',0],
['a','Vitamin A','µg','Vitamins',0],['b1','B1 thiamin','mg','Vitamins',2],['b2','B2 riboflavin','mg','Vitamins',2],['b3','B3 niacin','mg','Vitamins',1],['b5','B5 pantothenic acid','mg','Vitamins',1],['b6','B6','mg','Vitamins',2],['fol','B9 folate','µg','Vitamins',0],['b12','B12','µg','Vitamins',1],['choline','Choline','mg','Vitamins',0],['c','Vitamin C','mg','Vitamins',0],['d','Vitamin D','µg','Vitamins',1],['e','Vitamin E','mg','Vitamins',1],['k','Vitamin K','µg','Vitamins',0],
['ca','Calcium','mg','Minerals',0],['fe','Iron','mg','Minerals',1],['mg','Magnesium','mg','Minerals',0],['p','Phosphorus','mg','Minerals',0],['kal','Potassium','mg','Minerals',0],['na','Sodium','mg','Minerals',0],['zn','Zinc','mg','Minerals',1],['cu','Copper','mg','Minerals',2],['mn','Manganese','mg','Minerals',1],['se','Selenium','µg','Minerals',0]];
const ND=Object.fromEntries(NU.map(n=>[n[0],n])),MEALS=['Breakfast','Lunch','Dinner','Snacks'];
// age from the date of birth, so it is always current; older profiles only have a typed age
function ageOf(p){if(!p.born)return p.age;const[y,m,d]=p.born.split('-').map(Number),n=new Date(),a=n.getFullYear()-y;return n.getMonth()+1<m||(n.getMonth()+1===m&&n.getDate()<d)?a-1:a}
// EFSA adult reference values; only for healthy adults, not pregnancy or breastfeeding
function targets(p){const m=p.sex==='m',k=p.kcal,mj=k*.004184;return{kcal:k,prot:p.prot,carb:p.carb,fat:p.fat,fib:25,ala:k*.005/9,la:k*.04/9,n3:250,
a:m?750:650,b1:.1*mj,b2:1.6,b3:1.6*mj,b5:5,b6:m?1.7:1.6,fol:330,b12:4,choline:400,c:m?110:95,d:15,e:m?13:11,k:70,
ca:ageOf(p)<25?1000:950,fe:m||ageOf(p)>50?11:16,mg:m?350:300,p:550,kal:3500,zn:m?11.7:9.3,cu:m?1.6:1.3,mn:3,se:70}}
const limits=p=>({sat:p.kcal*.1/9,na:2000}); // stay-under values
const UL={ret:3000,b6:12,d:100,e:300,ca:2500,zn:25,cu:5,se:255,fe:40};

// ---------- state
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const pad=x=>String(x).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>iso(new Date()),shift=(s,n)=>{const[a,b,c]=s.split('-').map(Number);return iso(new Date(a,b-1,c+n,12))};
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=s=>{s=String(s??'').trim().replace(',','.');if(!s)return null;const v=+s;return isFinite(v)&&v>=0?v:null};
const fmt=(v,d=0)=>v==null?'–':v.toLocaleString('en-GB',{maximumFractionDigits:d});
const nf=(k,v)=>fmt(v,ND[k][4]);
const SCAN=true; // the home-screen build turns this on: inside Claude a page gets no camera and no outside database
if(navigator.standalone)document.documentElement.classList.add('ios');
let S={},core=[],big=null,byId={},view='diary',date=today(),ov=null,range=7,sync='Saved in this phone. Copy a backup from time to time.',storeBad=false;
try{S=JSON.parse(localStorage.nutlog1||'{}')}catch{}
const persist=()=>{try{localStorage.nutlog1=JSON.stringify(S);storeBad=false}catch{storeBad=true}};
// records: p = profile, fav = starred, d_DATE = a day, f_ID = an own or USDA food. Each has t = last change
function put(id,rec){S[id]={...rec,t:Date.now()};persist();push(id)}
const day=d=>S['d_'+d]||{items:[]},prof=()=>S.p&&S.p.kcal?S.p:null,favs=()=>S.fav?.ids||[];
const food=id=>{const f=S['f_'+id];return f?[id,f.n,f.po,f.v,f]:byId[id]};
let col=null,q=Promise.resolve();
function push(id){if(!col)return;q=q.then(()=>col.doc(id).set({t:S[id].t,j:JSON.stringify(S[id])})).then(()=>{sync='Saved to your Claude account'},()=>{sync='Not synced, saved on this device'})}
async function connect(){try{const[db,user]=await Promise.all([claude.use('db'),claude.use('user')]);const me=db&&user&&await user.id();if(!me)return;
 const c=db.collection('data/users/'+me);let first=true;
 c.onSnapshot(sn=>{const seen={};let ch=false;for(const d of sn.docs){const x=d.data();seen[d.id]=x.t;if(!S[d.id]||x.t>S[d.id].t){try{S[d.id]=JSON.parse(x.j);ch=true}catch{}}}
  if(first&&!sn.metadata?.fromCache){first=false;col=c;sync='Saved to your Claude account';for(const id in S)if(!(seen[id]>=S[id].t))push(id)}
  if(ch){persist();look();if(!ov)draw()}},()=>{sync='Not synced, saved on this device'})}catch{}}

// ---------- look: one header colour + one accent; every other tint is mixed from them
// linen, navy and amber are one fixed palette: 60 % linen, 30 % navy, 10 % amber
const LINEN={'--bg':['#f2ece4','#0c1528'],'--soft':['#e5ded5','#1b2a49'],'--line':['#d7d1ca','#2c3b5c'],'--acc':['#ffb020','#ffb020'],'--on':['#13203b','#13203b'],'--txt':['#13203b','#ffb020'],'--ink':['#13203b','#f2ece4'],'--dim':['#4d566a','#b9b6b4'],'--band':['#13203b','#13203b'],'--bok':['#13203b','#d7d1ca'],'--bov':['#ffb020','#ffb020'],'--blo':['#ffb020','#ffb020'],'--bhi':['#e07b00','#e88a14']}; // --bhi: above 100 %
const LOOKS={linen:['Linen','#13203b','#ffb020'],plum:['Plum','#4a1237','#b01657'],ocean:['Ocean','#0b3a5b','#0a6fb0'],forest:['Forest','#17402a','#23784a'],berry:['Berry','#7a1030','#c21d4b'],orange:['Orange','#8a3508','#c04a08'],violet:['Violet','#35206e','#6b3fd1'],teal:['Teal','#0b4648','#0b7a7c'],graphite:['Graphite','#26282c','#4b5058']};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),hex=a=>'#'+a.map(x=>pad(Math.round(x).toString(16))).join('');
const lum=h=>{const[a,b,c]=rgb(h).map(x=>(x/=255)<=.03928?x/12.92:((x+.055)/1.055)**2.4);return .2126*a+.7152*b+.0722*c};
const con=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const mix=(a,b,p)=>{const x=rgb(a),y=rgb(b);return hex(x.map((v,i)=>v+(y[i]-v)*p))};
const until=(c,to,bg,min)=>{let o=c;for(let p=0;p<=1&&con(o,bg)<min;p+=.05)o=mix(c,to,p);return o}; // keeps any colour readable
const getLook=()=>{const l={c:'linen',mode:'auto',head:'solid',...S.look};return l.r?l:{...l,c:'linen'}};
function look(l=getLook()){const[,b,a]=l.c[0]==='#'?[0,l.c,l.c]:LOOKS[l.c]||LOOKS.linen,st=document.documentElement.style,D=mix('#0e0e10',b,.18),ld=(x,y)=>`light-dark(${x},${y})`,soft=mix('#ffffff',a,.07),softD=mix(D,'#ffffff',.08);
 const band=until(b,'#000000','#ffffff',7),al=until(a,'#000000',soft,4.6),ad=until(a,'#ffffff',softD,5),plain=l.head==='plain';
 const v={'--txt':ld(al,ad),'--bok':ld('#3b7d36','#8fce7f'),'--bov':ld('#a06100','#f2b84b'),'--blo':ld('#c5371f','#ff8a73'),'--bhi':'var(--bok)','--bg':ld('#ffffff',D),'--soft':ld(soft,softD),'--line':ld(mix('#ffffff',a,.16),mix(D,'#ffffff',.17)),'--acc':ld(al,ad),'--on':ld('#ffffff',mix('#000000',b,.3)),'--ink':ld(mix('#1a1a1c',b,.2),'#f5f0f3'),'--dim':ld('#62595f','#b9b0b6'),
  '--band':plain?'var(--bg)':ld(band,mix(band,'#000000',.2)),'--bt':plain?'var(--ink)':'#fff','--bl':plain?'var(--line)':'transparent','--bb':plain?'var(--line)':'#ffffff2e','--m1':plain?ld('#c9305f','#ff94b8'):'#ff94b8','--m2':plain?ld('#b87a00','#ffd05c'):'#ffd05c','--m3':plain?ld('#5d8a1f','#bfe07f'):'#bfe07f'};
 const ln=l.c==='linen';if(ln){for(const k in LINEN)v[k]=ld(...LINEN[k]);if(plain){v['--band']='var(--bg)';v['--m1']=v['--m2']=v['--m3']='#ffb020'}else{v['--m1']='#ffb020';v['--m2']='#f2ece4';v['--m3']='#d7d1ca'}}
 for(const k in v)st.setProperty(k,v[k]);const tc=document.querySelector('meta[name=theme-color]');if(tc)tc.content=plain?(l.mode==='dark'?(ln?'#0c1528':D):ln?'#f2ece4':'#ffffff'):ln?'#13203b':band;st.colorScheme=l.mode==='auto'?'':l.mode}
const setLook=x=>{put('look',{...getLook(),...x,r:1});look();const y=scrollY;draw();scrollTo(0,y)};
function lookUI(){const l=getLook(),cu=l.c[0]==='#',ch=(k,o)=>`<div class="chips">${o.map(([v,t])=>btn('look',t,'',`data-k="${k}" data-x="${v}" aria-pressed="${l[k]===v}"`)).join('')}</div>`;
 return`<section id="looks"><h2>Appearance</h2><div class="sw">${Object.entries(LOOKS).map(([k,[n,b,a]])=>btn('look',`<i style="--x:${b};--y:${a}"></i>${n}`,'',`data-k="c" data-x="${k}" aria-pressed="${l.c===k}"`)).join('')}<label aria-pressed="${cu}"><i style="${cu?`background:${l.c}`:'background:conic-gradient(red,#fc0,#0b0,#0cf,#30f,#f0c,red)'}"></i>My colour<input type="color" id="mycol" aria-label="My colour" value="${cu?l.c:'#b01657'}"></label></div>
 <h3 style="padding-top:16px">Background</h3>${ch('mode',[['auto','Automatic'],['light','Light'],['dark','Dark']])}<h3>Header</h3>${ch('head',[['solid','In colour'],['plain','Plain']])}</section>`}
look();

// ---------- maths
// a supplement is a record f_s_ID whose values are for one dose; one dose is logged as 100, meal 4
const isSup=id=>id.startsWith('s_');
const val=(v,k)=>k==='n3'?(v[IX.epa]==null||v[IX.dha]==null?null:(v[IX.epa]+v[IX.dha])*1000):v[IX[k]];
function total(items){const s={},kn={};let e=0;const ks=[...NU.map(n=>n[0]),'ret'];ks.forEach(k=>s[k]=kn[k]=0);s.supMg=s.supFol=0;
 for(const i of items){const f=food(i.f);if(!f)continue;const kc=(f[3][0]||0)*i.g/100;e+=kc;if(isSup(i.f)){s.supMg+=(val(f[3],'mg')||0)*i.g/100;s.supFol+=(val(f[3],'fol')||0)*i.g/170}for(const k of ks){const x=val(f[3],k);if(x!=null){s[k]+=x*i.g/100;kn[k]+=kc}}}
 const cov={};ks.forEach(k=>cov[k]=e?kn[k]/e:1);return{s,cov,e}}
function counts(d){const r=day(d);if(!r.items.length)return false;if(r.cnt!=null)return r.cnt;return d<today()&&total(r.items).e>=prof().kcal*.5}
function average(n){const ds=[];for(let i=n-1;i>=0;i--){const d=shift(today(),-i);if(counts(d))ds.push(total(day(d).items))}
 if(!ds.length)return null;const s={},cov={};for(const k in ds[0].s){s[k]=ds.reduce((a,x)=>a+x.s[k],0)/ds.length;cov[k]=ds.reduce((a,x)=>a+x.cov[k],0)/ds.length}return{s,cov,n:ds.length}}
function review(n){const a=average(n);if(!a)return null;const T=targets(prof()),L=limits(prof()),r={n:a.n,a,low:[],ok:[],high:[],unk:[]};
 for(const[k]of NU){const x=a.s[k],o={k,x,t:T[k]??L[k],pct:x/(T[k]??L[k])*100};
  if(!(T[k]||L[k]))continue; // shown in the diary, but there is no reference value
  if(L[k]){if(a.cov[k]<.75&&o.pct<100)r.unk.push(o);else(o.pct>105?r.high:r.ok).push(o);continue}
  const sp=k==='mg'&&a.s.supMg>250?250:k==='fol'&&a.s.supFol>1000?1000:0;if(sp){r.high.push({...o,ul:sp,sup:1});continue}
  const u=k==='a'?a.s.ret:x;if(UL[k]&&u>UL[k]){r.high.push({...o,ul:UL[k]});continue}
  if(['kcal','carb','fat'].includes(k)&&o.pct>115){r.high.push(o);continue}
  if(o.pct>=90)r.ok.push(o);else(a.cov[k]<.75?r.unk:r.low).push(o)}
 r.low.sort((a,b)=>a.pct-b.pct);r.unk.sort((a,b)=>a.pct-b.pct);return r}

// ---------- recipes: S.f_ID = {n, po, v (per 100 g of the finished dish), rec:{it:[[foodId, grams]], st:[steps], w: finished weight or null, srv: portions}}
const raw=it=>it.reduce((a,x)=>a+(x[1]||0),0),dish=d=>d.w||raw(d.it);
function recipeVals(it,w){const e=it.reduce((a,[id,g])=>a+(food(id)?.[3][0]||0)*g/100,0);
 return K.map((k,i)=>{let s=0,miss=0;for(const[id,g]of it){const f=food(id),x=f?.[3][i];if(x==null)miss+=(f?.[3][0]||0)*g/100;else s+=x*g/100}return !w||(e&&miss/e>.25)?null:+(s/w*100).toPrecision(5)})}
function putRecipe(id,n,d){const w=dish(d);put('f_'+id,{n,po:[['1 portion',+(w/d.srv).toFixed(1)],['whole dish',+w.toFixed(1)]],v:recipeVals(d.it,w),rec:d})}
// a corrected food also corrects the recipes that use it
function refresh(id){for(const k in S)if(k.startsWith('f_c')&&S[k].rec&&!S[k].del&&S[k].rec.it.some(x=>x[0]===id))putRecipe(k.slice(2),S[k].n,S[k].rec)}
const facts=(v,g)=>`<div class="fact n">${[['kcal','kcal'],['prot','protein'],['carb','carbs'],['fat','fat']].map(([k,l],i)=>`<div><b>${v[i]==null?'–':fmt(v[i]*g/100)+(i?' g':'')}</b><span>${l}</span></div>`).join('')}</div>`;

function upgrade(){for(const k in S)if(k.startsWith('f_c')&&S[k].rec&&!S[k].del&&S[k].v[IX.la]==null&&S[k].rec.it.every(x=>food(x[0]))&&recipeVals(S[k].rec.it,dish(S[k].rec))[IX.la]!=null)putRecipe(k.slice(2),S[k].n,S[k].rec)}

// ---------- pieces
const dayName=d=>d===today()?'Today':d===shift(today(),-1)?'Yesterday':new Date(d+'T12:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});
const bar=(p,c)=>`<span class="bar" style="${c?'--c:'+c:''}"><i style="width:${Math.max(0,Math.min(100,p||0))}%"></i></span>`;
const btn=(a,l,c='',x='')=>`<button type="button" class="${c}" data-a="${a}" ${x}>${l}</button>`;
function nrow(k,x,cov){const p=prof(),T=targets(p),L=limits(p),t=T[k]??L[k],n=ND[k],pc=t?x/t*100:null,c=Math.round(pc)>100?'var(--bhi)':L[k]?'var(--bok)':pc>=90?'var(--bok)':pc>=50?'var(--bov)':'var(--blo)';
 return`<button type="button" class="nu" data-a="nut" data-k="${k}"><span class="n sm">${cov<.75?'≥ ':''}${nf(k,x)}${t?' / '+(L[k]?'max ':'')+nf(k,t):''} ${n[2]}${pc!=null?` · <strong>${fmt(pc)}%</strong>`:''}</span><b>${n[1]}</b>${pc!=null?bar(pc,c):''}</button>`}
function head(){return`<div class="top"><div class="w"><header>${btn('close','Close','txt')}<h2>${esc(ov.title||'')}</h2>${ov.type==='search'&&!ov.rc&&!ov.vp?btn('voice','Dictate','txt'):''}</header>`}
const ICON={diary:'<path d="M5 4h14v16H5zM9 9h6M9 13h6"/>',report:'<path d="M5 20v-7M12 20V5M19 20v-10"/>',add:'<path d="M12 4v16M4 12h16"/>',foods:'<path d="M12 8c-2-3-7-2-7 4 0 5 4 9 7 7 3 2 7-2 7-7 0-6-5-7-7-4zM12 8c0-3 1-4 3-5"/>',profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 4-7 8-7s8 2 8 7"/>'};
function draw(){if(!prof()&&view!=='foods')view='profile';
 $('nav').innerHTML=[['diary','Diary'],['report','Report'],['add',''],['foods','Foods'],['profile','Profile']].map(([v,l])=>`<button type="button" data-a="${v==='add'?'add':'go'}" data-v="${v}" ${v==='add'?'class="plus" aria-label="Add food"':''} ${v===view?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[v]}</svg>${l}</button>`).join('');
 $('app').innerHTML={diary,report,foods,profile}[view]()}

// ---------- photo and side panel
const FACE='<g><path d="M150 14C126 14 119 32 121 50C122 64 128 76 135 83C141 88 146 90 150 90" fill="#f2ece4"/><path d="M150 10C122 9 113 30 119 52L124 54C124 42 128 35 136 32C142 34 146 34 150 33" fill="#4d566a"/><path d="M130 79C130 91 127 98 122 104L150 121L150 90C142 89 135 85 130 79Z" fill="#f2ece4"/><path d="M126 94C119 103 104 109 87 113C104 113 128 115 146 121L123 105Z" fill="#ffb020"/><path d="M100 117C90 112 74 113 64 121C51 131 45 147 46 166C47 175 49 181 52 185C63 178 75 167 82 153C86 140 92 128 100 117Z" fill="#ffb020"/></g>';
const okPic=x=>typeof x==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x);
const avatar=(c='')=>`<span class="av ${c}">${okPic(S.av?.d)?`<img src="${S.av.d}" alt="">`:`<svg viewBox="92 0 116 116" stroke="#8b8f99" stroke-width="1.5" aria-hidden="true">${FACE}<g transform="translate(300 0) scale(-1 1)">${FACE}</g></svg>`}</span>`;
const avBtn=()=>`<button type="button" class="avb" data-a="menu" aria-label="Open menu">${avatar()}</button>`;
function menuUI(){const n=Object.keys(S).filter(k=>k.startsWith('d_')&&S[k].items?.length).length,it=(a,l,sub,x='')=>`<button type="button" data-a="${a}" ${x}><span><b>${l}</b><small>${sub}</small></span></button>`;
 return`<div class="mh">${avatar('lg')}<span class="dim">${n} day${n===1?'':'s'} logged</span>${btn('mx','×','','aria-label="Close menu"')}</div>
 <label class="phb">${okPic(S.av?.d)?'Change photo':'Add your photo'}<input type="file" id="avf" accept="image/*" aria-label="Choose a profile photo"></label>${okPic(S.av?.d)?btn('avdel','Remove photo','','style="color:var(--low)"'):''}
 <h2>Food</h2><div class="ml">${it('add','Add food','Search and enter grams')+it('voice','Dictate','Say what you ate')+(SCAN?it('scan','Scan barcode','Packaged food'):'')+it('jump','Recipes','Yours, with the method','data-v="foods"')+it('new','Create food','From the label')}</div>
 <h2>Results</h2><div class="ml">${it('jump','Last 7 days','What to top up','data-v="report" data-n="7"')+it('jump','Last 30 days','What stays low for longer','data-v="report" data-n="30"')+it('jump','Supplements','Tick off what you took','data-v="diary" data-to="#sups"')+it('jump','Diary','Today and earlier days','data-v="diary"')}</div>
 <h2>App</h2><div class="ml">${it('jump','Daily targets','Your details, calories and macros','data-v="profile"')+(prof()?it('jump','Appearance','Colour, light or dark','data-v="profile" data-to="#looks"')+it('jump','Backup','Copy or restore your data','data-v="profile" data-to="#bak"'):it('imp','Restore from backup','Bring your data over'))}</div>`}
function shrink(file){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{const n=256,c=document.createElement('canvas'),m=Math.min(i.naturalWidth,i.naturalHeight);c.width=c.height=n;const x=c.getContext('2d');x.fillStyle='#f2ece4';x.fillRect(0,0,n,n);x.drawImage(i,(i.naturalWidth-m)/2,(i.naturalHeight-m)/2,m,m,0,0,n,n);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.82))};i.onerror=()=>{URL.revokeObjectURL(u);no()};i.src=u})}

// ---------- diary
let opened={};try{opened=JSON.parse(localStorage.nutlog_open||'{}')}catch{} // which nutrient groups are unfolded, remembered on this device
document.addEventListener('toggle',e=>{const g=e.target.dataset?.g;if(g){opened[g]=e.target.open;try{localStorage.nutlog_open=JSON.stringify(opened)}catch{}}},true);
function diary(){const p=prof(),d=day(date),t=total(d.items),m=[['prot','Protein','var(--m1,#ff94b8)'],['carb','Carbs','var(--m2,#ffd05c)'],['fat','Fat','var(--m3,#bfe07f)']],left=p.kcal-t.s.kcal,r=date===today()?review(7):null;
 return`<div class="band"><div class="w"><div class="dn">${avBtn()}<div class="mid">${btn('prev','‹','ar','aria-label="Previous day"')}${btn('now',dayName(date))}${btn('next','›','ar',`aria-label="Next day" ${date>=today()?'disabled style="opacity:.3"':''}`)}</div><span class="sp"></span></div>
 <div class="sum"><div><div class="big n">${fmt(t.s.kcal)}</div><p class="sm n">of ${fmt(p.kcal)} kcal<br>${fmt(Math.abs(left))} ${left<0?'over':'left'}</p></div><div class="mac n">${m.map(([k,l,c])=>`<div><span>${fmt(t.s[k])} / ${fmt(p[k])} g</span>${l}${bar(t.s[k]/p[k]*100,c)}</div>`).join('')}</div></div></div></div>
 ${r&&r.low.length?`<button type="button" class="lowb" data-a="go" data-v="report"><div class="w"><strong style="color:var(--txt)">Low lately</strong> <span>${r.low.filter(o=>o.k!=='kcal').slice(0,4).map(o=>ND[o.k][1]+' '+fmt(o.pct)+'%').join(' · ')}</span></div></button>`:''}
 <main class="w">${MEALS.map((n,i)=>{const it=d.items.filter(x=>x.m===i),e=total(it).e;return`<section><div class="hd"><h2>${n}</h2><span><span class="n dim">${it.length?fmt(e)+' kcal':''}</span>${btn('add','Add','txt',`data-m="${i}"`)}</span></div>
 ${it.map(x=>{const f=food(x.f);return`<button type="button" class="row" data-a="edit" data-i="${esc(x.i)}"><span>${esc(f?f[1]:x.n)}<small class="n">${fmt(x.g,1)} g</small></span><span class="n">${f?fmt((f[3][0]||0)*x.g/100):'–'}</span></button>`}).join('')}
 <div class="acts sm">${it.length?btn('recipe','Save as recipe','txt',`data-m="${i}"`):day(shift(date,-1)).items.some(x=>x.m===i)?btn('copy','Copy from the day before','txt',`data-m="${i}"`):''}</div></section>`}).join('')}
 ${supUI(d)}
 ${d.items.length?`<section><div class="row"><span>Use this day in averages<small>${d.cnt==null&&date===today()?'Turn on once everything is logged. Otherwise it counts from tomorrow.':'Turn off if you did not log everything.'}</small></span>${btn('cnt',counts(date)?'Yes':'No',counts(date)?'pri':'',`aria-pressed="${counts(date)}" style="${counts(date)?'':'background:var(--soft)'}"`)}</div></section>`:''}
 <div class="cols">${['Macros','Vitamins','Minerals'].map(g=>{const T=targets(p),ns=NU.filter(n=>n[3]===g),aim=ns.filter(n=>T[n[0]]),en=aim.filter(n=>t.s[n[0]]/T[n[0]]>=.9).length;return`<details class="grp" data-g="${g}" ${opened[g]?'open':''}><summary><h2>${g}</h2><span class="dim sm n">${en} of ${aim.length} reached</span></summary>${ns.map(n=>nrow(n[0],t.s[n[0]],t.cov[n[0]])).join('')}</details>`}).join('')}</div></main>`}

// ---------- supplements: made once, then ticked off each day
const supText=v=>[...NU.filter(n=>n[3]!=='Macros').map(n=>[n,n[0]==='fol'?v[IX.fol]/1.7:v[IX[n[0]]]]),[ND.n3,val(v,'n3')]].filter(x=>x[1]>0).map(([n,x])=>`${n[1].replace(/^(B\d+) \w.*/,'$1')} ${fmt(x,n[4]||(x<10?1:0))} ${n[2]}`);
function supUI(d){const n={};for(const x of d.items)if(isSup(x.f))n[x.f]=(n[x.f]||0)+x.g/100;
 const ids=Object.keys(S).filter(k=>k.startsWith('f_s_')&&(!S[k].del||n[k.slice(2)])).map(k=>k.slice(2)).sort((a,b)=>S['f_'+a].n.localeCompare(S['f_'+b].n,'sk'));
 return`<section id="sups"><div class="hd"><h2>Supplements</h2>${btn('supNew','New','txt')}</div>${ids.map(id=>{const f=food(id),t=supText(f[3]),c=n[id]||0;return`<div class="sup"><button type="button" class="hn" data-a="supEdit" data-f="${esc(id)}">${esc(f[1])}<small>${esc(f[2][0][0]+(t.length?' · '+t.slice(0,3).join(', ')+(t.length>3?` + ${t.length-3} more`:''):''))}</small></button>${c?`<span class="cnt">${btn('supSub','−','',`data-f="${esc(id)}" aria-label="One dose less"`)}<strong class="n">${fmt(c)}×</strong>${btn('supAdd','+','',`data-f="${esc(id)}" aria-label="One dose more"`)}</span>`:btn('supAdd','Take','',`data-f="${esc(id)}" style="background:var(--soft);font-weight:600"`)}</div>`}).join('')||'<p class="dim sm" style="padding:10px 0">Vitamin D, magnesium, omega-3… Add yours from the label once, then tap Take on the days you take it.</p>'}</section>`}

// ---------- report
function report(){const r=review(range),T=range;
 const line=o=>{const n=ND[o.k],L=limits(prof())[o.k];return`<button type="button" class="nu" data-a="nut" data-k="${o.k}"><span class="n"><strong>${fmt(o.pct)}%</strong></span><b>${n[1]}</b>${bar(o.pct,o.c)}<small class="dim sm n">${o.txt||`${nf(o.k,o.x)} of ${L?'max ':''}${nf(o.k,o.t)} ${n[2]} a day`}</small></button>`};
 const gap=o=>({...o,c:o.pct<60?'var(--blo)':'var(--bov)',txt:`Add about ${nf(o.k,o.t-o.x)} ${ND[o.k][2]} a day · now ${nf(o.k,o.x)} of ${nf(o.k,o.t)}`});
 const n=r?r.low.length:0;
 return`<div class="band"><div class="w"><div class="top1">${avBtn()}<h1>${!r?'What to top up':n?`${n} nutrient${n>1?'s':''} to top up`:'Nothing to top up'}</h1></div><p>${r?`Average of ${r.n} logged day${r.n>1?'s':''} in the last ${T}`:'Your averages appear here after the first full day.'}</p></div></div>
 <main class="w"><div class="chips">${[7,30].map(x=>btn('range',x+' days','',`data-n="${x}" aria-pressed="${x===range}"`)).join('')}</div>
 ${!r?`<section><h2>No full days yet</h2><p class="dim">Log everything you eat in a day. A past day counts by itself once it has at least half of your calories; for today, turn on “Use this day in averages” in the diary.</p></section>`:`
 ${r.n<3?`<p class="dim">Early estimate. After 3 or more full days it becomes reliable.</p>`:''}
 ${n?`<section><h2>Low</h2>${r.low.map(o=>line(gap(o))).join('')}</section>`:''}
 ${r.high.length?`<section><h2>Too much</h2>${r.high.map(o=>line({...o,c:'var(--bhi)',txt:o.ul?`Above the safe upper level of ${fmt(o.ul)} ${ND[o.k][2]} a day${o.sup?' from supplements':''}`:0})).join('')}</section>`:''}
 ${r.unk.length?`<section><h2>Not enough data</h2><p class="dim sm">Many of your foods have no value for these, so the real intake is higher than shown.</p>${r.unk.map(o=>line({...o,c:'var(--dim)'})).join('')}</section>`:''}
 <section><h2>Enough</h2>${r.ok.map(o=>line({...o,c:Math.round(o.pct)>100?'var(--bhi)':'var(--bok)'})).join('')||'<p class="dim">None yet.</p>'}</section>
 <p class="dim sm" style="padding-top:20px">An estimate from food, not a diagnosis. A blood test shows a real deficiency. Vitamin D also comes from sunlight. Iodine and biotin are not tracked: the food data has no values for them.</p>`}</main>`}

// ---------- foods + profile
function foods(){const own=Object.keys(S).filter(k=>k.startsWith('f_c')&&!S[k].del).map(k=>food(k.slice(2))),rc=own.filter(f=>f[4].rec).sort((a,b)=>a[1].localeCompare(b[1],'sk')),fv=favs().map(food).filter(Boolean);
 const li=a=>a.map(f=>`<button type="button" class="row" data-a="${f[4]?.rec?'recv':f[4]&&f[0][0]==='c'?'own':'pick'}" data-f="${esc(f[0])}"><span>${esc(f[1])}<small class="n">${f[4]?.rec?fmt(f[3][0]*f[2][0][1]/100)+' kcal in a portion of '+fmt(f[2][0][1])+' g':fmt(f[3][0])+' kcal per 100 g'}</small></span></button>`).join('');
 return`<div class="band"><div class="w"><div class="top1">${avBtn()}<h1>Foods</h1></div><p>${core.length} everyday foods in Slovak, plus the full USDA list in English</p></div></div><main class="w">
 <div class="acts" style="margin:14px 0 0">${btn('newR','Create recipe','pri')}${btn('new','Create food','txt')}${SCAN&&prof()?btn('scan','Scan barcode','txt'):''}${btn('add','Search foods','txt')}</div>
 <section><div class="hd"><h2>My recipes</h2></div>${li(rc)||'<p class="dim" style="padding:10px 0">Put together ingredients and the steps. Calories, macros, vitamins and minerals are calculated for you.</p>'}</section>
 <section><div class="hd"><h2>My foods</h2></div>${li(own.filter(f=>!f[4].rec))||'<p class="dim" style="padding:10px 0">Add a packaged food from its label.</p>'}</section>
 <section><div class="hd"><h2>Starred</h2></div>${li(fv)||'<p class="dim" style="padding:10px 0">Star a food when you open it, and it shows first in search.</p>'}</section></main>`}
const opt=(v,o)=>o.map(([a,l])=>`<option value="${a}" ${String(v)===String(a)?'selected':''}>${l}</option>`).join('');
const ageLabel=p=>{const a=ageOf(p);return'Date of birth'+(a>=0&&a<130?` · age ${a}`:'')};
function profile(){const p=S.p||{},i=(id,l,v)=>`<label>${l}<input id="${id}" inputmode="decimal" autocomplete="off" value="${v??''}"></label>`;
 return`<div class="band"><div class="w"><div class="top1">${avBtn()}<h1>${prof()?'Profile':'Set your targets'}</h1></div><p>${prof()?'Change your details, then recalculate, or type your own targets.':'Fill this in once. You can adjust the result after.'}</p></div></div><main class="w">
 <div class="f"><label>Sex<select id="sex">${opt(p.sex,[['','Choose'],['m','Male'],['f','Female']])}</select></label><label><span id="agel">${ageLabel(p)}</span><input id="born" type="date" min="1900-01-01" max="${today()}" value="${esc(p.born||'')}"></label>${i('hgt','Height, cm',p.hgt)}${i('wgt','Weight, kg',p.wgt)}
 <label class="full">Activity<select id="act">${opt(p.act||1.55,[[1.2,'Mostly sitting, no training'],[1.375,'Light, 1–3 trainings a week'],[1.55,'Moderate, 3–5 trainings a week'],[1.725,'High, 6–7 trainings a week'],[1.9,'Very high, physical job and training']])}</select></label>
 <label class="full">Goal<select id="goal">${opt(p.goal??1,[[.85,'Lose weight slowly'],[1,'Keep weight'],[1.1,'Gain muscle']])}</select></label>
 ${btn('calc',prof()?'Recalculate targets':'Calculate targets','pri full')}</div><p id="perr" role="alert" style="color:var(--low);padding-top:8px"></p>
 ${prof()?`<section><h2>Daily targets</h2><div class="f">${i('t-kcal','Calories, kcal',p.kcal)}${i('t-prot','Protein, g',p.prot)}${i('t-carb','Carbs, g',p.carb)}${i('t-fat','Fat, g',p.fat)}${btn('saveT','Save my targets','pri full')}</div>
 <p class="dim sm" id="terr" style="padding-top:8px">These macros add up to ${fmt(p.prot*4+p.carb*4+p.fat*9)} kcal.</p></section>
 ${lookUI()}<section id="bak"><h2>Backup</h2><p class="dim sm">${esc(storeBad?'Storage on this device is full or blocked.':sync)}</p><div class="acts">${btn('exp','Copy backup','txt')}${btn('imp','Restore from backup','txt')}</div></section>`:`<section><h2>Already have data?</h2><div class="acts">${btn('imp','Restore from backup','txt')}</div></section>`}
 <section class="dim sm"><h2 style="color:var(--ink)">Where the numbers come from</h2><p style="padding-top:6px">Food values: USDA National Nutrient Database SR28. Foods marked ≈ are the closest match or calculated from ingredients. Local products can differ, so use the label for packaged food.</p><p style="padding-top:8px">Vitamin and mineral targets: EFSA reference values for healthy adults, not for pregnancy, breastfeeding or illness. Sodium is a maximum. Saturated fat is limited to 10% of calories. Cholesterol and mono- and polyunsaturated fat have no target. Calories: Mifflin–St Jeor formula. B3 includes an estimate from protein.</p>${SCAN?'<p style="padding-top:8px">Scanned and searched products: contains data from <a href="https://world.openfoodfacts.org" style="color:var(--txt)">Open Food Facts</a>, available under the <a href="https://opendatacommons.org/licenses/odbl/1-0/" style="color:var(--txt)">Open Database License</a>. The search sends the words you type there, from three letters on.</p>':''}</section></main>`}

// ---------- barcode scanner: camera -> code -> own foods, then Open Food Facts
let cam=null,zx=null;
const pad13=c=>c.padStart(13,'0'),okCode=c=>/^(\d{8}|\d{12,13})$/.test(c)&&[...pad13(c)].reduce((a,x,i)=>a+x*(i%2?3:1),0)%10===0;
const byCode=c=>{const k=Object.keys(S).find(k=>k.startsWith('f_c')&&!S[k].del&&S[k].bc&&pad13(S[k].bc)===pad13(c));return k&&k.slice(2)};
function stopCam(){const c=cam;cam=null;if(c){clearTimeout(c.tm);c.st?.getTracks().forEach(t=>t.stop())}}
const say=m=>{if($('smsg'))$('smsg').textContent=m};
const loadZx=()=>zx??=new Promise((ok,no)=>{const e=document.createElement('script');e.src='zxing.js';e.onload=ok;e.onerror=no;document.head.append(e)}).then(()=>ZXingWASM.prepareZXingModule({overrides:{locateFile:p=>new URL(p,location.href).href},fireImmediately:true})).catch(e=>{zx=null;throw e});
async function startCam(){stopCam();const c=cam={st:null,last:'',tm:0};say('Starting the camera…');
 try{c.st=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}})}
 catch(e){if(cam===c){cam=null;say(e?.name==='NotAllowedError'?'The camera is not allowed. Close the app, open it again and allow the camera, or type the number below.':'The camera did not start. Type the number below the barcode instead.')}return}
 if(cam!==c){c.st.getTracks().forEach(t=>t.stop());return}
 const v=$('vid'),tr=c.st.getVideoTracks()[0],cp=tr.getCapabilities?.()||{};v.srcObject=c.st;v.play().catch(()=>{});
 if(cp.zoom?.max>=2)tr.applyConstraints({advanced:[{zoom:Math.max(cp.zoom.min,1.6)}]}).catch(()=>{});
 if(cp.torch){$('torch').hidden=false}
 try{await loadZx()}catch{say('The scanner did not load. Type the number below the barcode instead.');return}
 if(cam!==c)return;say('Hold the barcode in the frame, about 15 cm away.');
 const cv=document.createElement('canvas'),x=cv.getContext('2d',{willReadFrequently:true});
 const tick=async()=>{if(cam!==c)return;if(v.videoWidth){const w=v.videoWidth,h=v.videoHeight,k=Math.min(1,1280/w);cv.width=w*k;cv.height=h*k;x.drawImage(v,0,0,cv.width,cv.height);
   try{const a=await ZXingWASM.readBarcodes(x.getImageData(0,0,cv.width,cv.height),{formats:['EAN13','EAN8','UPCA','UPCE'],tryHarder:true,maxNumberOfSymbols:1});if(cam!==c)return;const t=a[0]?.isValid!==false&&a[0]?.text;
    if(t&&okCode(t)){if(c.last===t){lookup(t);return}c.last=t}}catch{}}
  c.tm=setTimeout(tick,120)};tick()}
// Open Food Facts gives every value in grams per 100 g
const OFF={prot:['proteins',1],carb:['carbohydrates',1],fat:['fat',1],fib:['fiber',1],sug:['sugars',1],sat:['saturated-fat',1],mono:['monounsaturated-fat',1],poly:['polyunsaturated-fat',1],ala:['alpha-linolenic-acid',1],epa:['eicosapentaenoic-acid',1],dha:['docosahexaenoic-acid',1],la:['linoleic-acid',1],chol:['cholesterol',1e3],a:['vitamin-a',1e6],b1:['vitamin-b1',1e3],b2:['vitamin-b2',1e3],b3:['vitamin-pp',1e3],b5:['pantothenic-acid',1e3],b6:['vitamin-b6',1e3],fol:['vitamin-b9',1e6],b12:['vitamin-b12',1e6],c:['vitamin-c',1e3],d:['vitamin-d',1e6],e:['vitamin-e',1e3],k:['vitamin-k',1e6],ca:['calcium',1e3],fe:['iron',1e3],mg:['magnesium',1e3],p:['phosphorus',1e3],kal:['potassium',1e3],na:['sodium',1e3],zn:['zinc',1e3],cu:['copper',1e3],mn:['manganese',1e3],se:['selenium',1e6]};
function fromOFF(p){const n=p.nutriments||{},g=k=>{const x=n[k+'_100g'];if(x==null||x==='')return null;const v=Number(x);return isFinite(v)&&v>=0?v:null};
 const v=K.map(k=>{if(k==='kcal'){const kj=g('energy-kj')??g('energy');return g('energy-kcal')??(kj==null?null:Math.round(kj/4.184))}const o=OFF[k];if(!o)return null;let x=g(o[0]);if(k==='na'&&x==null&&g('salt')!=null)x=g('salt')/2.5;return x==null?null:+(x*o[1]).toPrecision(4)});
 const nm=[p.product_name_sk,p.product_name_cs,p.product_name,p.product_name_en].find(x=>typeof x==='string'&&x.trim())||'',br=String(p.brands||'').split(',')[0].trim(),q=Number(p.serving_quantity);
 return{n:(nm.trim()+(br&&!norm(nm).includes(norm(br))?' ('+br+')':'')).slice(0,120).trim(),g:q>0&&q<=2000?q:100,v}}
// search by name: Open Food Facts allows 10 searches a minute and none per keystroke, so one request goes out
// after a pause in typing, answers are remembered, and at most 8 requests leave in any minute
let ofs=null,ofT=0;const ofSent=[],ofMem=new Map,ofRoom=()=>{while(ofSent.length&&Date.now()-ofSent[0]>60000)ofSent.shift();return 8-ofSent.length};
function offAuto(v,now){clearTimeout(ofT);const q=v.trim();if(!SCAN||ov?.type!=='search'||ov.vp||q.length<3||ofs?.q===q)return;if(ofMem.has(q)){ofs=ofMem.get(q);return}
 ofT=setTimeout(()=>{if(ov?.type==='search'&&$('s')?.value.trim()===q&&ofs?.q!==q&&navigator.onLine&&ofRoom()>=2)offRun(q,false);else if($('s')?.value.trim()===q)list($('s').value)},now?0:1100)}
const FLD='code,product_name,product_name_sk,product_name_cs,product_name_en,brands,quantity,serving_quantity,nutriments';
async function offFind(q,all,page=1){const get=async u=>{const ab=new AbortController(),tm=setTimeout(()=>ab.abort(),12000);try{const r=await fetch(u,{signal:ab.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw 0;return await r.json()}finally{clearTimeout(tm)}};
 const plain=q.replace(/["\\():*?~^\[\]{}\/+!&|<>]/g,' ').replace(/\s+/g,' ').trim();let a;
 // the server often refuses the first try, so ask up to three times with a pause
 for(let n=1;;n++)try{if(ofRoom()<1)throw n=3;ofSent.push(Date.now());const j=await get('https://world.openfoodfacts.org/cgi/search.pl?action=process&search_simple=1&json=1&app_name=NutritionLog&page_size=40&page='+page+'&fields='+FLD+(all?'':'&tagtype_0=countries&tag_contains_0=contains&tag_0=slovakia')+'&search_terms='+encodeURIComponent(plain));if(!Array.isArray(j.products))throw 0;a=j.products;break}catch(e){if(n===3||!navigator.onLine)throw e;await new Promise(r=>setTimeout(r,n*1800))}
 const seen=new Set,out=a.map(p=>({c:String(p.code||''),q:typeof p.quantity==='string'?p.quantity.slice(0,30):'',...fromOFF(p)})).filter(x=>x.n&&/^\d{8,14}$/.test(x.c)&&!seen.has(x.c)&&seen.add(x.c)).sort((x,y)=>(x.v[0]==null)-(y.v[0]==null));out.more=a.length>=40;return out}
async function offRun(q,all){const me=ofs={q,all,st:'load',r:[]};list(q);try{me.r=await offFind(q,all);me.more=me.r.more;me.page=1;me.st='ok';ofMem.set(q,me)}catch{me.st='err'}if(ofs===me&&ov?.type==='search'&&$('s')?.value.trim()===q)list(q)}
async function offMore(){const me=ofs;if(me.busy)return;me.busy=true;me.fail=false;list(me.q);try{const r=await offFind(me.q,me.all,me.page+1),h=new Set(me.r.map(x=>x.c));me.r.push(...r.filter(x=>!h.has(x.c)));me.page++;me.more=r.more}catch{me.fail=true}me.busy=false;if(ofs===me&&ov?.type==='search'&&$('s')?.value.trim()===me.q)list(me.q)}
function offUI(s){const q=s.trim();if(!SCAN||ov.vp||q.length<3)return'';const go=(l,all)=>btn('offGo',l,'txt',`data-all="${all?1:''}"`);if(ofs?.q!==q)return navigator.onLine&&ofRoom()>=2?'<section><h3 class="dim">Slovak products, Open Food Facts</h3><p role="status" style="padding:10px 0">Searching…</p></section>':`<div class="acts" style="padding-top:12px">${go('Search Slovak products online')}</div>`;
 const h=`<section><h3 class="dim">${ofs.all?'Products from all countries':'Slovak products'}, Open Food Facts</h3>`;
 if(ofs.st==='load')return h+'<p role="status" style="padding:10px 0">Searching…</p></section>';
 if(ofs.st==='err')return h+`<p role="alert" style="padding:10px 0">No answer from Open Food Facts. Check the internet, or wait a minute and try again.</p><div class="acts">${go('Try again',ofs.all)}</div></section>`;
 return h+(ofs.r.map((x,i)=>`<button type="button" class="row" data-a="offPick" data-i="${i}"><span>${esc(x.n)}<small class="n">${x.v[0]==null?'No nutrition values, fill in from the label':`${fmt(x.v[0])} kcal · P ${fmt(x.v[1],1)} · C ${fmt(x.v[2],1)} · F ${fmt(x.v[3],1)} per 100 g`}${x.q?' · '+esc(x.q):''}</small></span></button>`).join('')||'<p style="padding:10px 0">No product found.</p>')+(ofs.fail?'<p role="alert" style="padding:10px 0">No answer. Wait a minute and try again.</p>':'')+`<div class="acts">${ofs.more?btn('offMore',ofs.busy?'Loading…':'Show more','txt'):''}${ofs.all?'':go('Search all countries',1)}</div>`+'</section>'}
async function lookup(c){stopCam();const o=ov,rc=o.rc,back=o.back,m=o.m,own=byCode(c);
 if(own){rc?addIng(rc,own):open({type:'amount',f:own,m:m??guess(),back});return}
 say('Looking up '+c+'…');const form=(pre,note)=>open({type:'form',bc:c,pre,note,m:m??guess(),rc,back:rc||back});
 const ab=new AbortController(),tm=setTimeout(()=>ab.abort(),12000);
 try{const r=await fetch('https://world.openfoodfacts.org/api/v2/product/'+c+'?app_name=NutritionLog&fields=code,product_name,product_name_sk,product_name_cs,product_name_en,brands,serving_quantity,nutriments',{signal:ab.signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok&&r.status!==404)throw 0;const j=await r.json().catch(()=>{if(r.status===404)return{};throw 0});if(ov!==o)return;
  if(j.product&&j.status!==0){const p=fromOFF(j.product),e=p.v.slice(0,4).every(x=>x!=null);form(p,e?'Found in Open Food Facts. Compare the numbers with the label, then save.':'Found in Open Food Facts, but some values are missing. Fill them in from the label.')}
  else form(null,'This product is not in Open Food Facts. Fill it in from the label once, next time the scan will find it.')}
 catch{if(ov!==o)return;say('No answer from the product database. Check the internet and try again, or create the food from the label.');$('sfail').hidden=false;$('sfail').dataset.c=c}
 finally{clearTimeout(tm)}}

// ---------- dictation: Slovak sentence -> foods, grams, meal and day. Works offline; nothing is saved before Add.
const UNIT=[['g',/^(g|gr|gram\w*)$/],['dkg',/^(dkg|dag|dek|deka|deko)$/],['kg',/^(kg|kil[oa]\w*|kil)$/],['ml',/^(ml|mililit\w*)$/],['dl',/^(dl|deci\w*)$/],['l',/^(l|lit(er|r\w*))$/],
['ks',/^(ks|kus\w*)$/],['platok',/^plat(ok|k\w*)$/],['krajec',/^kraj(ec|c\w*|ic\w*)$/],['hrst',/^hrst\w*$/],['lyzicka',/^lyzic(k\w+|iek)$/],['lyzica',/^lyzic\w?$/],['poharik',/^(poharik\w*|pohark\w*|stamprl\w*|poldec\w*)$/],['pohar',/^pohar\w{0,2}$/],['salka',/^(sal(k\w|ok)|hrnc(e?k\w*))$/],['teglik',/^tegli\w*$/],['miska',/^mis(k\w|iek)$/],['tanier',/^tanier\w*$/],['odmerka',/^odmer(k\w|iek)$/],['konzerva',/^konzerv\w?$/],['plechovka',/^plechov(k\w|iek)$/],['kopcek',/^kopc(ek\w?|ek|k\w*)$/],['kocka',/^koc(k\w|iek)$/],['strucik',/^struci\w*$/],['porcia',/^(porci\w*|portion)$/],['stipka',/^stip(k\w|ok)$/],['gula',/^gul[aeui]$/],['flasa',/^flas\w{1,3}$/]];
const WEIGH={g:1,dkg:10,kg:1000,ml:1,dl:100,l:1000},USUAL={platok:20,krajec:60,hrst:30,lyzicka:5,lyzica:15,poharik:40,pohar:250,salka:200,teglik:150,miska:200,tanier:300,odmerka:30,konzerva:130,plechovka:330,kopcek:60,kocka:10,strucik:3,stipka:1,gula:125,flasa:500};
const unitOf=w=>UNIT.find(u=>u[1].test(w))?.[0];
const NW={nula:0,jeden:1,jedna:1,jedno:1,jednu:1,jedneho:1,jednej:1,dva:2,dve:2,dvoch:2,tri:3,troch:3,styri:4,styroch:4,pat:5,sest:6,sedem:7,osem:8,devat:9,desat:10,jedenast:11,dvanast:12,trinast:13,strnast:14,patnast:15,sestnast:16,sedemnast:17,osemnast:18,devatnast:19,dvadsat:20,tridsat:30,styridsat:40,patdesiat:50,sestdesiat:60,sedemdesiat:70,osemdesiat:80,devatdesiat:90,sto:100,dvesto:200,tristo:300,styristo:400,patsto:500,seststo:600,sedemsto:700,osemsto:800,devatsto:900,tisic:1000},NK=Object.keys(NW).sort((a,b)=>b.length-a.length);
const wordNum=w=>{if(/^\d+(\.\d+)?$/.test(w))return+w;if(/^(pol|polovic\w|polku)$/.test(w))return .5;if(/^stvrt(ka|ku|inu)?$/.test(w))return .25;let v=0,last=1e9,x=w;while(x){const k=NK.find(k=>x.startsWith(k));if(!k||NW[k]>=last)return null;v+=NW[k];last=NW[k]>=100?100:NW[k]>=20?10:1;x=x.slice(k.length)}return w?v:null};
const FILL=new Set('som sme mal mala mali zjedol zjedla jedol jedla vypil vypila pil pila dal dala si mi zapis pridaj napis zaznamenaj zapisat prosim este k ku tomu na do to bolo bol bola boli ze asi cca priblizne okolo zhruba tak uz cely cela cele jem mam ten ta trochu trosku nejaky nejake nejaku z zo v vo ako po velky velka velke velku maly mala male malu potom nakoniec hned islo ist dalej dnes vcerajsi'.split(' '));
const MEAL=w=>/^(ranajk\w*|rano)$/.test(w)?0:/^(obed\w{0,2}|naobed)$/.test(w)?1:/^(vecer|vecer[aeiu]|navecer)$/.test(w)?2:/^(desiat[aeiuy]|olovrant\w*|poobede|snack\w*|medzi)$/.test(w)?3:null;
// what a bare word usually means, by the start of the word
const MEANT=[[/^(vajc|vajec|vajic)/,'Vajce varené natvrdo'],[/^(kurac|kurat|kura$|kuriat)/,'Kuracie prsia, pečené'],[/^ryz/,'Ryža biela, varená'],[/^(chlieb|chleb)/,'Chlieb pšenično-ražný ≈'],[/^(roz(ok|k)|zeml)/,'Rožok / biele pečivo ≈'],[/^mliek/,'Mlieko polotučné 2 %'],[/^jogurt/,'Jogurt biely, plnotučný'],[/^syr/,'Syr eidam'],[/^(cestovin|spaget|makaron|penne)/,'Cestoviny, varené'],[/^zemiak/,'Zemiaky, varené (bez šupky)'],[/^losos/,'Losos chovaný, pečený'],[/^tuniak/,'Tuniak vo vlastnej šťave, scedený'],[/^kav/,'Káva, čierna'],[/^caj/,'Čaj čierny'],[/^vloc/,'Ovsené vločky'],[/^masl/,'Maslo'],[/^olej/,'Slnečnicový olej'],[/^protein/,'Srvátkový proteín ≈'],[/^cokolad/,'Mliečna čokoláda'],[/^orech/,'Vlašské orechy'],[/^paprik/,'Paprika červená'],[/^brokolic/,'Brokolica, varená'],[/^sosovic/,'Šošovica, varená'],[/^fazul/,'Fazuľa červená, varená'],[/^spenat/,'Špenát, varený'],[/^batat/,'Batat, pečený'],[/^hovadz/,'Hovädzí steak (roštenka), grilovaný'],[/^bravcov/,'Bravčové karé, pečené'],[/^(moriak|morc|morac)/,'Morčacie prsia, pečené'],[/^pohank/,'Pohánka, varená (kaša)'],[/^par(ok|k)/,'Párky bravčové'],[/^sunk/,'Šunka, chudá ≈'],[/^tvaroh/,'Tvaroh odtučnený ≈'],[/^smotan/,'Smotana kyslá'],[/^melon/,'Melón červený'],[/^vin[aoue]/,'Víno červené'],[/^vod/,'Voda, pitná'],[/^dzus/,'Pomarančový džús'],[/^sampin|^hub/,'Šampiňóny, dusené/varené'],[/^kapust/,'Kapusta biela, surová'],[/^salat/,'Šalát hlávkový'],[/^cibul/,'Cibuľa'],[/^hrozn/,'Hrozno'],[/^tresk/,'Treska, pečená'],[/^slanin/,'Slanina anglická, opečená'],[/^hras/,'Hrášok, varený'],[/^sol/,'Soľ (nejodidovaný údaj)'],[/^(pizz)/,'Pizza so syrom ≈'],[/^(zmrzlin)/,'Vanilková zmrzlina'],[/^(kol[auy]$|cola$|coca)/,'Kola']];
const SAME=[[/^vaj(ec|ic)\w*/,'vajce'],[/^chleb\w*/,'chlieb'],[/^rozk\w*/,'rozok'],[/^parok$/,'parky'],[/^kurat\w*|^kuriat\w*|^kura$/,'kuracie'],[/^(grilovan|opecen|opekan|smazen)\w*/,'pecene'],[/^(uvaren|varen)\w*/,'varene'],[/^stehien$/,'stehno'],[/^bieleh?o?$/,'biela'],[/^prsia$|^prs$|^prsicka$/,'prsia'],[/^spaget\w*/,'cestoviny'],[/^sosovic\w*/,'sosovica']];
const like=(q,w)=>{let c=0;while(c<q.length&&q[c]===w[c])c++;return c>=Math.max(3,Math.min(q.length,w.length)-2)&&q.length-c<=4&&w.length-c<=4?c/Math.max(q.length,w.length)*.5+.5:0};
const words=f=>f.w??=norm(f[1]).split(/[^a-z0-9]+/).filter(x=>x.length>2);
const ownFoods=()=>Object.keys(S).filter(k=>k.startsWith('f_c')&&!S[k].del).map(k=>food(k.slice(2)));
function guessFood(ws){const key=ws.join(' '),l=S.say?.map?.[key];if(l&&food(l)&&!food(l)[4]?.del)return{f:l,s:9,all:true};
 const q=ws.map(w=>SAME.find(x=>x[0].test(w))?.[1]||w).filter(w=>w.length>2),fv=favs();if(!q.length)return null;let best=null;
 const rawSaid=q.some(w=>w.startsWith('surov')),std=ws.length===1?MEANT.find(m=>m[0].test(ws[0]))?.[1]:null;
 for(const f of[...ownFoods(),...core]){const n=words(f);let sc=0,hit=0,strong=0;const used=new Set;for(const w of q){let b=0,bi=-1;n.forEach((x,i)=>{const v=like(w,x);if(v>b){b=v;bi=i}});if(b){hit++;used.add(bi);strong=Math.max(strong,b);sc+=b+(bi===0?.3:0)}else sc-=.6}
  if(!hit||hit/q.length<.5||strong<.72)continue;sc-=(n.length-used.size)*.08;if(!rawSaid&&n.some(x=>x.startsWith('surov')))sc-=.25;if(fv.includes(f[0]))sc+=.1;if(f[4])sc+=.15;if(f[1]===std)sc+=.9;
  if(!best||sc>best.s)best={f:f[0],s:sc,all:hit===q.length}}
 // a general word plus another one ("kuracie na grile") still prefers the usual meaning over an odd match
 return best}
function amountOf(f,n,u){const po=(f[2]||[]).map(([l,g])=>{const m=/^(\d+(?:\/\d+)?)?\s*(.*)$/.exec(l),c=m[1]?m[1].split('/').reduce((a,b)=>a/b):1;return{u:unitOf(norm(m[2]).split(/[^a-z]+/)[0])||'porcia',g:g/c}});const p=po[0]||{u:'g',g:100};
 if(WEIGH[u])return{g:n*WEIGH[u],e:false};if(u){const x=po.find(x=>x.u===u);return{g:n*(x?x.g:USUAL[u]||p.g),e:!x}}
 return n==null?{g:f[2]?.[0]?.[1]??100,e:true}:{g:n*p.g,e:p.u!=='ks'}}
function hear(text){let t=norm(text).replace(/½/g,' 0.5 ').replace(/(\d)\s*\/\s*(\d)/g,(m,a,b)=>+(a/b).toFixed(3)).replace(/(\d),(?=\d)/g,'$1.').replace(/(\d)([a-z%])/g,'$1 $2').replace(/([a-z])(\d)/g,'$1 $2').replace(/\.(?!\d)|[,;!?\n:]/g,' , ').replace(/[^a-z0-9.,% ]/g,' ');
 const tk=t.split(/\s+/).filter(Boolean),out=[];let cur=null,meal=null,from=0,d=0;
 const flush=()=>{if(cur?.w.some(w=>w!=='+'))out.push({...cur,m:meal});cur=null},C=x=>cur??={n:null,u:null,w:[],first:x},end=w=>w==null||w===','||w==='a';
 for(let i=0;i<tk.length;i++){const w=tk[i],nx=tk[i+1];
  if(w===','||/^(a|aj|i|plus|tiez|taktiez|potom)$/.test(w)){flush();continue}
  if(w==='vcera'||w==='predvcerom'){d=w==='vcera'?-1:-2;continue}
  const ml=MEAL(w);if(ml!=null){flush();const open=out.slice(from).filter(x=>x.m==null);if(open.length&&end(nx)){open.forEach(x=>x.m=ml);meal=null}else meal=ml;from=out.length;continue}
  let n=wordNum(w);if(n!=null){if(nx==='%'||nx==='percent'||nx==='percentne'||nx==='percentny'){i++;continue}
   while(tk[i+1]&&!/^\d/.test(w)){const y=/^\d/.test(tk[i+1])?null:wordNum(tk[i+1]);if(y!=null&&y>=1&&(n>=100&&y<100||n>=20&&n<100&&y<10)){n+=y;i++}else break}
   if(tk[i+1]==='a'&&tk[i+2]==='pol'){n+=.5;i+=2}
   if(tk[i+1]==='x'||tk[i+1]==='krat')i++;
   if(cur&&(cur.n!=null||cur.first==='q'))flush();C('q').n=n;continue}
  const u=unitOf(w);if(u&&!(u==='kocka'&&!cur?.n)&&(cur?.n!=null||!['g','dkg','kg','ml','ks'].includes(u))){if(cur?.u)flush();const c=C('q');c.u=u;c.n??=1;continue}
  if(w==='s'||w==='so'){if(cur?.w.length)cur.w.push('+');continue}
  if(FILL.has(w)||w.length<2||w==='.')continue;
  if(cur&&cur.first==='w'&&cur.n!=null)flush();C('w').w.push(w)}
 flush();const res=[];
 for(const x of out){const i=x.w.indexOf('+'),all=x.w.filter(w=>w!=='+');let a=guessFood(all);
  if(i>0&&!(a?.all)){const L=x.w.slice(0,i),R=x.w.slice(i+1).filter(w=>w!=='+');res.push({...x,w:L,h:guessFood(L)},{...(/^mliek/.test(R[0]||'')&&/^(kav|caj|espres)/.test(L[0])?{n:30,u:'ml',about:1}:{n:null,u:null}),w:R,m:x.m,h:guessFood(R)})}else res.push({...x,w:all,h:a})}
 return{d,items:res.map(x=>{const f=x.h&&food(x.h.f),am=f?amountOf(f,x.n,x.u):null;return{key:x.w.join(' '),f:f?f[0]:null,g:am?+am.g.toFixed(1):WEIGH[x.u]?x.n*WEIGH[x.u]:null,e:!!(am?.e||x.about),n:x.n,u:x.u,m:x.m}})}}
// ov.ed keeps manual corrections by phrase while the text goes on
function heard(){const r=hear(ov.text||''),cnt={};ov.day=shift(ov.date0,r.d);ov.items=r.items.map(x=>{const k=x.key+'#'+(cnt[x.key]=(cnt[x.key]||0)+1),e=ov.ed[k]||{};let g=x.g,est=x.e;if(e.f){const a=amountOf(food(e.f),x.n,x.u);g=+a.g.toFixed(1);est=a.e}return{...x,k,f:e.f||x.f,g:e.g??g,e:e.g!=null?false:est,m:e.m??x.m??ov.m,x:e.x}}).filter(x=>!x.x)}
function heardUI(){const it=ov.items,ok=it.filter(x=>x.f&&x.g>0),ms=[...new Set(it.map(x=>x.m))].sort();
 return!it.length?`<p class="dim" style="padding-top:14px">${ov.text?.trim()?'I did not catch any food yet.':'What you say appears here, so you can check it before it is saved.'}</p>`:ms.map(m=>`<section><div class="hd"><h2>${MEALS[m]}</h2><span class="n dim">${fmt(it.filter(x=>x.m===m&&x.f).reduce((a,x)=>a+(food(x.f)[3][0]||0)*(x.g||0)/100,0))} kcal</span></div>${it.map((x,i)=>x.m!==m?'':`<div class="ing"><button type="button" class="hn" data-a="vPick" data-i="${i}">${x.f?esc(food(x.f)[1]):`<strong>Not found: ${esc(x.key)}</strong>`}<small>${x.f?(x.e?'Usual portion, check the grams. ':'')+'Tap to change':'Tap to choose the food'}</small></button><input id="vg${i}" inputmode="decimal" autocomplete="off" aria-label="Grams" value="${x.g??''}">${btn('vX','×','',`data-i="${i}" aria-label="Remove"`)}</div>`).join('')}
 <div class="chips">${MEALS.map((n,j)=>j===m?'':btn('vMeal','To '+n.toLowerCase(),'sm',`data-m="${m}" data-to="${j}"`)).join('')}</div></section>`).join('')+`${ov.day!==date?`<p style="padding-top:14px"><strong>${esc(dayName(ov.day))}</strong></p>`:''}<p id="verr" role="alert" style="color:var(--low);padding:8px 0"></p>${ok.length?btn('vAdd',`Add ${ok.length} food${ok.length>1?'s':''} to ${esc(dayName(ov.day))}`,'pri','style="width:100%"'):''}`}
const reheard=()=>{heard();$('vh').innerHTML=heardUI()};
let mic=null,micBad=false;
function stopMic(){const m=mic;mic=null;if(m){clearTimeout(m.tm);try{m.r.abort()}catch{}}if($('micb'))$('micb').textContent='Speak'}
function noMic(){stopMic();micBad=true;if($('micb'))$('micb').hidden=true;if($('vm'))$('vm').textContent='The app cannot use speech directly on this phone. Tap the text field and use the microphone on the keyboard.';$('vt')?.focus()}
function startMic(){const R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R)return noMic();const o=ov,m=mic={r:new R(),tm:0},base=(o.text||'').trim();let got=false;
 m.r.lang='sk-SK';m.r.interimResults=true;m.r.continuous=false;$('micb').textContent='Stop';$('vm').textContent='Listening…';m.tm=setTimeout(()=>{if(mic===m&&!got)noMic()},6000);
 m.r.onaudiostart=()=>{clearTimeout(m.tm)};
 m.r.onresult=e=>{if(mic!==m||ov!==o)return;got=true;clearTimeout(m.tm);let t='';for(let i=0;i<e.results.length;i++)t+=e.results[i][0].transcript+' ';o.text=(base?base+', ':'')+t.trim();$('vt').value=o.text;grow1();reheard()};
 m.r.onerror=e=>{if(mic!==m)return;if(e.error==='no-speech'||e.error==='aborted'){stopMic();$('vm').textContent='I did not hear anything. Try again.'}else if(e.error==='network'){stopMic();$('vm').textContent='Speech needs the internet. You can also use the microphone on the keyboard.'}else noMic()};
 m.r.onend=()=>{if(mic!==m)return;stopMic();$('vm').textContent=got?'Check it below. Tap Speak to add more.':'I did not hear anything. Try again.'};
 try{m.r.start()}catch{noMic()}}
const grow1=()=>{const e=$('vt');e.style.height='auto';e.style.height=Math.max(96,e.scrollHeight+2)+'px'};

// ---------- overlays
function open(o){stopCam();stopMic();ov=o;$('ov').hidden=false;$('ov').innerHTML=OV[o.type]();$('ov').scrollTop=0;if(o.type==='search')list('');if(o.type==='rec')grow();if(o.type==='scan')startCam();if(o.type==='voice')grow1()}
function close(){stopCam();stopMic();ov=null;$('ov').hidden=true;$('ov').innerHTML='';draw()}
const mealChips=()=>`<div class="chips">${MEALS.map((m,i)=>btn('meal',m,'',`data-m="${i}" aria-pressed="${ov.m===i}"`)).join('')}</div>`;
const OV={
 search(){ov.title=ov.rc?'Add ingredient':ov.vp?'Choose the food':'Add food';return head()+(ov.rc||ov.vp?'<div style="height:6px"></div>':mealChips())+`<div class="${SCAN?'srow':''}"><input id="s" type="search" placeholder="Hľadať potravinu" aria-label="Search food" autocomplete="off">${SCAN&&!ov.vp?btn('scan','Scan'):''}</div></div></div><div class="w" id="res"></div>`},
 voice(){ov.title='Dictate';heard();const can=SCAN&&!micBad&&(window.SpeechRecognition||window.webkitSpeechRecognition);return head()+`</div></div><div class="w"><textarea id="vt" rows="3" aria-label="What you ate" lang="sk" style="margin-top:14px;font-size:18px;resize:none" placeholder="Na raňajky 80 gramov vločiek, pohár mlieka a banán">${esc(ov.text||'')}</textarea>
  <div class="acts" style="margin:10px 0 0;align-items:center">${can?btn('mic','Speak','pri','id="micb"'):''}${btn('vClr','Clear','txt')}</div><p id="vm" role="status" class="dim sm" style="padding-top:6px">${can?'Tap Speak and say it in Slovak: the meal, the amount and the food.':'Tap the text field, then the microphone on the keyboard, and say it in Slovak: the meal, the amount and the food.'}</p><div id="vh">${heardUI()}</div></div>`},
 scan(){ov.title='Scan barcode';return head()+`</div></div><div class="w"><div class="cam"><video id="vid" playsinline muted autoplay></video><i></i></div><p id="smsg" role="status" style="padding:12px 0;min-height:60px"></p><div class="acts">${btn('torch','Light','txt','id="torch" hidden')}<span id="sfail" hidden>${btn('again','Try again','txt')}${btn('byhand','Create from label','txt')}</span></div>
  <div class="f"><label class="full">Number under the barcode<input id="code" inputmode="numeric" autocomplete="off" maxlength="16"></label>${btn('codeGo','Find product','pri full')}</div><p class="dim sm" style="padding-top:14px">Only the barcode number is sent, to Open Food Facts, a free database filled in by volunteers. Vitamins are often missing there.</p></div>`},
 amount(){const f=food(ov.f),P=f[2].length?f[2]:[['100 g',100]];ov.title=f[1];ov.step=P[0][1];const g=ov.g??P[0][1],fv=favs().includes(ov.f);
  return head()+`</div></div><div class="w">${mealChips()}<div class="amt">${btn('dec','−','','aria-label="One portion less"')}<input id="g" inputmode="decimal" aria-label="Grams" autocomplete="off" value="${g}">${btn('inc','+','','aria-label="One portion more"')}</div><p class="dim sm" style="text-align:center;padding-top:4px">grams</p>
  <div class="chips">${[...P,['100 g',100]].filter((x,i,a)=>a.findIndex(y=>y[1]===x[1])===i).map(x=>btn('por',esc(x[0]===x[1]+' g'?x[0]:x[0]+' · '+x[1]+' g'),'',`data-g="${x[1]}"`)).join('')}</div>
  ${btn('save',ov.i?'Save':'Add to '+MEALS[ov.m],'pri','style="width:100%" id="sv"')}<div class="acts">${btn('fav',fv?'Remove star':'Star this food','txt')}${ov.i?btn('del','Delete','txt','style="color:var(--low)"'):''}</div><p id="gerr" role="alert" style="color:var(--low)"></p><div id="pre">${preview(f,g)}</div></div>`},
 nut(){const k=ov.k,n=ND[k],p=prof(),t=targets(p)[k]??limits(p)[k];ov.title=n[1];const ds=[];for(let i=13;i>=0;i--){const d=shift(date,-i);ds.push([d,total(day(d).items).s[k]])}
  const mx=Math.max(t||0,...ds.map(d=>d[1]),1e-9)*1.08,src={};let miss=new Set;for(const[d]of ds)for(const x of day(d).items){const f=food(x.f);if(!f)continue;const v=val(f[3],k);if(v==null)miss.add(f[1]);else src[f[1]]=(src[f[1]]||0)+v*x.g/100}
  const tot=Object.values(src).reduce((a,b)=>a+b,0),top=Object.entries(src).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,10);
  return head()+`</div></div><div class="w"><p style="padding-top:14px">${t?`${limits(p)[k]?'Maximum':'Daily target'}: <strong class="n">${nf(k,t)} ${n[2]}</strong>`:'No daily target.'}${UL[k]?`<br><span class="dim">Safe upper level: ${fmt(UL[k])} ${n[2]}${k==='a'?'':''}</span>`:k==='a'?`<br><span class="dim">Safe upper level: 3,000 µg from animal foods and supplements</span>`:''}</p>
  <div class="days" role="img" aria-label="Last 14 days">${ds.map(d=>`<i class="${counts(d[0])?'':'no'}" style="height:${d[1]/mx*100}%" title="${dayName(d[0])}: ${nf(k,d[1])}"></i>`).join('')}${t?`<u style="bottom:${t/mx*100}%"></u>`:''}</div><p class="dim sm">14 days to ${esc(dayName(date))}. Dashed line: ${limits(p)[k]?'maximum':'target'}. Pale bars are days not used in averages.</p>
  <section><h2>Where you got it</h2>${top.map(([a,b])=>`<div class="nu"><span class="n">${fmt(b/tot*100)}%</span><b>${esc(a)}</b>${bar(b/tot*100,'var(--acc)')}</div>`).join('')||'<p class="dim">Nothing logged yet.</p>'}</section>
  ${miss.size?`<section><h2>No value known</h2><p class="dim sm">${esc([...miss].join(', '))}</p></section>`:''}</div>`},
 recv(){const f=food(ov.f),d=f[4].rec,g=f[2][0][1];ov.title=f[1];
  return head()+`</div></div><div class="w"><div class="acts" style="margin:12px 0 0">${btn('logR','Add to diary','pri')}${btn('editR','Edit','txt')}</div>
  <section><h2>Nutrition by weight</h2><div class="f"><label class="full">Weight, g<input id="rg" inputmode="decimal" autocomplete="off" value="${g}"></label></div><div class="chips">${[...f[2],['100 g',100]].map(x=>btn('rw',esc(x[0]===x[1]+' g'?x[0]:x[0]+' · '+fmt(x[1])+' g'),'',`data-g="${x[1]}"`)).join('')}</div><div id="rf">${recNut(f,g)}</div></section>
  <section><h2>Ingredients</h2><div class="f"><label class="full">Portions to cook<input id="rs" inputmode="decimal" autocomplete="off" value="${d.srv}"></label></div><div id="ri">${recIng(d,d.srv)}</div></section>
  ${d.st.length?`<section><h2>Method</h2><ol class="how">${d.st.map((x,i)=>`<li><b>${i+1}</b><span>${esc(x)}</span></li>`).join('')}</ol></section>`:''}
  <p class="dim sm" style="padding-top:16px">Cooking lowers vitamin C and some B vitamins. That loss is not subtracted here.</p></div>`},
 rec(){const d=ov.dr;ov.title=ov.f?'Edit recipe':'Create recipe';return head()+`</div></div><div class="w"><div class="f"><label class="full">Recipe name<input id="rn" autocomplete="off" value="${esc(d.n)}"></label></div>
  <section><h2>Ingredients</h2><p class="dim sm">Weigh them as you put them in, usually raw.</p><div id="ingl">${d.it.map((x,i)=>{const f=food(x[0]);return`<div class="ing"><span>${esc(f?f[1]:'Unknown food')}<small class="n" id="ik${i}">${fmt((f?.[3][0]||0)*(x[1]||0)/100)} kcal</small></span><input id="ig${i}" inputmode="decimal" autocomplete="off" aria-label="Grams of ${esc(f?.[1])}" value="${x[1]??''}">${btn('ingX','×','',`data-i="${i}" aria-label="Remove ${esc(f?.[1])}"`)}</div>`}).join('')}</div>${btn('ingA','Add ingredient','txt','style="margin-left:-12px"')}</section>
  <section><h2>Portions and weight</h2><div class="f"><label>Number of portions<input id="rp" inputmode="decimal" autocomplete="off" value="${d.srv??''}"></label><label>Finished dish, g<input id="rw" inputmode="decimal" autocomplete="off" placeholder="not weighed" value="${d.w??''}"></label></div><p class="dim sm" style="padding-top:6px">Weigh the finished dish without the pot: water boils off or soaks in, and this makes the values by weight exact. If you leave it empty, the ingredients are added up.</p><div id="rsum">${recSum(d)}</div></section>
  <section><h2>Method</h2>${d.st.map((x,i)=>`<div class="st"><b>${i+1}</b><textarea id="rt${i}" rows="2" aria-label="Step ${i+1}">${esc(x)}</textarea><span>${btn('stX','×','',`data-i="${i}" aria-label="Remove step ${i+1}" style="width:44px"`)}${i?btn('stU','↑','',`data-i="${i}" aria-label="Move step ${i+1} up" style="width:44px"`):''}</span></div>`).join('')}${btn('stA','Add step','txt','style="margin-left:-12px"')}</section>
  <p id="rerr" role="alert" style="color:var(--low);padding:8px 0"></p>${btn('saveR','Save recipe','pri','style="width:100%"')}${ov.f?btn('delF','Delete recipe','','style="width:100%;color:var(--low)"'):''}</div>`},
 sup(){const f=ov.f?food(ov.f):null,v=f?f[3]:[];ov.title=f?'Edit supplement':'New supplement';const x=(k,l,m=1)=>`<label>${l}<input id="v-${k}" inputmode="decimal" autocomplete="off" value="${v[IX[k]]>0?+(v[IX[k]]*m).toPrecision(4):''}"></label>`;
  return head()+`</div></div><div class="w"><div class="f"><label class="full">Name<input id="fn" autocomplete="off" value="${esc(f?f[1]:'')}"></label><label class="full">One dose<input id="sd" autocomplete="off" value="${esc(f?f[2][0][0]:'1 tablet')}"></label></div>
  <section><h2>What one dose contains</h2><p class="dim sm">Copy it from the label and leave the rest empty. If the label is for 2 capsules, write “2 capsules” as the dose.</p>
  <div class="f"><label>Vitamin D<input id="v-d" inputmode="decimal" autocomplete="off" value="${v[IX.d]>0?v[IX.d]:''}"></label><label>Vitamin D unit<select id="du"><option value="1">µg</option><option value="40">IU (m.j.)</option></select></label>
  ${x('mg','Magnesium, mg')}${x('epa','Omega-3 EPA, mg',1000)}${x('dha','Omega-3 DHA, mg',1000)}${x('fol','Folic acid, µg',1/1.7)}${NU.filter(n=>n[3]!=='Macros'&&!['d','mg','fol'].includes(n[0])).map(n=>x(n[0],n[1]+', '+n[2])).join('')}</div></section>
  <p class="dim sm" style="padding-top:14px">Use the amount of the mineral itself: “magnesium 100 mg”, not “magnesium citrate 1,000 mg”. If you take medicines, ask a pharmacist before starting a supplement.</p>
  <p id="ferr" role="alert" style="color:var(--low);padding:8px 0"></p>${btn('supSave','Save','pri','style="width:100%"')}${f?btn('delF','Delete supplement','','style="width:100%;color:var(--low)"'):''}</div>`},
 form(){const f=ov.f?food(ov.f):null;ov.title=f?'Edit food':ov.pre?'Check the product':'Create food';const v=f?f[3]:ov.pre?.v||[];
  const inp=(k,l)=>{let x=v[IX[k]];if(k==='na'&&x!=null)x=x*2.5/1000;return`<label>${l}<input id="v-${k}" inputmode="decimal" autocomplete="off" value="${x==null?'':+(+x).toPrecision(4)}"></label>`};
  return head()+`</div></div><div class="w">${ov.note?`<p style="background:var(--soft);border-radius:12px;padding:12px;margin-top:14px">${esc(ov.note)}</p>`:''}<div class="f"><label class="full">Name<input id="fn" autocomplete="off" value="${esc(f?f[1]:ov.pre?.n||'')}"></label><label class="full">One portion, g<input id="fp" inputmode="decimal" autocomplete="off" value="${f?.[2]?.[0]?.[1]??ov.pre?.g??100}"></label>
  </div><section><h2>Per 100 g, from the label</h2><p class="dim sm">Leave a field empty if the label does not say. Empty means unknown, not zero.</p><div class="f">${inp('kcal','Energy, kcal')}${inp('prot','Protein, g')}${inp('carb','Carbs, g')}${inp('sug','of which sugars, g')}${inp('fat','Fat, g')}${inp('sat','of which saturated, g')}${inp('fib','Fibre, g')}${inp('na','Salt, g')}</div></section>
  <details ${ov.more?'open':''}><summary>More fats, vitamins and minerals</summary><div class="f">${[['mono','Monounsaturated fat, g'],['poly','Polyunsaturated fat, g'],['la','Omega-6 linoleic acid, g'],['ala','Omega-3 ALA, g'],['chol','Cholesterol, mg']].map(a=>inp(...a)).join('')}${NU.filter(n=>n[3]!=='Macros'&&n[0]!=='na').map(n=>inp(n[0],n[1]+', '+n[2])).join('')}</div></details>
  ${ov.bc||f?.[4]?.bc?`<p class="dim sm n" style="padding-top:12px">Barcode ${esc(ov.bc||f[4].bc)}</p>`:''}<p id="ferr" role="alert" style="color:var(--low);padding:8px 0"></p>${btn('saveF','Save','pri','style="width:100%"')}${f?btn('delF','Delete food','','style="width:100%;color:var(--low)"'):''}</div>`},
 imp(){ov.title='Restore from backup';return head()+`</div></div><div class="w"><p style="padding:14px 0">Paste a backup here. Newer entries win, nothing else is deleted.</p><textarea id="ij" rows="8" aria-label="Backup text"></textarea><p id="ierr" role="alert" style="color:var(--low);padding:8px 0"></p>${btn('impGo','Restore','pri','style="width:100%"')}</div>`},
 exp(){ov.title='Copy backup';return head()+`</div></div><div class="w"><p style="padding:14px 0">Select all and copy, then keep it in Notes.</p><textarea id="ej" rows="12" readonly aria-label="Backup text">${esc(JSON.stringify(S))}</textarea></div>`}
};
const recNut=(f,g)=>{if(!g)return'<p class="dim">Enter a weight in grams.</p>';const t=total([{f:f[0],g}]);return facts(f[3],g)+(prof()?`<details><summary>All nutrients and % of your day</summary><div class="cols">${['Macros','Vitamins','Minerals'].map(c=>`<div><h3 style="padding-top:12px">${c}</h3>${NU.filter(n=>n[3]===c).map(n=>{const x=val(f[3],n[0]),tt=targets(prof())[n[0]]??limits(prof())[n[0]],a=x==null?null:x*g/100;return`<div class="nu"><span class="n sm">${a==null?'unknown':nf(n[0],a)+' '+n[2]+(tt?` · <strong>${fmt(a/tt*100)}%</strong>`:'')}</span><b>${n[1]}</b>${tt&&a!=null?bar(a/tt*100,a/tt>1.005?'var(--bhi)':''):''}</div>`}).join('')}</div>`).join('')}</div></details>`:'')};
const recIng=(d,s)=>d.it.map(([id,g])=>`<div class="row"><span>${esc(food(id)?.[1]||'Unknown food')}</span><strong class="n">${fmt(g*(s||d.srv)/d.srv,g<20?1:0)} g</strong></div>`).join('');
function recSum(d){const it=d.it.filter(x=>x[1]>0),w=d.w||raw(it);if(!it.length)return'<p class="dim" style="padding-top:10px">Add ingredients to see calories and macros.</p>';const v=recipeVals(it,w),p=w/(d.srv||1);
 return`<h3 style="padding-top:14px" class="n">One portion, ${fmt(p)} g</h3>${facts(v,p)}<h3 style="padding-top:14px">Per 100 g</h3>${facts(v,100)}<h3 style="padding-top:14px" class="n">Whole dish, ${fmt(w)} g</h3>${facts(v,w)}`}
const grow=()=>document.querySelectorAll('.st textarea').forEach(e=>{e.style.height='auto';e.style.height=e.scrollHeight+2+'px'});
function redo(id){const y=$('ov').scrollTop;open(ov);$('ov').scrollTop=y;if(id)$(id)?.focus()}
function addIng(rc,id){keepFood(id);const f=food(id);rc.dr.it.push([id,f[2]?.[0]?.[1]??100]);open(rc);const e=$('ig'+(rc.dr.it.length-1));e.scrollIntoView({block:'center'});e.focus();e.select()}
function preview(f,g){if(!g||!prof())return'';const T=targets(prof()),v=f[3],a=k=>{const x=val(v,k);return x==null?null:x*g/100};
 const top=NU.filter(n=>n[3]!=='Macros'||n[0]==='fib'||n[0]==='n3').filter(n=>T[n[0]]).map(n=>[n,a(n[0])]).filter(x=>x[1]/T[x[0][0]]>=.1).sort((x,y)=>y[1]/T[y[0][0]]-x[1]/T[x[0][0]]).slice(0,10);
 return`<section><div class="mac n">${['kcal','prot','carb','fat'].map(k=>`<div style="font-size:16px"><span>${fmt(a(k),k==='kcal'?0:1)} ${ND[k][2]}</span>${ND[k][1]}</div>`).join('')}</div></section>${top.length?`<section><h2>Good source of</h2>${top.map(([n,x])=>`<div class="nu"><span class="n sm">${nf(n[0],x)} ${n[2]} · <strong>${fmt(x/T[n[0]]*100)}%</strong></span><b>${n[1]}</b>${bar(x/T[n[0]]*100,x/T[n[0]]>1.005?'var(--bhi)':'')}</div>`).join('')}</section>`:''}`}
function find(src,s,max){const t=norm(s).split(/\s+/).filter(Boolean),o=[];for(const f of src){const n=f.z??=norm(f[1]);if(!t.every(x=>n.includes(x)))continue;o.push([(n.startsWith(t[0])?0:n.split(/[^a-z0-9]+/).some(w=>w.startsWith(t[0]))?1:2)*1000+n.length-(favs().includes(f[0])?500:0),f])}return o.sort((a,b)=>a[0]-b[0]).slice(0,max).map(x=>x[1])}
const frow=f=>`<button type="button" class="row" data-a="pick" data-f="${esc(f[0])}"><span>${favs().includes(f[0])?'★ ':''}${esc(f[1])}<small class="n">${fmt(f[3][0])} kcal · P ${fmt(f[3][1],1)} · C ${fmt(f[3][2],1)} · F ${fmt(f[3][3],1)} per 100 g</small></span></button>`;
function list(s){const own=Object.keys(S).filter(k=>k.startsWith('f_c')&&!S[k].del&&k!=='f_'+ov.rc?.f).map(k=>food(k.slice(2)));let h='';
 if(!s.trim()){const seen=new Set(favs());for(let i=0;i<21&&seen.size<30;i++)for(const x of day(shift(today(),-i)).items)if(!isSup(x.f))seen.add(x.f);const r=[...seen].map(food).filter(f=>f&&!f[4]?.del&&f[0]!==(ov.rc?.f||0));h=r.length?`<section><h3 class="dim">Starred and recent</h3>${r.map(frow).join('')}</section>`:`<section><h3 class="dim">Everyday foods</h3>${core.slice().sort((a,b)=>/^(Vajce varené|Ovsené|Kuracie prsia, peč|Ryža biela, var|Banán|Tvaroh|Mlieko polo|Chlieb pš|Rožok|Losos chovaný, peč)/.test(b[1])-/^(Vajce varené|Ovsené|Kuracie prsia, peč|Ryža biela, var|Banán|Tvaroh|Mlieko polo|Chlieb pš|Rožok|Losos chovaný, peč)/.test(a[1])).slice(0,10).map(frow).join('')}</section>`}
 else{const r=find([...own,...core],s,40);h=r.map(frow).join('')||`<p style="padding:16px 0">“${esc(s)}” is not in the Slovak list. ${SCAN&&!ov.vp?'Slovak products from the internet show below, or create it from the label.':'Create it from the label, or search the USDA list in English.'}</p>`;
  h+=big?`<section><h3 class="dim">USDA, in English</h3>${find(big,s,40).map(frow).join('')||'<p class="dim">No match. Try an English word.</p>'}</section>`:''}
 h+=offUI(s);h+=`<div class="acts" style="padding-top:12px">${big?'':btn('usda','Search USDA in English','txt','id="ub"')}${ov.vp?'':btn('new','Create food','txt')}</div>`;$('res').innerHTML=h}
let tt;function toast(m,undo){clearTimeout(tt);const e=$('toast');e.innerHTML=`<span>${esc(m)}</span>${undo?btn('undo','Undo'):''}`;e.undo=undo;e.hidden=false;tt=setTimeout(()=>e.hidden=true,5000)}
const guess=()=>{const h=new Date().getHours();return h<10?0:h<15?1:h>=18&&h<22?2:3};
const setDay=(d,items,x={})=>put('d_'+d,{...day(d),items,...x});
function keepFood(id){const f=byId[id];if(id[0]==='u'&&f&&!S['f_'+id])put('f_'+id,{n:f[1],po:f[2],v:f[3]})}
async function loadBig(){const b=$('ub');if(b)b.textContent='Loading…';try{const r=await fetch('usda.json');if(!r.ok)throw 0;const a=[],rd=r.body.getReader();let n=0;for(;;){const{done,value}=await rd.read();if(done)break;a.push(value);n+=value.length;if($('ub'))$('ub').textContent='Loading… '+(n/1e6).toFixed(1)+' MB'}
 big=JSON.parse(await new Blob(a).text());big.forEach(f=>{byId[f[0]]=f;const k='f_'+f[0];if(S[k]&&S[k].v.length<K.length)put(k,{...S[k],v:f[3]})});upgrade()}catch{toast('The USDA list did not load. Try again.')}if($('s'))list($('s').value)}

// ---------- actions
const A={
 offGo(b){const q=$('s').value.trim();if(ofs?.st==='load'&&ofs.q===q)return;offRun(q,!!b.dataset.all)},
 offMore,
 offPick(b){const x=ofs.r[b.dataset.i],own=byCode(x.c),rc=ov.rc,m=ov.m??guess();if(own){rc?addIng(rc,own):open({type:'amount',f:own,m,back:{type:'search',m}});return}
  open({type:'form',bc:x.c,pre:x,m,rc,back:rc||{type:'search',m},note:x.v.slice(0,4).every(y=>y!=null)?'Found in Open Food Facts. Compare the numbers with the label, then save.':'Found in Open Food Facts, but some values are missing. Fill them in from the label.'})},
 menu(){const d=$('drw');if(d.open)return;d.innerHTML=menuUI();d.showModal();d.focus();d.scrollTop=0},mx(){},
 jump(b){const d=b.dataset;view=d.v;if(d.n)range=+d.n;if(d.v==='diary')date=today();draw();if(d.to&&$(d.to.slice(1)))scrollTo(0,$(d.to.slice(1)).getBoundingClientRect().top+scrollY-50);else scrollTo(0,0)},
 avdel(){put('av',{});$('drw').innerHTML=menuUI();draw()},
 supNew(){open({type:'sup'})},supEdit(b){open({type:'sup',f:b.dataset.f})},
 supAdd(b){const f=b.dataset.f,it=day(date).items,x=it.find(x=>x.f===f);setDay(date,x?it.map(y=>y===x?{...y,g:Math.min(2000,y.g+100)}:y):[...it,{i:uid(),f,n:food(f)[1],g:100,m:4}]);draw()},
 supSub(b){const f=b.dataset.f,it=day(date).items;setDay(date,it.flatMap(y=>y.f!==f?[y]:y.g>100?[{...y,g:y.g-100}]:[]));draw()},
 supSave(){const n=$('fn').value.trim(),err=m=>$('ferr').textContent=m;if(!n)return err('Enter a name.');const v=K.map(()=>0);let any=false;
  for(const e of document.querySelectorAll('#ov [id^="v-"]')){if(!e.value.trim())continue;const x=num(e.value),k=e.id.slice(2);if(x==null)return err('“'+e.value+'” is not a number.');if(x)any=true;v[IX[k]]=k==='d'?+(x/$('du').value).toPrecision(5):k==='fol'?+(x*1.7).toPrecision(5):k==='epa'||k==='dha'?x/1000:x}
  if(!any)return err('Enter at least one vitamin or mineral.');v[IX.ret]=v[IX.a];const id=ov.f||'s_'+uid();put('f_'+id,{n,po:[[$('sd').value.trim()||'1 dose',100]],v});if(view!=='diary')view='diary';close();toast(n+' saved')},
 voice(){if(!prof()){view='profile';draw();toast('Set your targets first.');return}if(view!=='diary')date=today();open({type:'voice',text:'',ed:{},date0:date,m:ov?.type==='search'?ov.m:guess(),back:ov?.type==='search'?{type:'search',m:ov.m}:null});if($('micb'))startMic()},
 mic(){mic?(()=>{const m=mic;$('vm').textContent='…';try{m.r.stop()}catch{stopMic()}})():startMic()},vClr(){stopMic();ov.text='';ov.ed={};$('vt').value='';grow1();reheard()},
 vPick(b){stopMic();const i=+b.dataset.i;open({type:'search',vp:ov,vi:i,back:ov});$('s').focus()},
 vX(b){const x=ov.items[b.dataset.i];ov.ed[x.k]={...ov.ed[x.k],x:1};reheard()},
 vMeal(b){for(const x of ov.items)if(x.m===+b.dataset.m)ov.ed[x.k]={...ov.ed[x.k],m:+b.dataset.to};reheard()},
 vAdd(){const it=ov.items,bad=it.find(x=>!x.f),d=ov.day;if(bad){$('verr').textContent='Choose the food for “'+bad.key+'”, or remove it with ×.';return}if(it.some(x=>!(x.g>0)||x.g>5000)){$('verr').textContent='Enter grams for every food, up to 5000.';return}
  const old=day(d).items;setDay(d,[...old,...it.map(x=>({i:uid(),f:x.f,n:food(x.f)[1],g:x.g,m:x.m}))]);date=d;view='diary';close();toast(it.length+' added',()=>{setDay(d,old);draw()})},
 scan(){open({type:'scan',m:ov?.m??guess(),rc:ov?.rc,back:ov?.rc?{type:'search',rc:ov.rc,back:ov.rc}:ov?.type==='search'?{type:'search',m:ov.m}:null})},
 codeGo(){const c=$('code').value.replace(/\D/g,'');if(!okCode(c)){say('That number is not complete or has a typo. It has 8, 12 or 13 digits.');return}$('sfail').hidden=true;lookup(c)},
 again(){const c=$('sfail').dataset.c;$('sfail').hidden=true;lookup(c)},byhand(){const o=ov;open({type:'form',bc:$('sfail').dataset.c,m:o.m,rc:o.rc,back:o.rc||o.back})},
 torch(b){const t=cam?.st?.getVideoTracks()[0];if(!t)return;const on=b.dataset.on!=='1';t.applyConstraints({advanced:[{torch:on}]}).then(()=>{b.dataset.on=on?'1':'';b.textContent=on?'Light off':'Light'},()=>{})},
 look(b){setLook({[b.dataset.k]:b.dataset.x})},
 go(b){view=b.dataset.v;scrollTo(0,0);draw()},prev(){date=shift(date,-1);draw()},next(){if(date<today())date=shift(date,1);draw()},now(){date=today();draw()},
 range(b){range=+b.dataset.n;draw()},close(){const o=ov;if(o.type==='rec'&&JSON.stringify(o.dr)!==o.was){o.back?open(o.back):close();toast('Changes not saved',()=>open(o));return}o.back?open(o.back):close()},
 newR(){const dr={n:'',it:[],st:[''],w:null,srv:1};open({type:'rec',dr,was:JSON.stringify(dr)})},recv(b){open({type:'recv',f:b.dataset.f})},
 editR(){const f=food(ov.f),r=f[4].rec,dr=JSON.parse(JSON.stringify({n:f[1],it:r.it,st:r.st.length?r.st:[''],w:r.w,srv:r.srv}));open({type:'rec',f:ov.f,dr,was:JSON.stringify(dr),back:{type:'recv',f:ov.f}})},
 logR(){if(!prof()){close();view='profile';draw();toast('Set your targets first.');return}if(view!=='diary')date=today();open({type:'amount',f:ov.f,g:num($('rg').value)||undefined,m:guess(),back:{type:'recv',f:ov.f}})},
 rw(b){$('rg').value=b.dataset.g;$('rf').innerHTML=recNut(food(ov.f),+b.dataset.g)},
 ingA(){open({type:'search',rc:ov,back:ov});$('s').focus()},ingX(b){ov.dr.it.splice(+b.dataset.i,1);redo()},
 stA(){ov.dr.st.push('');redo('rt'+(ov.dr.st.length-1))},stX(b){ov.dr.st.splice(+b.dataset.i,1);redo()},stU(b){const i=+b.dataset.i,a=ov.dr.st;[a[i-1],a[i]]=[a[i],a[i-1]];redo('rt'+(i-1))},
 saveR(){const d=ov.dr,e=m=>$('rerr').textContent=m,n=d.n.trim();if(!n)return e('Enter a name.');if(!d.it.length)return e('Add at least one ingredient.');if(d.it.some(x=>!(x[1]>0)))return e('Enter the grams for every ingredient, or remove it.');if(!(d.srv>0))return e('Enter the number of portions.');if($('rw').value.trim()&&!(d.w>0))return e('The finished weight is not a number. You can leave it empty.');
  if(dish(d)<raw(d.it)*.2)return e('The finished dish weighs much less than the ingredients. Check the weight.');
  const id=ov.f||'c_'+uid();putRecipe(id,n,{it:d.it,st:d.st.map(x=>x.trim()).filter(Boolean),w:d.w,srv:d.srv});refresh(id);view='foods';draw();open({type:'recv',f:id});toast(n+' saved')},
 add(b){if(!prof()){view='profile';draw();toast('Set your targets first.');return}if(view!=='diary')date=today();open({type:'search',m:b.dataset.m!=null?+b.dataset.m:guess()});$('s').focus()},
 meal(b){ov.m=+b.dataset.m;b.parentNode.querySelectorAll('button').forEach((x,i)=>x.setAttribute('aria-pressed',i===ov.m));if($('sv')&&!ov.i)$('sv').textContent='Add to '+MEALS[ov.m]},
 pick(b){if(ov?.vp){const v=ov.vp,x=v.items[ov.vi],f=b.dataset.f;keepFood(f);v.ed[x.k]={...v.ed[x.k],f};put('say',{map:{...(S.say?.map||{}),[x.key]:f}});open(v);return}if(ov?.rc){addIng(ov.rc,b.dataset.f);return}if(!prof()){view='profile';draw();return}open({type:'amount',f:b.dataset.f,m:ov?.m??guess(),back:ov?.type==='search'?{type:'search',m:ov.m}:null})},
 edit(b){const x=day(date).items.find(x=>x.i===b.dataset.i);if(!x)return;if(!food(x.f)){toast('This food is still loading.');return}open({type:'amount',f:x.f,m:x.m,g:x.g,i:x.i})},
 por(b){$('g').value=b.dataset.g;upd()},inc(){$('g').value=+((num($('g').value)||0)+ov.step).toFixed(1);upd()},dec(){$('g').value=+Math.max(0,(num($('g').value)||0)-ov.step).toFixed(1);upd()},
 save(){const g=num($('g').value);if(!g||g>5000){$('gerr').textContent='Enter the weight in grams, up to 5000.';return}keepFood(ov.f);const n=food(ov.f)[1],it=day(date).items;
  setDay(date,ov.i?it.map(x=>x.i===ov.i?{...x,g,m:ov.m}:x):[...it,{i:uid(),f:ov.f,n,g,m:ov.m}]);const was=ov;view='diary';if(!ov.i){open({type:'search',m:was.m});toast(n+' added to '+dayName(date))}else close()},
 del(){const d=date,old=day(d).items;setDay(d,old.filter(x=>x.i!==ov.i));close();toast('Deleted',()=>{setDay(d,old);draw()})},
 undo(){const u=$('toast').undo;$('toast').hidden=true;u?.()},
 fav(){keepFood(ov.f);const a=favs(),i=a.includes(ov.f);put('fav',{ids:i?a.filter(x=>x!==ov.f):[ov.f,...a]});const g=$('g').value;ov.g=num(g)??ov.g;open(ov)},
 copy(b){const m=+b.dataset.m,d=date,old=day(d).items;setDay(d,[...old,...day(shift(d,-1)).items.filter(x=>x.m===m).map(x=>({...x,i:uid()}))]);draw();toast('Copied',()=>{setDay(d,old);draw()})},
 cnt(){put('d_'+date,{...day(date),cnt:!counts(date)});draw()},nut(b){open({type:'nut',k:b.dataset.k})},
 new(){open({type:'form',m:ov?.m,rc:ov?.rc,back:ov?.type==='search'?(ov.rc||{type:'search',m:ov.m}):null})},own(b){open({type:'form',f:b.dataset.f})},
 recipe(b){const m={};for(const x of day(date).items)if(x.m===+b.dataset.m&&food(x.f))m[x.f]=(m[x.f]||0)+x.g;const dr={n:'',it:Object.entries(m),st:[''],w:null,srv:1};open({type:'rec',dr,was:''})},
 saveF(){const n=$('fn').value.trim(),w=num($('fp').value),err=m=>$('ferr').textContent=m;if(!n)return err('Enter a name.');if(!w)return err('Enter the weight in grams.');let v,po=[['1 portion',w]];
  {for(const e of document.querySelectorAll('#ov [id^="v-"]'))if(e.value.trim()&&num(e.value)==null)return err('“'+e.value+'” is not a number.');
   v=K.map((k,i)=>{const e=$('v-'+k);if(!e)return ov.f?food(ov.f)[3][i]:ov.pre?.v[i]??null;const x=num(e.value);return k==='na'&&x!=null?+(x*400).toFixed(1):x});if(v[0]==null)return err('Enter the energy in kcal.');if(v[0]>902)return err('Energy per 100 g cannot be over 900 kcal. Did you enter kJ?');if((v[1]||0)+(v[2]||0)+(v[3]||0)>101)return err('Protein, carbs and fat add up to more than 100 g per 100 g.')}
  const id=ov.f||'c_'+uid(),bk=ov.back,m=ov.m;const bc=ov.bc||S['f_'+id]?.bc;put('f_'+id,{n,po,v,...(bc?{bc}:{})});refresh(id);if(ov.rc){addIng(ov.rc,id);return}if(bk)open({type:'amount',f:id,m,back:bk});else{close();toast(n+' saved')}},
 delF(){const k='f_'+ov.f,old=S[k];put(k,{...old,del:1});close();toast('Deleted',()=>{put(k,{...old});draw()})},
 usda:loadBig,
 calc(){const p={sex:$('sex').value,born:$('born').value||S.p?.born,age:S.p?.age,hgt:num($('hgt').value),wgt:num($('wgt').value),act:+$('act').value,goal:+$('goal').value},e=m=>$('perr').textContent=m;
  if(!p.sex)return e('Choose a sex, it changes the vitamin and calorie targets.');const age=ageOf(p);if(!(age>=0&&age<=110))return e('Choose your date of birth.');if(p.born)delete p.age;else delete p.born;if(age<18)return e('These reference values are for adults aged 18 or over.');if(!(p.hgt>=120&&p.hgt<=230))return e('Enter your height in cm.');if(!(p.wgt>=35&&p.wgt<=300))return e('Enter your weight in kg.');
  const under=p.wgt/(p.hgt/100)**2<18.5&&p.goal<1;if(under)p.goal=1;
  const b=10*p.wgt+6.25*p.hgt-5*age+(p.sex==='m'?5:-161);p.kcal=Math.max(p.sex==='m'?1500:1200,Math.round(b*p.act*p.goal/10)*10);p.prot=Math.round(Math.min(p.wgt*1.8,p.kcal*.35/4));p.fat=Math.round(p.kcal*.28/9);p.carb=Math.round((p.kcal-p.prot*4-p.fat*9)/4);
  const first=!prof();put('p',p);if(first)view='diary';draw();scrollTo(0,0);toast(under?'Set to keep weight: your weight is already low for your height.':'Targets: '+fmt(p.kcal)+' kcal, '+p.prot+' g protein')},
 saveT(){const o={};for(const k of['kcal','prot','carb','fat']){o[k]=num($('t-'+k).value);if(!o[k]){$('terr').textContent='Enter a number above zero in every field.';return}}
  const mn=S.p.sex==='m'?1500:1200;if(o.kcal<mn||o.kcal>8000){$('terr').textContent=`Use between ${mn} and 8000 kcal. Eating less needs a doctor’s supervision.`;return}put('p',{...S.p,...o});draw();toast('Targets saved')},
 async exp(){try{await navigator.clipboard.writeText(JSON.stringify(S));toast('Backup copied. Paste it into Notes.')}catch{open({type:'exp'})}},
 imp(){open({type:'imp'})},impGo(){let d;try{d=JSON.parse($('ij').value)}catch{}const good=d&&typeof d==='object'&&!Array.isArray(d)&&Object.entries(d).every(([k,x])=>/^(p|fav|look|say|av|d_\d{4}-\d\d-\d\d|f_\w+)$/.test(k)&&x&&typeof x.t==='number'&&(k[0]!=='d'||Array.isArray(x.items))&&(!k.startsWith('f_')||Array.isArray(x.v)&&Array.isArray(x.po)&&(!x.rec||Array.isArray(x.rec.it)&&Array.isArray(x.rec.st)&&x.rec.srv>0)));
  if(!good){$('ierr').textContent='This is not a complete backup. Copy the whole text and try again.';return}for(const k in d)if(!S[k]||d[k].t>S[k].t){S[k]=d[k];push(k)}persist();if(!/^(\w+|#[0-9a-f]{6})$/i.test(getLook().c))delete S.look;look();close();toast('Backup restored')}
};
function upd(){$('pre').innerHTML=preview(food(ov.f),num($('g').value))}
// runs before the action, while the tapped thing is still on the screen
document.addEventListener('click',e=>{const b=e.target.closest('[data-a],summary,.phb,.sw label');if(!b||b.disabled||(e.target.tagName==='INPUT'&&!e.target.closest('.phb,.sw')))return;const q=b.getBoundingClientRect();if(!q.width)return;
 const d=document.createElement('i'),c=getComputedStyle(b);d.className='hit'+(b.matches('.pri,.plus,[aria-pressed=true]')&&!b.closest('.sw')||b.closest('.cnt')?' on':'');Object.assign(d.style,{left:q.left+'px',top:q.top+'px',width:q.width+'px',height:q.height+'px',borderRadius:c.borderRadius});(b.dataset.a==='avdel'||b.matches('.phb')?$('drw'):document.body).append(d);setTimeout(()=>d.remove(),450)},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b){if(e.target===$('drw')&&e.clientX>$('drw').getBoundingClientRect().right)$('drw').close();return}if(b.disabled)return;if($('drw').open&&b.dataset.a!=='avdel')$('drw').close();A[b.dataset.a]?.(b)});
document.addEventListener('input',e=>{if(e.target.id==='s'){offAuto(e.target.value);list(e.target.value)}if(e.target.id==='g')upd();if(ov?.type==='voice'){const i=e.target.id;if(i==='vt'){ov.text=e.target.value;grow1();reheard()}else if(i.startsWith('vg')){const x=ov.items[i.slice(2)];x.g=num(e.target.value);x.e=false;ov.ed[x.k]={...ov.ed[x.k],g:x.g??0}}}
 if(ov?.type==='rec'){const d=ov.dr,i=e.target.id,k=i.slice(2),v=e.target.value;if(i==='rn')d.n=v;else if(i==='rp')d.srv=num(v);else if(i==='rw')d.w=num(v)||null;else if(i.startsWith('ig')){d.it[k][1]=num(v);$('ik'+k).textContent=fmt((food(d.it[k][0])?.[3][0]||0)*(num(v)||0)/100)+' kcal'}else if(i.startsWith('rt')){d.st[k]=v;grow()}if(!i.startsWith('rt'))$('rsum').innerHTML=recSum(d)}
 if(e.target.id==='rg'){const o=!!$('rf').querySelector('details')?.open;$('rf').innerHTML=recNut(food(ov.f),num(e.target.value));if(o)$('rf').querySelector('details')?.setAttribute('open','')}if(e.target.id==='rs')$('ri').innerHTML=recIng(food(ov.f)[4].rec,num(e.target.value));
 if(e.target.id==='mycol')look({...getLook(),c:e.target.value})});
document.addEventListener('change',async e=>{if(e.target.id==='avf'){const f=e.target.files[0];if(f)try{put('av',{d:await shrink(f)});if($('drw').open)$('drw').innerHTML=menuUI();draw()}catch{$('drw').close();toast('This picture could not be opened.')}return}if(e.target.id==='born')$('agel').textContent=ageLabel({born:e.target.value});if(e.target.id==='mycol')setLook({c:e.target.value})});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='s'){offAuto(e.target.value,1);e.target.blur()}if(e.key==='Escape'&&ov)A.close()});
// swipe left or right between the screens of the bottom bar; switches at once, without motion
const TABS=['diary','report','foods','profile'];let sw=null;
document.addEventListener('touchstart',e=>{const t=e.touches[0];sw=e.touches.length===1&&!ov&&t.clientX>24&&t.clientX<innerWidth-24&&!(e.target===document.activeElement&&/^(INPUT|TEXTAREA)$/.test(e.target.tagName))?{x:t.clientX,y:t.clientY,at:Date.now()}:null},{passive:true});
document.addEventListener('touchcancel',()=>sw=null);
document.addEventListener('touchend',e=>{const a=sw;sw=null;if(!a||ov)return;const t=e.changedTouches[0],dx=t.clientX-a.x,dy=t.clientY-a.y;if(Math.abs(dx)<60||Math.abs(dx)<Math.abs(dy)*1.8||Date.now()-a.at>800)return;if($('drw').open){if(dx<0)$('drw').close();return}if(!prof())return;
 const v=TABS[TABS.indexOf(view)+(dx<0?1:-1)];if(v){document.activeElement?.blur?.();view=v;draw();scrollTo(0,0)}},{passive:true});
let shown=today();document.addEventListener('visibilitychange',()=>{if(ov?.type==='scan'){if(document.hidden)stopCam();else if(!cam&&$('sfail').hidden)startCam()}if(!document.hidden&&today()!==shown){if(date===shown)date=today();shown=today();if(!ov)draw()}});
// keep place and typed text across an update of the page
const inputs=()=>[...document.querySelectorAll('input,select,textarea')].filter(e=>e.id&&!e.readOnly&&e.type!=='color').map(e=>[e.id,e.value]);
window.claude?.hot?.snapshot?.(()=>({view,date,range,ov,v:inputs()}));
async function start(h={}){try{const r=await fetch('foods.json');if(!r.ok)throw 0;core=await r.json();core.forEach(f=>byId[f[0]]=f);upgrade()}catch{$('app').querySelector('p').textContent='The food list did not load. Close the app and open it again.';return}
 if(h.view){view=h.view;date=h.date;range=h.range}draw();if(h.ov){try{open(h.ov)}catch{close()}}for(const[i,v]of h.v||[]){const e=$(i);if(e)e.value=v}if(h.ov?.type==='search')list($('s').value);if(ov?.type==='amount')upd();if(window.claude?.use)connect()}
if(window.claude?.hot?.ready)window.claude.hot.ready(d=>start(d||{}));else start(window.claude?.hot?.data||{});
}

// Updates: look for a new version at every opening and switch to it once nobody is typing or has a screen open.
if('serviceWorker'in navigator){
  let had=!!navigator.serviceWorker.controller,ready=false,reg=null;
  const busy=()=>!document.getElementById('ov').hidden||document.getElementById('drw').open||/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName||'');
  const swap=()=>{if(ready&&!busy()){ready=false;location.reload()}};
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had){had=true;return}ready=true;swap()});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{reg=r;r.update().catch(()=>{})}).catch(()=>{});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)reg?.update().catch(()=>{})});
  setInterval(swap,2000);
}
navigator.storage?.persist?.();
