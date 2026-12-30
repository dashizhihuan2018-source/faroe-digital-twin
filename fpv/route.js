'use strict';
(()=>{
const $=s=>document.querySelector(s);
const legs=JSON.parse($('#legs').textContent),items=new Map(FPV.items.map(o=>[o.id,o]));
const stops=legs.map(s=>items.get('R3-'+s.n)),P=FPV.items.filter(x=>x.c==='shots'&&x.id.startsWith('P'));
const frame=$('#viewport'),svg=$('#chart'),detail=$('#detail'),select=$('#station');
const small=()=>matchMedia('(max-width:860px)').matches;
const getID=i=>i<0?'P':'R3-'+legs[i].n;
const fromHash=()=>location.hash==='#P'?-1:Math.max(0,stops.findIndex(r=>'#'+r.id===location.hash));
const el=(tag,target,name,txt)=>{
 const a=document.createElement(tag);
 if(name)a.className=name;
 if(txt!=null)a.textContent=txt;
 target.append(a);return a;
};
const link=(root,name,item)=>{
 const a=el('a',root,name);a.href='./#'+item.id;
 a.setAttribute('aria-label',item.id+' '+item.name+' '+item.sub);
 return a;
};
const time=o=>o.sub.split(' · ').pop();
function picture(parent,o,first=false){
 const v=o.c!=='shots'&&o.views[1]&&o.views[0][2]?o.views[1]:o.views[0];
 const im=el('img',parent);im.alt='';
 im.decoding='async';im.loading=first?'eager':'lazy';
 im.src='img/'+v[1]+'.sm.webp';
 im.addEventListener('error',()=>{im.hidden=true;parent.classList.add('unloaded')},{once:true});
}
function group(title,desc,list){
 if(!list.length)return;
 const heading=el('div',detail,'group');el('h3',heading,'',title);el('span',heading,'',desc);
 const grid=el('div',detail,'film');
 list.forEach(o=>{
  const a=link(grid,'frame',o);
  picture(a,o);
  const info=el('div',a,'info');
  el('span',info,'meta',o.id);el('strong',info,'',o.name);el('span',info,'at',time(o));
 });
}
const canvas=document.createElement('canvas');
canvas.setAttribute('aria-hidden','true');
let render;
async function sharp(parent,stop){
 const v=stop.views[0];const im=new Image();
 im.src='img/'+v[1]+'.webp';
 try{
  await im.decode();
  if(!parent.isConnected)return;
  render=render||projector(canvas);
  const bound=canvas.dataset.engine==='cpu'?920:1600;
  const w=Math.min(bound,Math.round(Math.max(490,parent.clientWidth)*devicePixelRatio));
  canvas.width=w;canvas.height=Math.round(w*9/16);
  render(im,v[2][0][1]);parent.append(canvas);
 }catch{ /* Keep the precomputed preview and the full-size link. */ }
}
let current=fromHash(),zoom=1,box=0;
const mark=()=>$('.pin.active');
function fit(center){
 const x=.5,y=.5;
 box=Math.max(1,Math.min(frame.clientWidth,frame.clientHeight*840/1320));
 const size=box*zoom;
 svg.style.width=size+'px';svg.style.height=size*1320/840+'px';
 $('#minus').disabled=zoom<=1;$('#plus').disabled=zoom>=4;
 frame.classList.toggle('zoom',zoom>1);
 $('#how').textContent=zoom>1?'拖动地图 · 点击选站':'点击编号选站';
 if(zoom===1){frame.scrollTo(0,0);return}
 let u=x,v=y;
 if(center&&mark()){
  const mat=mark().transform.baseVal.getItem(0).matrix;u=mat.e/840;v=mat.f/1320;
 }
 frame.scrollTo({left:Math.max(0,u*size-frame.clientWidth/2),top:Math.max(0,v*svg.clientHeight-frame.clientHeight/2),behavior:'instant'});
}
function changeZoom(d){
 zoom=d===0?1:Math.max(1,Math.min(4,zoom+d));
 fit(true);
}
$('#fit').onclick=()=>changeZoom(0);
$('#plus').onclick=()=>changeZoom(1);
$('#minus').onclick=()=>changeZoom(-1);
let pan=null;
frame.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('.pin')||zoom===1)return;
 pan={id:e.pointerId,x:e.clientX,y:e.clientY,l:frame.scrollLeft,t:frame.scrollTop};
 frame.setPointerCapture(e.pointerId);frame.classList.add('dragging');
});
frame.addEventListener('pointermove',e=>{
 if(pan&&e.pointerId===pan.id)frame.scrollTo(pan.l+pan.x-e.clientX,pan.t+pan.y-e.clientY);
});
function drop(e){if(pan&&e.pointerId===pan.id){pan=null;frame.classList.remove('dragging')}}
for(const k of ['pointerup','pointercancel','lostpointercapture'])frame.addEventListener(k,drop);
new ResizeObserver(()=>fit(true)).observe(frame);
function present(i,move){
 current=i;
 const pre=i<0,rec=pre?null:legs[i],stop=pre?null:stops[i],next=i<35?stops[i+1]:null;
 select.value=pre?'P':rec.n;
 $('#prev').disabled=pre;$('#next').disabled=i===35;
 const page=pre?'太空序章':stop.name;
 document.title=page+' · 法罗群岛 FPV 航线图';
 for(const a of svg.querySelectorAll('.pin')){
  const on=!pre&&a.dataset.n===rec.n;
  a.classList.toggle('active',on);
  if(on)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
 }
 for(const leg of svg.querySelectorAll('polyline'))leg.classList.toggle('active',!pre&&leg.id==='leg'+rec.n);
 detail.replaceChildren();
 const stamp=el('div',detail,'stamp');
 el('span',stamp,'',pre?'PROLOGUE / 10':(rec.n+' / 36　'+stop.sub.split(' · ')[0]));
 el('span',stamp,'',pre?'独立计时':(i===0?'主线起点':i===35?'主线终点':'第 '+(i+1)+' 站'));
 el('h2',detail,'',page);
 el('p',detail,'guide',pre?'从地球夜面到群岛初现。十个镜头均为原机位环境空镜，带飞船的试装图可从对应镜号打开。':stop.note);
 if(pre){
  group('序章镜头','按序章时间排列',P);
  const info=el('div',detail,'timing');
  const a=el('a',info,'','查看穿环试装 ↗');a.href='./#fleet';
  const b=el('a',info,'','查看序章构图 ↗');b.href='./#intro';
 }else{
  const hero=link(detail,'lead',stop);
  picture(hero,stop,true);sharp(hero,stop);
  const legend=el('div',hero,'legend');el('span',legend,'arrival',time(stop));el('strong',legend,'','打开本站全景　↗');
  const info=el('div',detail,'timing');
  if(next){
   const desc=el('span',info,'','飞行');el('time',desc,'',rec.leg);
   const a=el('a',info,'','至 '+next.name+' →');a.href='#'+next.id;
  }else{
   el('span',info,'','主线结束　'+time(stop));
   const a=el('a',info,'','回到群岛总览 ↗');a.href='#R3-01';
  }
  const shots=rec.shots.map(k=>items.get(k));
  group('本段镜头',shots.length+' 镜 · 主线时码',shots);
  if(shots.length){
   const terrain=shots.some(o=>o.views[0][1].startsWith('T-'));
   const repair=shots.some(o=>o.tag==='退修');
   el('p',detail,'footnote',repair?'港池侧看为退修版，可切到同帧环境全景。':terrain?'同帧地形预览保留原有地标，精修场景尚未合装。':'同帧环境预览用于核对飞行方向和构图。');
  }
  group('近景复查','按主线时码定位',rec.guide.map(k=>items.get(k)).sort((a,b)=>time(a).localeCompare(time(b))));
 }
 const last=$('#continue');
 last.textContent=pre?'进入群岛主线 →':next?'下一站 →':'回看全线 ↗';
 last.href='#'+(next?next.id:'R3-01');
 $('#prologue').hidden=pre;
 if(zoom>1)fit(true);
 if(!pre&&small()&&zoom===1)$('#how').textContent='点编号选站 · 可放大';
 if(move){
  if(small())$('#review').scrollIntoView({block:'start',behavior:'instant'});
  else window.scrollTo({top:0,behavior:'instant'});
 }
}
function go(i){
 if(i< -1||i>=stops.length)return;
 const id=getID(i);
 if(location.hash!=='#'+id)history.pushState(null,'','#'+id);
 present(i,true);
}
$('#prev').onclick=()=>go(current-1);
$('#next').onclick=()=>go(current+1);
select.addEventListener('change',()=>go(select.value==='P'?-1:Number(select.value)-1));
document.addEventListener('click',e=>{
 const a=e.target.closest('a');
 if(!a||e.defaultPrevented||e.button!==0||e.altKey||e.ctrlKey||e.shiftKey||e.metaKey)return;
 const raw=a.getAttribute('href');
 if(raw==='#ocean'){e.preventDefault();$('#ocean').scrollIntoView({block:'start',behavior:'instant'});return}
 if(!/^#(?:R3-\d\d|P)$/.test(raw))return;
 e.preventDefault();go(raw==='#P'?-1:Number(raw.slice(-2))-1);
});
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.metaKey||e.altKey||e.ctrlKey||e.shiftKey||e.target.closest('select,input,textarea,summary'))return;
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
  e.preventDefault();go(current+(e.key==='ArrowRight'?1:-1));
  if(e.target.closest('.pin')&&mark())mark().focus({preventScroll:true});
 }else if(frame.contains(e.target)&&['=','+','-','0'].includes(e.key)){
  e.preventDefault();changeZoom(e.key==='-'?-1:e.key==='0'?0:1);
 }
});
window.addEventListener('hashchange',()=>present(fromHash(),Boolean(location.hash)));
present(current,false);fit(true);
if(small()&&/^#(?:R3-\d\d|P)$/.test(location.hash))requestAnimationFrame(()=>$('#review').scrollIntoView({block:'start',behavior:'instant'}));
})();
