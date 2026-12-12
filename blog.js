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
  $('meta[name=theme-color]').content=light?'#f6f8f4':'#08171b';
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
  if(enable)window.scrollTo({top:0,behavior:'instant'});
  body.classList.toggle('immersed',enable);
  const label=enable?'退出观景':'沉浸观景';
  panorama.title=label;panorama.setAttribute('aria-pressed',String(enable));panorama.setAttribute('aria-label',label);
  for(const el of $$('header,.introduction,main > section:not(#hero),footer,.scroll,.skip'))el.inert=enable;
}
panorama.addEventListener('click',()=>setImmersion(!body.classList.contains('immersed')));
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(header.classList.contains('expanded')){setMenu(false);menu.focus()}
    if(body.classList.contains('immersed')){setImmersion(false);panorama.focus()}
  }
});
const cases=$$('.case'),query=$('#project-query'),filters=$$('[data-filter]'),clear=$('#clear-query'),empty=$('.empty');
let category='all';
const simplify=s=>s.toLowerCase().replace(/[\s-]+/g,'');
const words=cases.map(el=>simplify(el.textContent+' '+el.dataset.category));
function filter(auto=false){
  const term=simplify(query.value);
  const matches=[];
  cases.forEach((el,i)=>{
    el.hidden=!(category==='all'||el.dataset.category.split(' ').includes(category))||!words[i].includes(term);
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
cases.forEach(el=>el.addEventListener('toggle',()=>{if(el.open)renderArt(el);queueProgress()}));
function goCase(id,push){
  const el=document.getElementById(id);
  if(!el||!el.classList.contains('case'))return false;
  if(body.classList.contains('immersed'))setImmersion(false);
  category='all';query.value='';filter();el.open=true;renderArt(el);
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
  if(goCase(id,true))e.preventDefault();
  else if(id==='projects'){category='all';query.value='';filter(true)}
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
  if(max-scrollY<5)id='contact';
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
function renderArt(root){
  for(const svg of $$('svg[data-art]:empty',root)){
    const kind=svg.dataset.art;
    const stroke=(d,c,w,opacity)=>'<path fill="none" d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" opacity="'+opacity+'"/>';
    const round=n=>n.toFixed(2);
    let html='';
    if(kind==='thinking'){
      // A family of parametric curves threaded around a torus knot.
      for(let k=0;k<84;k++){
        const a=k/84*Math.PI*2;let d='';
        for(let i=0;i<=270;i++){
          const t=i/270*Math.PI*2,r=125+51*Math.cos(t*3+a*.8)+8*Math.sin(a*3);
          const x=320+1.32*r*Math.cos(t*2)+24*Math.sin(a);
          const y=130+.52*r*Math.sin(t*2)+42*Math.sin(t*3+a*.8)+5*Math.cos(a);
          d+=(i?'L':'M')+round(x)+' '+round(y);
        }
        html+=stroke(d,k%13===0?'#ffe0a3':'#85ead4',k%13===0?1.25:.82,.21+.4*Math.pow(Math.sin(a),2));
      }
    }else{
      const campus=kind==='campus';
      const W=campus?460:640,H=campus?126:260;
      html+='<circle cx="'+(campus?345:438)+'" cy="'+(campus?48:96)+'" r="'+(campus?23:52)+'" fill="#ff9461"/>';
      for(let j=0;j<(campus?28:64);j++){
        const t=j/(campus?28:64);let d='';
        for(let i=0;i<=126;i++){
          const x=i/126, y=.47+.51*t+.117*Math.sin(6*x+3*t+.4)+.115*Math.cos(x*9.3-4*t)+.03*Math.sin(29*x+t*8);
          d+=(i?'L':'M')+round(x*W)+' '+round(y*H);
        }
        if(!j)html+='<path d="'+d+'V'+H+'H0Z" fill="#102b30"/>';
        html+=stroke(d,j%7===0?'#f5c98e':'#a8e9d3',campus?.9:1,.31+.38*(1-t));
      }
    }
    svg.innerHTML=html;
  }
}
const loadIllustrations=()=>renderArt(document);
if(window.requestIdleCallback)requestIdleCallback(loadIllustrations,{timeout:420});else setTimeout(loadIllustrations,50);
if(location.hash)goCase(location.hash.slice(1),false);
updateProgress();
})();
