/* Project studies. Native WebGL2, one instanced bevel mesh. No remote assets. */
(()=>{
'use strict';
const $=q=>document.querySelector(q), scene=$('.studio'), canvas=$('#model');
const btns=[...scene.querySelectorAll('[data-model]')],pause=$('#pause'),reset=$('#restore');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const names=['DraftBridge','GUI Agent','EdgeStack'],links=['#draftbridge','#gui-agent','#edgestack'];
let index=0,paused=motion.matches,visible=true,raf=0,ready=false,time=0,last=0;
let pitch=0,yaw=0,dx=0,dy=0,ox=0,oy=0,drag=null,moved=false,transition=1;
let gl,paint,aspect=1,dpr=1;
try {paused=paused||localStorage.getItem('lee-animation')==='off'}catch{}
const tau=2*Math.PI,{sin,cos,abs,pow,sqrt}=Math;
const norm=a=>{let d=Math.hypot(...a);return a.map(v=>v/d)};
const mul=(a,t)=>a.map(v=>v*t),sum=(a,b)=>a.map((v,i)=>v+b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const xAxis=[1,0,0],yAxis=[0,1,0],zAxis=[0,0,1];
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 coordinate;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 origin;
layout(location=3) in vec3 axisX;
layout(location=4) in vec3 axisY;
layout(location=5) in vec3 axisZ;
layout(location=6) in vec3 size;
layout(location=7) in vec4 finish;
layout(location=8) in vec3 param;
uniform vec2 angle;
uniform float aspect, time, scene, tween;
out vec3 vN, vP, rgb;
out float ao, polish, rim, u, block;
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
mat3 rotZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}
void main(){
  mat3 orient=mat3(axisX,axisY,axisZ);
  vec3 off=origin;
  vec3 scales=size;
  float slot=param.z;
  float phase=param.x;
  vec3 tint=finish.rgb;
  float sheen=0.;
  float base=1.;
  float scale=.637;
  mat3 view;
  if(scene<.5){
    float theta=phase*6.283185;
    float wave=sin(3.*theta+time*.73);
    float pulse=pow(.5+.5*cos(2.*theta-time*.87),10.);
    orient*=rotZ(.16*wave+.25*sin(theta*2.-time*.49));
    scales.xy*=1.+.055*wave+.13*pulse;
    off+=axisX*(.057*wave)+axisY*(.055*cos(2.*theta-time*.58));
    view=rotX(.025+.15*sin(time*.32))*rotY(-.20+.2*sin(time*.26))*rotZ(-.51+.095*sin(time*.27));
    scale=.646;
    base=.86+.12*coordinate.x+.065*coordinate.y;
    sheen=pulse*.2;
  }else if(scene<1.5){
    float tt=sin(time*.75)*.5+.5;
    off.z+=slot*.105*tt;
    off.x+=slot*.045*tt;
    if(phase>1.5){
      off.y+=.24*sin(time*1.12);
      off.x+=.05*cos(time*.93);
    }
    view=rotX(-.28+.095*sin(time*.44))*rotY(-.41+.095*cos(time*.45))*rotZ(-.135);
    scale=.625;
    base=.96+.05*coordinate.y;
  }else{
    float level=param.z;
    float disp=sin(level*1.26-time*1.04);
    float wave=.5+.5*sin(time*.93-1.1*level);
    mat3 twist=rotY(.044*level+.075*disp);
    if(phase<1.1){
      off.xz*=1.+.018*wave;
      off.y+=.018*level+.048*sin(time*.92-level*.8);
      off=twist*off;
      orient=twist*orient;
      sheen=.14*pow(wave,5.);
      base=.83+.11*coordinate.y+.1*coordinate.x;
    }else{
      off.y+=.084*sin(phase*13.+time*.81);
      orient=rotX(phase+.37*time)*rotY(phase*3.+.54*time);
    }
    view=rotX(.49+.05*cos(time*.31))*rotY(-.69+.18*sin(time*.39))*rotZ(-.03);
    scale=.532;
  }
  float f=clamp(tween*1.25-.24*phase*.65,0.,1.);
  if(tween>=.999)f=1.;
  f=1.-pow(1.-f,3.);
  orient*=rotY((1.-f)*2.3);
  off*=1.+.53*(1.-f);
  off.y+=(1.-f)*(.75*phase-.45);
  view=rotX(angle.y)*rotY(angle.x)*view;
  vec3 local=coordinate*(scales-vec3(finish.a))+normal*finish.a;
  vec3 pos=view*(off+orient*local*f);
  vP=pos;vN=normalize(view*orient*normal);rgb=tint;
  ao=base;polish=param.y;rim=sheen;u=phase;block=slot;
  float d=6.65-pos.z;
  float mag=6.65*scale*min(1.,aspect/1.12);
  vec2 clip=pos.xy*vec2(mag/aspect,mag);
  gl_Position=vec4(clip,(d-5.85)*.57,d);
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 vN,vP,rgb;
in float ao,polish,rim,u,block;
out vec4 outColor;
uniform float scene, time, dark;
void main(){
  vec3 N=normalize(vN);
  vec3 V=normalize(vec3(0.,0.,6.65)-vP);
  vec3 R=reflect(-V,N);
  vec3 L=normalize(vec3(-.43,.84,.53));
  float facing=abs(dot(V,N));
  float key=max(0.,dot(N,L));
  float fill=max(0.,dot(N,normalize(vec3(.69,.3,.39))));
  float sky=clamp(.5+N.y*.5,0.,1.);
  float fres=pow(1.-facing,3.);
  float glint=pow(max(0.,dot(R,normalize(vec3(-.7,.57,.44)))),23.);
  float strip=smoothstep(.77,.995,dot(R,normalize(vec3(.27,.89,-.29))));
  float edge=smoothstep(.88,.995,dot(R,normalize(vec3(.74,.18,.68))));
  float depth=clamp(.56+vP.z*.32,0.,1.);
  float shade=clamp(.32+sky*.32+.40*key+.18*fill,0.,1.22);
  if(scene<.5){
    shade*=.76+.28*depth;
    shade+=.08*smoothstep(.48,.61,R.y);
  }
  vec3 c=rgb*(shade*ao+rim*.21);
  c+=vec3(.065,.105,.24)*sky*sky*.48;
  c+=vec3(.23,.4,.88)*rim*(.55+facing*.45);
  c+=polish*(glint*.41+strip*.24+edge*.25)*vec3(.82,.91,1.);
  c+=polish*vec3(.18,.26,.49)*fres*(.51+.55*sky);
  c+=dark*vec3(.08,.09,.13)*(.69+fres);
  outColor=vec4(c,1.);
}`;
function makeMesh(){
  // Each vertex stores the centre of a bevel patch and its unit direction.
  const a=[],indices=[];
  const steps=[-1,-.66,-.32,-.001,.001,.32,.66,1],k=steps.length;
  for(let dim=0;dim<3;dim++)for(const sign of [-1,1]){
    const start=a.length/6;
    for(let i=0;i<k;i++)for(let j=0;j<k;j++){
      const p=[0,0,0];p[dim]=sign;p[(dim+1)%3]=steps[i];p[(dim+2)%3]=steps[j];
      const v=p.map(Math.sign);const unit=norm(p.map(r=>abs(r)<.01?0:r));
      a.push(...v,...unit);
      const n=start+i*k+j;
      if(i&&j)indices.push(n-k-1,n-1,n,n-k-1,n,n-k);
    }
  }
  return [new Float32Array(a),new Uint16Array(indices)];
}
function form(id){
  const data=[];
  function piece(p,w,h,d,col,rad,phase,polish,slot,axis=[xAxis,yAxis,zAxis]){
    data.push(...p,...axis[0],...axis[1],...axis[2],w,h,d,...col,Math.min(rad,w*.98,h*.98,d*.98),phase,polish,slot);
  }
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  if(id===0){
    // Parallel candidate paths share one continuously turning spine.
    const curve=t=>[.365*(sin(t)+2*sin(2*t)),.35*(cos(t)-2*cos(2*t)),-.484*sin(3*t)];
    const count=192;
    for(let i=0;i<count;i++){
      const u=i/count,t=u*tau,point=curve(t);
      const tangent=norm(sum(curve(t+.002),mul(curve(t-.002),-1)));
      const right=norm(cross(tangent,zAxis)),up=norm(cross(tangent,right));
      const theta=t+sin(3*t)*.45+.3;
      const a=sum(mul(right,cos(theta)),mul(up,sin(theta))), b=cross(tangent,a);
      const q=.5+.5*cos(t*3-.4);
      let color=mix([.065,.195,.85],[.168,.509,1.],q);
      color=mix(color,[.64,.821,1.],pow(.5+.5*sin(2*t+.9),5)*.87);
      piece(point,.216+.032*sin(3*t+.59),.218+.023*cos(t*3),.0205,color,.012,u,.88,0,[a,b,tangent]);
    }
  }else if(id===1){
    const dark=[.08,.13,.215],cobalt=[.105,.32,.98],ice=[.77,.855,1.],paper=[.975,.99,1.];
    const add=(p,w,h,d,c,r,l=0,s=0)=>piece(p,w,h,d,c,r,s,.6,l);
    for(let j=0;j<3;j++){
      const x=(j-1)*.542,y=(j-1)*-.098,z=(j-1)*.497,front=j===2;
      add([x,y,z],.604,1.072,.078,j===0?[.20,.31,.7]:j===1?cobalt:dark,.076,j);
      add([x,y,z+.082],.556,1.022,.013,front?paper:j===1?[.53,.71,1.]:ice,.011,j);
      add([x,y+.933,z+.106],.123,.023,.011,dark,.011,j);
      for(let row=0;row<3;row++)for(let col=0;col<3;col++){
        if(front&&row<2)continue;
        const cx=x+(.342*(col-1)),cy=y+.64-row*.37;
        add([cx,cy,z+.13],.127,.127,.037,[(col+row+j)%2?.22:.55,.51+.06*col,.98],.031,j);
      }
      add([x,y-.892,z+.109],.202,.021,.012,j<2?paper:dark,.011,j);
      if(front){
        add([x,y+.514,z+.152],.48,.30,.048,cobalt,.04,2);
        add([x-.11,y+.616,z+.207],.285,.035,.011,paper,.009,2);
        add([x-.216,y+.43,z+.207],.18,.022,.01,ice,.009,2);
        for(let h=0;h<3;h++){
          add([x-.32,y-.359-h*.159,z+.116],.093,.046,.015,h===0?cobalt:ice,.013,2);
          add([x+.126,y-.359-h*.159,z+.11],.274,.033,.011,[.41,.55,.74],.009,2);
        }
        add([x+.265,y+.141,z+.49],.218,.219,.104,[.094,.37,1.],.08,2,2);
        add([x+.265,y+.141,z+.598],.086,.087,.009,[1.,1.,1.],.008,2,2);
      }
    }
  }else{
    let randState=2703;const rnd=()=>((randState=Math.imul(randState,1664525)+1013904223>>>0)/4294967296);
    const n=7;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++)for(let k=0;k<n;k++){
      if(j>0&&j<n-1&&i>0&&i<n-1&&k>0&&k<n-1)continue;
      const level=j-3;
      const x=(i-3)*.273,z=(k-3)*.273,y=level*.274;
      const dist=(i+j+k)/18;
      const t=clamp((j/6)*.60+k/16+(rnd()-.5)*.16,0,1);
      let c=mix([.035,.143,.68],[.118,.435,1.],t);
      c=mix(c,[.775,.872,1.],pow(Math.max(0,(j+1+k*.33-i*.47)/9),3.3)*.95);
      const gap=(j===4||j===5||j===6)&&i>=4&&k>=4&&rnd()>.31;
      if(gap)continue;
      piece([x,y,z],.126,.124,.126,c,.019,dist,.81,level);
    }
    for(let i=0;i<23;i++){
      const p=[.23+.89*rnd(),.39+.8*rnd(),.27+.99*rnd()];
      const s=.033+.083*rnd(),c=mix([.043,.235,.94],[.72,.85,1.],rnd());
      piece(p,s,s,s,c,s*.15,1.25+rnd(),.86,3.);
    }
  }
  return new Float32Array(data);
}
function build(){
  gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,depth:true,antialias:true,powerPreference:'low-power'});
  if(!gl)return false;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);gl.deleteShader(s);
  }
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
  const loc={};for(const key of ['time','aspect','angle','scene','tween','dark'])loc[key]=gl.getUniformLocation(program,key);
  const [vertices,indices]=makeMesh(),buffer=gl.createBuffer(),elements=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  const batches=[0,1,2].map(id=>{
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
    for(let k=0;k<2;k++){gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,3,gl.FLOAT,false,24,k*12)}
    const obj=gl.createBuffer(),data=form(id);gl.bindBuffer(gl.ARRAY_BUFFER,obj);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    let offset=0;
    [3,3,3,3,3,4,3].forEach((n,i)=>{
      gl.enableVertexAttribArray(2+i);gl.vertexAttribPointer(2+i,n,gl.FLOAT,false,88,offset*4);gl.vertexAttribDivisor(2+i,1);offset+=n;
    });
    return {vao,count:data.length/22};
  });
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  paint=()=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(loc.time,time);gl.uniform1f(loc.aspect,aspect);
    gl.uniform2f(loc.angle,yaw,pitch);gl.uniform1f(loc.scene,index);gl.uniform1f(loc.tween,transition);
    gl.uniform1f(loc.dark,+(document.documentElement.dataset.theme==='dark'));
    gl.bindVertexArray(batches[index].vao);
    gl.drawElementsInstanced(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0,batches[index].count);
  };
  return true;
}
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  dpr=Math.min(Math.max(1.45,devicePixelRatio||1),2,Math.sqrt(1980000/(w*h)));
  aspect=w/h;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);wake();
}
function wake(){if(!raf&&visible&&!document.hidden&&ready)raf=requestAnimationFrame(draw)}
function draw(now){
  raf=0;if(!visible||!ready||document.hidden)return;
  const dt=Math.min(.07,(now-last)*.001||.016);
  if(!drag&&!paused&&transition>=1&&now-last<24){wake();return}
  last=now;
  if(!paused&&!drag)time+=dt;
  const damp=(paused||motion.matches)?1:1-Math.exp(-dt*(drag?25:8));
  yaw+=(dx+(paused||drag?0:ox)-yaw)*damp;
  pitch+=(dy+(paused||drag?0:oy)-pitch)*damp;
  if(transition<1)transition=Math.min(1,transition+dt*1.36);
  paint();scene.classList.add('rendered');
  if(!paused||drag||transition<1||Math.abs(dx-yaw)+Math.abs(dy-pitch)>.0001)wake();
}
function setPaused(next,persist){
  paused=next;
  if(next){dx=yaw;dy=pitch;ox=oy=0;transition=1}
  pause.title=next?'播放动画':'暂停动画';
  pause.setAttribute('aria-label',pause.title);pause.setAttribute('aria-pressed',String(next));
  scene.classList.toggle('paused',next);
  if(persist)try{localStorage.setItem('lee-animation',next?'off':'on')}catch{}
  wake();
}
function center(){dx=dy=ox=oy=0;reset.hidden=true;wake()}
function select(i){
  if(index===i){$('.model-detail').click();return}
  index=i;center();pitch=yaw=0;transition=paused||motion.matches?1:0;
  scene.dataset.current=String(i);
  btns.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  labelModel();
  $('.model-detail').href=links[i];$('.model-detail').textContent='查看 '+names[i]+' 项目';
  wake();
}
btns.forEach((b,i)=>b.addEventListener('click',()=>select(i)));
pause.addEventListener('click',()=>setPaused(!paused,true));
reset.addEventListener('click',center);
motion.addEventListener('change',()=>setPaused(motion.matches,false));
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return;
  moved=false;
  if(!ready)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};
  canvas.setPointerCapture(e.pointerId);canvas.classList.add('held');wake();
});
canvas.addEventListener('pointermove',e=>{
  if(!drag){
    if(e.pointerType==='mouse'&&!paused){const r=canvas.getBoundingClientRect();ox=((e.clientX-r.left)/r.width-.5)*.46;oy=((e.clientY-r.top)/r.height-.5)*.36}
    return;
  }
  if(drag.id!==e.pointerId)return;
  const sx=e.clientX-drag.x,sy=e.clientY-drag.y;
  if(Math.hypot(sx,sy)>5)moved=true;
  if(!moved)return;
  dx=drag.yaw+sx/canvas.clientWidth*4.6;dy=drag.pitch+sy/canvas.clientHeight*3.9;
  reset.hidden=false;wake();
});
canvas.addEventListener('lostpointercapture',()=>{drag=null;ox=oy=0;canvas.classList.remove('held');wake()});
canvas.addEventListener('pointerleave',()=>{ox=oy=0});
canvas.addEventListener('click',()=>{if(!moved)$('.model-detail').click();moved=false});
canvas.addEventListener('keydown',e=>{
  if(e.key==='Enter'){$('.model-detail').click();return}
  if(e.key===' '){e.preventDefault();setPaused(!paused,true);return}
  const step={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,-.2],ArrowDown:[0,.2]}[e.key];
  if(!step||!ready)return;
  e.preventDefault();dx+=step[0];dy+=step[1];ox=oy=0;reset.hidden=false;wake();
});
function labelModel(){
  const keys=ready?'可拖动或用方向键旋转，按空格暂停，':'';
  canvas.setAttribute('aria-label',names[index]+' 三维图形，'+keys+'按回车查看项目');
  if(ready)canvas.setAttribute('aria-describedby','model-hint');
  else canvas.removeAttribute('aria-describedby');
}
function start(){
  try{ready=build()}catch(e){console.warn('Model view:',e.message);ready=false}
  labelModel();scene.classList.toggle('static',!ready);resize();setPaused(paused,false);
  if(ready){paint();scene.classList.add('rendered')}
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;labelModel();scene.classList.add('static');scene.classList.remove('rendered')});
canvas.addEventListener('webglcontextrestored',start);
new ResizeObserver(resize).observe(canvas);
new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){last=0;wake()}}).observe(scene);
document.addEventListener('visibilitychange',()=>{last=0;wake()});
document.addEventListener('lee-theme',wake);
start();
})();
