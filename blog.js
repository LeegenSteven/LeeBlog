(() => {
'use strict';
const $=(s,p=document)=>p.querySelector(s), $$=(s,p=document)=>[...p.querySelectorAll(s)];
const doc=document.documentElement,body=document.body,header=$('.topbar');
const menu=$('#menu-toggle'),nav=$('#navigation'),theme=$('#theme-toggle');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
function themeUI(){
  const light=doc.dataset.theme==='light';
  const label=light?'切换至深色主题':'切换至浅色主题';
  theme.title=label;theme.setAttribute('aria-label',label);theme.setAttribute('aria-pressed',String(light));
  $('meta[name=theme-color]').content=light?'#ffffff':'#101216';
  document.dispatchEvent(new Event('lee-theme'));
}
theme.addEventListener('click',()=>{
  doc.dataset.theme=doc.dataset.theme==='light'?'dark':'light';
  try{localStorage.setItem('lee-theme',doc.dataset.theme)}catch{}
  themeUI();
});themeUI();
function setMenu(open){
  header.classList.toggle('expanded',open);
  menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'收起导航':'展开导航');
}
menu.addEventListener('click',event=>{
  const open=!header.classList.contains('expanded');
  setMenu(open);
  if(open&&event.detail===0)nav.querySelector('a').focus({preventScroll:true});
});
document.addEventListener('click',e=>{if(!header.contains(e.target)||e.target.closest('a'))setMenu(false)});
document.addEventListener('focusin',e=>{if(!header.contains(e.target))setMenu(false)});
matchMedia('(min-width:931px)').addEventListener('change',()=>setMenu(false));
const panorama=$('#immersive');
function setImmersion(enable){

  body.classList.toggle('immersed',enable);
  const label=enable?'缩小模型':'放大模型';
  panorama.title=label;panorama.setAttribute('aria-pressed',String(enable));panorama.setAttribute('aria-label',label);
  for(const el of $$('header,.introduction,main > section:not(#hero),footer,.skip'))el.inert=enable;
}
panorama.addEventListener('click',()=>setImmersion(!body.classList.contains('immersed')));
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(header.classList.contains('expanded')){setMenu(false);menu.focus()}
    if(body.classList.contains('immersed')){setImmersion(false);panorama.focus()}
  }
});
const cases=$$('.case'),query=$('#project-query'),filters=$$('[data-filter]'),clear=$('#clear-query'),empty=$('.empty');
let category='all',library=false;
const browse=$('#browse'),more=$('#more-projects'),tools=$('#project-tools');
function setLibrary(next){
  library=next;tools.hidden=!library;more.hidden=library;
  browse.setAttribute('aria-expanded',String(library));
  $('#projects-title').textContent=library?'全部项目':'精选项目';
  $('span',browse).textContent=library?'仅看精选':'全部项目 (9)';
  query.value='';category='all';filter(false);
}
browse.addEventListener('click',()=>{setLibrary(!library);if(library)query.focus({preventScroll:true})});
more.addEventListener('click',()=>{
  setLibrary(true);const next=cases[3];
  next.querySelector('summary').focus({preventScroll:true});
  next.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
});
const simplify=s=>s.toLowerCase().replace(/[\s-]+/g,'');
const words=cases.map(el=>simplify(el.textContent+' '+el.dataset.category));
function filter(auto=false){
  const term=simplify(query.value);
  const matches=[];
  cases.forEach((el,i)=>{
    el.hidden=(!library&&i>2)||!(category==='all'||el.dataset.category.split(' ').includes(category))||!words[i].includes(term);
    if(!el.hidden)matches.push(el);
  });
  for(const btn of filters)btn.setAttribute('aria-pressed',String(btn.dataset.filter===category));
  empty.hidden=!!matches.length;clear.hidden=query.value.length===0;
  $('#results').textContent=matches.length+' 个项目';
  if(auto&&matches.length&&!matches.some(el=>el.open))matches[0].open=true;
  queueProgress();
}
filters.forEach(b=>b.addEventListener('click',()=>{category=b.dataset.filter;filter(true)}));
query.addEventListener('input',()=>filter(true));
clear.addEventListener('click',()=>{query.value='';filter(true);query.focus()});
$('#reset-filter').addEventListener('click',()=>{query.value='';category='all';filter(true);query.focus()});
cases.forEach(el=>el.addEventListener('toggle',()=>{queueProgress()}));
function goCase(id,push){
  const el=document.getElementById(id);
  if(!el||!el.classList.contains('case'))return false;
  if(body.classList.contains('immersed'))setImmersion(false);
  if(!el.classList.contains('major')&&!library)setLibrary(true);
  category='all';query.value='';filter();el.open=true;
  if(push && location.hash!=='#'+id) history.pushState(null,'','#'+id);
  requestAnimationFrame(()=>{
    el.querySelector('summary').focus({preventScroll:true});
    el.scrollIntoView({block:'start',behavior:push&&!reduced.matches?'smooth':'instant'});
  });
  return true;
}
document.addEventListener('click',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.button!==0)return;
  const link=e.target.closest('a[href^="#"]');if(!link)return;
  const id=link.getAttribute('href').slice(1);
  if(link.closest('#finder')&&!document.getElementById(id)?.classList.contains('case')){
    const el=document.getElementById(id);
    if(el){
      e.preventDefault();
      const target=el.matches('a[href]')?el:el.querySelector('h2,h3');
      const focus=target?.querySelector('a[href]')||target;
      if(focus){
        if(!focus.matches('a[href]'))focus.setAttribute('tabindex','-1');
        focus.focus({preventScroll:true});
      }
      if(location.hash!=='#'+id)history.pushState(null,'','#'+id);
      el.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
      return;
    }
  }
  if(goCase(id,true))e.preventDefault();
  else if(id==='projects'){category='all';query.value='';filter(false)}
});
window.addEventListener('hashchange',()=>goCase(location.hash.slice(1),false));
const bench=$$('[data-bench]');
bench.forEach(b=>b.addEventListener('click',()=>{
  const spec=b.dataset.bench==='spec';
  for(const item of bench)item.setAttribute('aria-pressed',String(item===b));
  $('#speed').textContent=spec?'1.186×':'1.258–1.526×';
  $('#gain-bar').classList.toggle('spec',spec);
  $('#bench-caption').textContent=spec?'单张 A100，Llama-3.1-8B。DFlash 基准为 1×。':'单张 A100，Llama-3.1-8B 与 Qwen3-8B。条形末端的变色区间表示实测范围，DFlash 基准为 1×。';
}));
const copy=$('#copy-email'),copyStatus=$('#copy-status');let timer;
copy.addEventListener('click',async()=>{
  let ok=false;
  const email=$('.email-line a').textContent;
  try{await navigator.clipboard.writeText(email);ok=true}
  catch{
    const range=document.createRange();range.selectNodeContents($('.email-line a'));
    const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
    try{ok=document.execCommand('copy')}catch{}
    if(ok)selection.removeAllRanges();
  }
  copy.classList.toggle('success',ok);copyStatus.textContent=ok?'已复制邮箱':'已选中邮箱，请手动复制';
  clearTimeout(timer);timer=setTimeout(()=>{copyStatus.textContent='';copy.classList.remove('success')},3000);
});
const historyBtn=$('#history-toggle'),versions=$('#history-list');
historyBtn.addEventListener('click',()=>{
  versions.hidden=!versions.hidden;historyBtn.setAttribute('aria-expanded',String(!versions.hidden));
  if(!versions.hidden)versions.scrollIntoView({block:'nearest'});
});
const sectionList=$$('main > section'),progress=$('.progress'),links=$$('a',nav);
let queued=false;
function updateProgress(){
  queued=false;
  header.classList.toggle('solid',scrollY>20);
  const max=Math.max(1,doc.scrollHeight-innerHeight);
  progress.style.transform='scaleX('+Math.max(0,Math.min(scrollY/max,1))+')';
  let id=sectionList[0].id;
  sectionList.forEach(el=>{if(el.getBoundingClientRect().top<header.clientHeight+Math.min(146,innerHeight*.19))id=el.id});
  if(max-scrollY<5)id=location.hash==='#about'?'about':'contact';
  links.forEach(link=>{
    const desktop=innerWidth>930;
    const active=desktop&&['honors','skills'].includes(id)?'experience':id;
    if(link.hash==='#'+active)link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
function queueProgress(){if(!queued){queued=true;requestAnimationFrame(updateProgress)}}
window.addEventListener('scroll',queueProgress,{passive:true});
new ResizeObserver(queueProgress).observe(body);
// One result index for projects, publications, notes, work and campus history.
const finder=$('#finder'),searchGlobal=$('#global-query'),hits=$('#finder-items'),noHits=$('#finder-empty'),status=$('#global-count');
const index=[];
function add(kind,name,id,text,code=''){
  index.push({kind,name,id,text:simplify(kind+' '+name+' '+text+' '+code)});
}
cases.forEach(el=>add('项目',$('strong',el).textContent,el.id,el.textContent,el.dataset.category));
$$('.papers article').forEach((el,i)=>{
  el.id='paper-'+(i+1);
  add('论文',$('h3',el).textContent,el.id,el.textContent);
});
$$('.history article').forEach((el,i)=>{
  el.id='work-'+(i+1);
  add('经历',$('h3',el).textContent,el.id,el.textContent);
});
$$('.posts>a').forEach((el,i)=>{
  el.id='post-'+(i+1);
  add('文章',$('h3',el).textContent,el.id,el.textContent);
});
for(const [id,title,kind] of [['experience','电子科技大学 · 本科与硕士','教育'],['skills','专业技能','技能'],['honors','竞赛、荣誉与奖学金','荣誉'],['about','关于我与校园生活','关于'],['contact','邮箱、电话和 GitHub','联系']]){
 add(kind,title,id,$(id==='experience'?'.school':'#'+id).textContent);
}
function findContent(){
  const q=simplify(searchGlobal.value),rows=index.filter(row=>row.text.includes(q));
  if(q)rows.sort((a,b)=>Number(simplify(b.name).includes(q))-Number(simplify(a.name).includes(q)));
  hits.replaceChildren();
  for(const row of rows){
    const link=document.createElement('a'),kind=document.createElement('span'),name=document.createElement('span');
    link.href='#'+row.id;kind.textContent=row.kind;name.textContent=row.name;
    link.append(kind,name);hits.append(link);
  }
  noHits.hidden=rows.length>0;status.textContent=rows.length+' 条结果';hits.scrollTop=0;
}
function showSearch(){setMenu(false);if(body.classList.contains('immersed'))setImmersion(false);if(!finder.open)finder.showModal();searchGlobal.value='';findContent();searchGlobal.focus()}
$('#finder-open').addEventListener('click',showSearch);
$('#finder-close').addEventListener('click',()=>finder.close());
finder.addEventListener('click',e=>{
  if(e.target.closest('.finder-items a'))finder.close();
  else if(e.target===finder){const r=finder.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)finder.close()}
});
searchGlobal.addEventListener('input',findContent);
$('.finder-row').addEventListener('submit',e=>{e.preventDefault();hits.firstElementChild?.click()});
document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(finder.open)finder.close();else showSearch()}
  if(!finder.open||!['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  const results=[...hits.children],current=results.indexOf(document.activeElement);
  if(e.key==='ArrowDown')results[(current+1)%results.length]?.focus();
  else if(current<=0)searchGlobal.focus();else results[current-1].focus();
});
if(!/Mac|iPad|iPhone/i.test(navigator.platform))$('.find-btn kbd').textContent='Ctrl K';
function renderFigures(){
 const blue='#2156ec',pale='#b6ccff',ink='#153da9';
 const path=(d,s,w=1.5,fill='none',other='')=>'<path d="'+d+'" stroke="'+s+'" stroke-width="'+w+'" fill="'+fill+'" stroke-linejoin="round" stroke-linecap="round" '+other+'/>';
 const circle=(x,y,r,c,stroke='none',sw=1.5)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
 const box=(x,y,w,h,r,c,s,sw=1.4)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+sw+'"/>';
 const svg=$$('[data-figure]');let first='';
 // A prefix with several possible continuations and one accepted path.
 for(let row=0;row<7;row++)for(let col=0;col<12;col++)first+=circle(16+col*16,15+row*16,.77,'#c4d6ff');
 for(const [x,y,x2,y2,used] of [[24,63,61,63,1],[61,63,103,34,1],[61,63,103,92,0],[103,34,145,19,0],[103,34,145,52,1],[103,92,145,77,0],[103,92,145,107,0],[145,52,184,52,1]]){
   first+=path('M'+x+' '+y+' C'+(x+21)+' '+y+' '+(x2-21)+' '+y2+' '+x2+' '+y2,used?blue:'#90aff9',used?2.5:1.6);
 }
 for(const [x,y,f] of [[24,63,1],[61,63,1],[103,34,1],[103,92,0],[145,19,0],[145,52,1],[145,77,0],[145,107,0],[184,52,1]]){
   if(x===184)first+=circle(x,y,13,'#cddcfe');
   first+=circle(x,y,5.5,f?blue:'#f6faff',f?blue:'#82a9ff',1.8);
 }
 svg[0].innerHTML=first;
 let second=box(65,12,58,102,9,'#fafbff','#4549be',2)+box(84,17,20,3,1.5,'#545ad0','none')+box(71,26,46,25,3,'#9faafa','none');
 for(let k=0;k<6;k++)second+=box(72+k%3*16,57+Math.floor(k/3)*17,12,12,3,k===2?'#5252e7':'#d0d5fb','none');
 second+=path('M85 104h18','#6b70cc',2)+path('M43 34C18 65 37 95 57 95M155 28c32 9 39 47 12 68','#8986e7',1.5,'none','stroke-dasharray="3 5"');
 second+=circle(43,34,4,'#5552db')+circle(167,96,4,'#5552db')+circle(110,63,12,'none','#5552e0',1.8)+path('M112 65l34 17-13 3 8 14-8 4-8-14-9 10Z','#fff',2.6,'#5055df');
 svg[1].innerHTML=second;
 let third='';
 for(let j=2;j>=0;j--){
   const o=j*19;
   third+=path('M47 '+(38+o)+'l57-23 57 23v9l-57 24-57-24Z','#16766f',1.25,j===0?'#20a69a':'#90d8cd');
   third+=path('M47 '+(38+o)+'l57-23 57 23-57 24Z','#16766f',1.3,j===0?'#b0ede3':'#e1faf6');
   third+=path('M104 '+(62+o)+'v9','#16766f',1.35);
 }
 for(let k=1;k<=3;k++){
   const x=47+14.25*k,y=38-5.75*k;
   third+=path('M'+x+' '+y+'l57 24M'+(208-x)+' '+y+'l-57 24','#5ab3a6',1);
 }
 svg[2].innerHTML=third;
}
renderFigures();
setLibrary(false);
if(location.hash)goCase(location.hash.slice(1),false);
updateProgress();
})();
