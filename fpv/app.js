'use strict';
const $=s=>document.querySelector(s), items=FPV.items, find=id=>items.find(o=>o.id.toLowerCase()===id.toLowerCase());
const sections={
 route:['航线全景','ISLAND ROUTE','从外海到南岬','沿 R3 航线从西北外海出发。拖动画面转身，或切换到各站的推荐视向。全景为模型预览。'],
 close:['重点复查','FIELD NOTES','靠近地标','14 个重点帧可环视，12 幅定向近景保留各自的取景。北村四个时点共 6 幅，另可在 L05 复查三处屋下坡面。'],
 intro:['太空序章','PROLOGUE','穿过双环','M08 的十幅静态构图。沿着母舰尾焰向前，从后环穿到前环，再转向地球。序章独立计时。'],
 fleet:['穿环试装','ORBIT & SEA','三舰与海面','望潮、HL-27、RV-09 各有新旧外观。U01 统一修订候选与 N03 试装可在同一时点切换。海面另有 7 个时点，4 处可切空镜。'],
 models:['八组机位','CAMERA STUDIES','沿山脊飞行','交审02 的八组模型可切换灰模。沿溪入缝另有过渡推定，窄桥附清晰版。另列卡鲁尔灯塔六个试飞机位。'],
 all:['全片机位','FLIGHT INDEX','全片机位索引','36 组运镜，120 段，298 个代表机位。985 次出场按原片时码定位，重复镜头共用模型视图。只展示模型侧，原幅和模型小样分别标明。'],
 shots:['正式镜表','SHOT REGISTER','54 镜交付进度','序章 10 镜，主线 44 镜。53 镜待交，FX01-34 退修。同帧环境图仅供构图审看。点开镜号可查看关联的试装版本。'],
 public:['原站八镜','SCREENING ROOM','回到审片室','进入原站八处镜头的实拍与重建对照。原站独立打开，当前审看位置会保留。']
};
const dialog=$('dialog'), stage=$('#stage'), surface=$('#surface'), part=$('#part'),query=$('#query');
const entries=Object.entries(sections), pad=n=>String(n).padStart(2,'0'), txt=(s,t)=>$(s).textContent=t;
const el=(tag,t,parent,cls)=>{const e=document.createElement(tag);if(t)e.textContent=t;if(cls)e.className=cls;if(parent)parent.append(e);return e};
function link(t,parent,id){const a=el('a',t,parent);a.href='#'+id;return a}
function btn(t,parent,fn,hit){const b=el('button',t,parent);b.onclick=fn;if(hit!==undefined)b.setAttribute('aria-pressed',String(hit));return b}
entries.forEach(([id,s],i)=>{
 const a=link('', $('#chapters'),id);el('span',pad(i+1),a);a.append(s[0]);part.add(new Option(s[0],id));
});
part.add(new Option('全站搜索','search'));
const covers=[['K01','卡鲁尔灯塔'],['L09','西岸海蚀拱'],['G08-main','窄桥越隙'],['M08-P0000','望潮与地球']];
let cover=0, section='', results=[], filter='', selected='', active=null,version=0,angle=0,unfold=false, loaded=null, painter=null,canvas=null, tick=0, epoch=0,scale=1,dx=0,dy=0,rot,marked=false;
const src=(file,small=false)=>'img/'+file+(small?'.sm':'')+'.webp'+(/^F\d{2}-\d{2}$/.test(file)?'?v=2':'');
function cycle(n){
 cover=(cover+n+covers.length)%covers.length;
 const [k,t]=covers[cover];$('#hero').src=src(k);$('#hero').alt=t;$('#heroLink').href='#'+k;txt('#heroLink',k+'　'+t+' · 模型实渲');
}
$('#backCover').onclick=()=>cycle(-1);$('#nextCover').onclick=()=>cycle(1);
const topbar=()=>$('header').classList.toggle('solid',scrollY>36);
window.addEventListener('scroll',topbar,{passive:true});topbar();
const library=()=>$('#library').scrollIntoView({block:'start'});
function jump(id,replace=false){
 const url='#'+id;
 if(location.hash!==url)history[replace?'replaceState':'pushState']({},'',url);
 route();
}
function label(o){return o.id+'　'+o.name}
function directory(name){
 section=name;part.value=name;let idx=entries.findIndex(([k])=>k===name);
 const [,en,title,info]=sections[name]||['','SEARCH','查找镜头','按镜号、地名或时码查找。试试 FX01-34、P0168、Kallur 或 06:27。'];
 txt('#sectionName',title);txt('#description',info);txt('#eyeline',(idx<0?'':pad(idx+1)+'　/　')+en);
 const f=$('#filters');f.replaceChildren();
 const tags={close:['重点全景','定向近景','北村农场'],fleet:['U01 统一外观','N03 试装','海面试装'],models:['交审02','灯塔试飞'],shots:['序章','主线','待交','退修'],all:['全幅预览','小样','R05','C04','N01','窄桥机位']};
 if(tags[name]){
  for(const t of ['全部',...tags[name]])btn(t,f,()=>{filter=t==='全部'?'':t;directory(name);library()},filter===t||(!filter&&t==='全部'));
 }
 if(name==='all'){
  const s=el('select',null,f);s.setAttribute('aria-label','按运镜分组或出场段落筛选');
  s.add(new Option('36 组运镜 · 120 段出场',''));
  for(const prefix of new Set(items.filter(o=>o.c==='all').map(o=>o.id.slice(0,3))))s.add(new Option(prefix+'　'+items.find(o=>o.id.startsWith(prefix+'-')).name,prefix));
  FPV.segments.forEach(([k,t,a,b])=>s.add(new Option(k+'　'+t+' · '+a+' – '+b,k)));
  s.value=selected;
  s.onchange=()=>jump(s.value||'all');
 }
 results=items.filter(o=>{
  if(name==='search')return query.value.trim().toLowerCase().split(/\s+/).every(t=>[o.id,o.name,o.sub,o.tag,o.frame?'f'+o.frame:'',o.visits?.flat().join(' '),sections[o.c][0]].join(' ').toLowerCase().includes(t));
  if(o.c!==name)return false;
  if(selected&&!(o.id.startsWith(selected+'-')||o.visits?.some(v=>v[0]===selected)))return false;
  if(!filter||o.tag===filter)return true;
  if(filter==='全幅预览')return !o.tag.includes('小样');
  if(filter==='小样')return o.tag.includes('小样');
  if(filter==='R05')return o.tag.startsWith('R05');
  if(filter==='窄桥机位')return o.note.includes('窄桥人物');
  if(filter==='序章'||filter==='主线')return o.sub.startsWith(filter);
  return false
 });
 if(name==='search')results.sort((a,b)=>Number(b.id.toLowerCase()===query.value.trim().toLowerCase())-Number(a.id.toLowerCase()===query.value.trim().toLowerCase()));
 const seg=FPV.segments.find(v=>v[0]===selected);
 let summary=results.length+' 条';
 if(seg)summary=seg.join('　')+'　·　'+summary;
 if(name==='shots')summary+='　/　已接入 '+items.filter(o=>o.c==='shots'&&o.views.length).length+' 个同帧环境视图';
 if(name==='all')summary+='　/　'+items.filter(o=>o.c==='all'&&!o.tag.includes('小样')).length+' 幅全幅预览，'+items.filter(o=>o.c==='all'&&o.tag.includes('小样')).length+' 幅模型小样　·　'+FPV.date;
 txt('#summary',summary);
 if(name==='route'||name==='shots'){
  const atlas=el('a','沿航线选镜 ↗',$('#summary'),'link');
  atlas.href='route.html';atlas.style.cssText='display:inline-block;margin:3px 0 3px 1em';
 }
 const cards=$('#cards');cards.replaceChildren();
 for(const o of results){
  const a=link('',cards,o.id);a.className='card';a.dataset.key=o.id;
  if(o.c==='public'){a.href=o.url;a.target='_blank';a.rel='noopener noreferrer'}
  if(o.views.length){
   const wrap=el('div',null,a,'shot');
   const v=o.c!=='shots'&&o.views[1]&&o.views[0][2]?o.views[1]:o.views[0];
   const im=el('img','',wrap);im.loading='lazy';im.decoding='async';im.alt=o.name;im.src=src(v[1],true);
   im.onerror=()=>{im.hidden=true;wrap.lastChild.textContent='缩览未载入 · 打开重试'};
   el('span',o.c==='shots'?(o.tag==='退修'?'R03 退修 · 360°':o.id[0]==='P'?'环境空镜':o.views[0][1].startsWith('T-')?'地形预览 · 360°':'环境预览 · 360°'):o.views[0][2]?'360°':'全图 ↗',wrap);
  }else a.classList.add('list');
  if(o.tag==='退修')a.classList.add('return');
  const ref=el('div',null,a,'ref');el('b',o.id,ref);el('span',o.tag,ref);
  el('h3',o.name,a);
  const visit=o.visits?.find(v=>v[0]===selected);
  el('p',visit?visit.join(' · '):o.sub,a);
  if(o.c==='shots'&&o.links.length)el('p','另有 '+o.links.length+' 组同帧对照',a);
  if(o.c==='public')el('p','打开原站 ↗',a);
 }
 if(!results.length)btn('没有匹配镜头，清除筛选',cards,()=>jump(name==='search'?'route':name),'').classList.add('empty');
}
function route(){
 let id=location.hash.slice(1)||'top';const o=find(id);
 if(o){
  if(!dialog.open){
   if(!results.includes(o)){filter=selected='';query.value='';directory(o.c)}
   if(!history.state?.from)library();
  }
  show(o);return
 }
 if(dialog.open)closeRoom();
 filter=selected='';query.value='';
 if(/^S\d{3}$|^F\d{2}$/.test(id)){selected=id;id='all'}
 if(id==='top'){directory('route');scrollTo(0,0);return}
 if(!Object.hasOwn(sections,id)&&id!=='search'){id='search';query.value=location.hash.slice(1)}
 directory(id);library();
 if(id==='search')query.focus({preventScroll:true});
}
part.onchange=()=>jump(part.value);
query.oninput=()=>{selected=filter='';directory(query.value?'search':'route');library()};
$('#clear').onclick=()=>jump(section==='search'?'route':section);
let origin=null,returnScroll=0;
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 e.preventDefault();const id=a.hash.slice(1);
 if(find(id)&&!dialog.open){
  origin=a;returnScroll=scrollY;
  history.pushState({from:true},'',a.hash);route()
 }else if(dialog.open&&!find(id)){closeRoom();jump(id,true)}
 else jump(id,dialog.open)
});
addEventListener('popstate',()=>{
 if(dialog.open&&origin&&!find(location.hash.slice(1))){
  const old=origin;closeRoom();scrollTo(0,returnScroll);old.focus({preventScroll:true});return
 }
 route()
});
function closeRoom(){
 ++epoch;loaded=null;active=null;surface.replaceChildren();$('#loading').hidden=true;dialog.close();origin=null;dialog.classList.remove('wide');txt('#wide','大图');pointers.clear()
}
function leave(){
 if(origin&&history.state?.from){history.back();return}
 const id=active.id,cat=active.c;closeRoom();jump(cat,true);
 const a=$('[data-key="'+id+'"]');a?.scrollIntoView({block:'center'});a?.focus({preventScroll:true})
}
$('#exit').onclick=leave;dialog.oncancel=e=>{e.preventDefault();leave()};
let timer;
$('#share').onclick=async()=>{
 try{await navigator.clipboard.writeText(location.href);txt('#toast','链接已复制');clearTimeout(timer);timer=setTimeout(()=>txt('#toast',''),1600)}
 catch{const q=el('input','',$('#info'));q.value=location.href;q.readOnly=true;q.select()}
};
function step(n){
 const ar=(results.includes(active)?results:items.filter(o=>o.c===active.c));
 if(ar.length<2)return;
 jump(ar[(ar.indexOf(active)+n+ar.length)%ar.length].id,true)
}
$('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1);
function show(o){
 if(!dialog.open)dialog.showModal();
 active=o;marked=false;unfold=false;angle=0;version=0;
 dialog.classList.remove('wide');txt('#wide','大图');$('#room').scrollTop=$('aside').scrollTop=0;
 txt('#code',o.id);txt('#heading',o.name);
 const info=$('#info'),rel=$('#related');info.replaceChildren();rel.replaceChildren();
 el('strong',(o.c==='shots'?'正式件':'')+o.tag+'　·　'+o.sub+(o.frame?' · f'+o.frame:''),info);el('p',o.note,info);
 if(o.c==='shots'&&o.views.length===1)el('strong',o.views[0][0],info);
 if(o.visits){el('small','出场时码',info);for(const [s,t] of o.visits)link(s+'　'+t,rel,s)}
 if(o.url){const a=el('a','在原站查看 ↗',rel);a.href=o.url;a.target='_blank';a.rel='noopener noreferrer'}
 if(o.links.length){
  el('strong',o.c==='shots'?'同帧预览 / 独立版本':'相关镜头',rel);
  for(const id of o.links)link(label(find(id)),rel,id)
 }
 if(o.near){el('strong',o.id==='FX01-07'?'同帧站点全景':'同航段参考 · 时刻不同',rel);link(label(find(o.near)),rel,o.near)}
 if(o.c==='route'||o.c==='shots'){
  const k=o.c==='route'?o.id:(o.near||'P');
  const atlas=el('a',k==='P'?'查看全部序章镜头 ↗':'在航线图中定位 ↗',rel);
  atlas.href='route.html#'+k;
 }
 if(o.id==='FX01-09')el('p','画面沿用群岛底模中的卡鲁尔灯塔，精修塔体另行审看。',info);
 if(o.c==='shots')link('返回正式镜表',rel,'shots');
 if(o.c==='all'||o.c==='models'){el('strong','机位参考',rel);const a=el('a','原片出处 ↗',rel);a.href='https://www.bilibili.com/video/BV1Qr3y6GE2P/';a.target='_blank';a.rel='noopener noreferrer'}
 choose(0);
}
function choose(n){
 const job=++epoch;version=n;angle=0;unfold=false;marked=false;loaded=null;surface.replaceChildren();
 const o=active, list=$('#versions'),angles=$('#angles'), loading=$('#loading'),v=o.views[n];list.replaceChildren();angles.replaceChildren();
 for(const b of ['#plus','#minus','#reset','#wide','#file'])$(b).hidden=!v;
 $('#flat').hidden=!v?.[2];txt('#flat','展开图');
 $('#prev').disabled=$('#next').disabled=results.includes(o)&&results.length<2;
 loading.hidden=false;loading.textContent=v?'正在载入…':o.url?'请从原站打开此镜头':o.id+'　·　正式静帧待交';
 if(!v)return;
 if(o.views.length>1)o.views.forEach(([t],i)=>btn(t,list,()=>choose(i),n===i));
 if(o.id==='L05')btn('坡面标记',list,e=>{marked=!marked;e.target.setAttribute('aria-pressed',marked);redraw()},false);
 if(v[2])v[2].forEach(([t],i)=>btn(t,angles,()=>{angle=i;unfold=false;txt('#flat','展开图');reset()},i===0));
 const im=new Image();im.alt=o.name;im.draggable=false;
 $('#file').href=im.src=src(v[1]);im.classList.toggle('mini',false);
 im.decode().then(()=>{
  if(job!==epoch)return;loaded=im;loading.hidden=true;reset();
  el('small',im.naturalWidth+' × '+im.naturalHeight+(v[2]?'　·　拖动环视，双指或滚轮缩放':'　·　双击放大，拖动查看'),$('#info')).className='size';
  while(document.querySelectorAll('.size').length>1)$('#info .size').remove();
 }).catch(()=>{if(job===epoch){loading.hidden=false;loading.textContent='图片加载失败';btn('重新载入',loading,()=>choose(n)).className='link'}})
}
const pano=()=>!unfold&&active?.views[version]?.[2];
function reset(){
 scale=1;dx=dy=0;
 if(pano())rot=[...pano()[angle][1]];
 $('#angles').hidden=unfold;
 Array.from($('#angles').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===angle));
 redraw()
}
$('#flat').onclick=()=>{unfold=!unfold;txt('#flat',unfold?'环视':'展开图');reset()};
$('#reset').onclick=reset;
$('#wide').onclick=()=>{const w=dialog.classList.toggle('wide');txt('#wide',w?'收起':'大图');redraw()};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function redraw(){if(!tick)tick=requestAnimationFrame(paint)}
function paint(){
 tick=0;if(!loaded||!active)return;
 const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
 if(pano()){
  if(!canvas){canvas=el('canvas');painter=projector(canvas)}
  if(surface.firstChild!==canvas)surface.replaceChildren(canvas);
  const d=Math.min(devicePixelRatio,(canvas.dataset.engine==='cpu'?900:2048)/Math.max(w,h));
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
  painter(loaded,rot)
 }else{
  if(surface.firstChild!==loaded)surface.replaceChildren(loaded);
  const min=loaded.classList.contains('mini'),fit=Math.min((min?Math.min(w,480):w)/loaded.naturalWidth,(min?Math.min(h,270):h)/loaded.naturalHeight)*scale;
  const ax=Math.max(0,(fit*loaded.naturalWidth-w)/2),ay=Math.max(0,(fit*loaded.naturalHeight-h)/2);
  dx=clamp(dx,-ax,ax);dy=clamp(dy,-ay,ay);
  loaded.style.transform='translate('+dx+'px,'+dy+'px) scale('+scale+')';
  surface.querySelectorAll('.marker').forEach(m=>m.remove());
  if(marked)for(const [x,y] of [[803,420],[906,397],[956,414]]){
   const p=el('span','',surface,'marker');p.style.left=w/2+dx+(x-640)*fit+'px';p.style.top=h/2+dy+(y-360)*fit+'px'
  }
 }
}
function zoom(z){
 if(!loaded)return;
 if(pano())rot[3]=clamp(rot[3]/z,22,122);
 else{const old=scale;scale=clamp(old*z,1,8);dx*=scale/old;dy*=scale/old}
 redraw()
}
function move(x,y){
 if(!loaded)return;
 if(pano()){const factor=rot[3]/stage.clientWidth;rot[0]=(rot[0]-x*factor)%360;rot[1]=clamp(rot[1]+y*factor,-90,90)}
 else{dx+=x;dy+=y}
 redraw()
}
$('#plus').onclick=()=>zoom(1.25);$('#minus').onclick=()=>zoom(.8);
stage.ondblclick=()=>pano()||scale>1?reset():zoom(2);
const pointers=new Map(),dist=()=>{const [a,b]=[...pointers.values()];return b?Math.hypot(a[0]-b[0],a[1]-b[1]):0};
stage.onpointerdown=e=>{if(!loaded)return;stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])};
stage.onlostpointercapture=stage.onpointercancel=stage.onpointerup=e=>pointers.delete(e.pointerId);
stage.onpointermove=e=>{
 const old=pointers.get(e.pointerId);if(!old)return;
 const before=dist();pointers.set(e.pointerId,[e.clientX,e.clientY]);
 if(before)zoom(dist()/before);else move(e.clientX-old[0],e.clientY-old[1])
};
stage.addEventListener('wheel',e=>{if(!loaded)return;e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-180,180)*.002))},{passive:false});
document.addEventListener('keydown',e=>{
 if(!dialog.open||e.ctrlKey||e.altKey||e.metaKey)return;
 const actions={ArrowLeft:()=>move(48,0),ArrowRight:()=>move(-48,0),ArrowUp:()=>move(0,48),ArrowDown:()=>move(0,-48),'+':()=>zoom(1.25),'=':()=>zoom(1.25),'-':()=>zoom(.8),Home:reset,'[':()=>step(-1),']':()=>step(1)};
 if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]()}
});
new ResizeObserver(redraw).observe(stage);
route();
