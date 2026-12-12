/* LeeBlog • a continuous mountain scroll. The vertices are stored as a
   reference view and depth, then reconstructed and rotated in eye space. */
(() => {
'use strict';
const stage = document.querySelector('.landscape');
const canvas = stage.querySelector('canvas');
const viewport = document.querySelector('#hero');
const pins = [...document.querySelectorAll('.beacon')];
const curves = [...document.querySelectorAll('.route')];
const smokes = [...document.querySelectorAll('.traveller')];
const pause = document.querySelector('#pause');
const restore = document.querySelector('#restore');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(max-width: 760px), (max-aspect-ratio: 4/5)');
const clamp = (x,a=0,b=1) => Math.max(a,Math.min(b,x));
const mix = (x,y,t) => x+(y-x)*t;
const smooth = v => v*v*(3-2*v);
let seed=1097;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const noise=new Uint8Array(256*256);
for(let i=0;i<noise.length;i++) noise[i]=rand()*256;
function n(x,y){
  const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b);
  const o=(b&255)*256,p=((b+1)&255)*256,l=a&255,r=(a+1)&255;
  return mix(mix(noise[o+l],noise[o+r],u),mix(noise[p+l],noise[p+r],u),v)/255-.5;
}
function fbm(x,y){
  return n(x,y)+.48*n(x*2.15+3,y*2.15+11)+.24*n(x*4.3,y*4.3)+.105*n(x*9.07,y*9.07)+.044*n(x*20.1,y*20.1);
}
// Irregular crest samples, from the distant ranges to the near shore.
const ranges=[
  [[-.3,.65],[.16,.55],[.31,.52],[.45,.42],[.51,.446],[.58,.375],[.65,.462],[.78,.425],[.87,.44],[.964,.337],[1.08,.421],[1.3,.34]],
  [[-.3,.53],[.21,.55],[.325,.49],[.44,.535],[.54,.444],[.65,.412],[.756,.47],[.84,.441],[.92,.369],[1.06,.44],[1.3,.46]],
  [[-.3,.51],[.07,.575],[.31,.63],[.43,.56],[.5,.525],[.552,.446],[.583,.436],[.623,.335],[.652,.369],[.683,.408],[.72,.442],[.76,.512],[.83,.57],[.965,.531],[1.3,.62]],
  [[-.3,.67],[.12,.55],[.315,.648],[.411,.585],[.502,.63],[.56,.607],[.64,.65],[.743,.55],[.813,.484],[.859,.51],[.912,.445],[1.01,.558],[1.3,.463]],
  [[-.3,.6],[.06,.707],[.248,.718],[.344,.667],[.403,.633],[.484,.566],[.534,.6],[.568,.638],[.687,.718],[.773,.769],[.887,.665],[1.05,.669],[1.3,.669]],
  [[-.3,.72],[.14,.784],[.238,.817],[.392,.745],[.512,.798],[.637,.829],[.718,.765],[.816,.667],[.888,.631],[.951,.623],[1.03,.536],[1.3,.563]],
  [[-.3,.72],[.06,.74],[.168,.782],[.253,.814],[.364,.842],[.424,.815],[.49,.784],[.581,.828],[.68,.904],[.746,.911],[.939,.82],[1.3,.693]]
];
const levels=[.015,.14,.275,.42,.554,.698,.851];
const relief=[.083,.086,.098,.109,.075,.073,.083];
function outline(range,x){
  const data=ranges[range];
  let i=1;while(i<data.length-1 && data[i][0]<x)i++;
  const [u,a]=data[i-1],[v,b]=data[i],f=clamp((x-u)/(v-u));
  return mix(a,b,mix(f,smooth(f),.25));
}
function surface(x,t,layer){
  const L=layer, o=L*19.18+6.51, s=relief[L], back=L<2;
  const bend=t*(.11*Math.sin(9*x+o)+.087*n(x*9+t*.65,o)+.045*n(x*6,o+t));
  const q=x+bend;
  const base=outline(L,q);
  const rough=fbm(q*18.2+o,o+t*1.34)*.80 +.42*fbm(q*49.6,o+t*3.55);
  const folds=Math.abs(fbm(q*16.+2.1*n(q*5,o+t),o+1.6*t));
  const detail=n(q*147,o+t*14.1)*.09+n(q*288,o+t*30)*.042;
  const ridge=(rough*.76+(folds-.24)*.51+detail)*s;
  const y=base+ridge*(1-.33*t)+t*(back?.249:L===6?.32:.348)+.033*t*n(q*15,o+3*t);
  return y;
}
const spots=[[.623,2],[.882,5],[.484,4]];
const anchors=spots.map(([x,l])=>{
  let y=1,at=x;
  for(let i=-12;i<=12;i++){
    const v=x+i*.0017, h=surface(v,0,l);
    if(h<y){at=v;y=h}
  }
  return [at,y,levels[l]];
});
let width=0,height=0,dpr=1,mobile=false,visible=true,paused=motion.matches;
let yaw=0,pitch=0,dragX=0,dragY=0,hoverX=0,hoverY=0,drag=null;
let time=0,last=0,frame=0,awake=true,hasGL=false,focused=-1,view=0;
let gl,renderScene;
try{ const v=localStorage.getItem('lee-animation'); if(v==='off')paused=true; }catch{}
function size(){
  width=viewport.clientWidth;height=viewport.clientHeight; mobile=compact.matches;
  dpr=Math.min(devicePixelRatio||1,mobile?2:1.7,Math.sqrt(3200000/(width*height)));
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  view=width/height;
  document.querySelector('.paths').setAttribute('viewBox','0 0 '+width+' '+height);
  mapLinks();wake();
}
// Reproject the HTML links with the exact same camera as the GPU vertices.
function point([x,y,z]){
  const aspect=mobile?1.20:view;
  const d=1/(.405+z*1.34), X=(x-.5)*d*aspect, Y=(.5-y)*d;
  const R=X-.16*aspect,D=d-1.12;
  const px=R*Math.cos(yaw)+D*Math.sin(yaw)+.16*aspect;
  const pz=D*Math.cos(yaw)-R*Math.sin(yaw);
  const py=Y*Math.cos(pitch)-pz*Math.sin(pitch);
  const dep=1.12+pz*Math.cos(pitch)+Y*Math.sin(pitch);
  let u=px/dep/aspect+.5,v=.5-py/dep;
  if(mobile){u=(u-.663)*1.54+.5;v=v*.64+.355}
  return [u*width,v*height];
}
function mapLinks(){
  const a=anchors.map(point);
  for(let i=0;i<3;i++){
    const [x,y]=a[i];
    pins[i].style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0)';
    const [u,v]=a[(i+1)%3], cx=.5*(x+u),cy=Math.min(y,v)-height*[.115,.005,.067][i]*(mobile?.52:1);
    const path='M'+x+','+y+' Q'+cx+','+cy+' '+u+','+v;
    curves[i].setAttribute('d',path);
    const t=(time*.075+i*.33)%1;
    smokes[i].setAttribute('cx',mix(mix(x,cx,t),mix(cx,u,t),t));
    smokes[i].setAttribute('cy',mix(mix(y,cy,t),mix(cy,v,t),t));
  }
}
function initGL(){
  seed=1097;
  gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,powerPreference:'low-power',preserveDrawingBuffer:false});
  if(!gl) return false;
  const common=`#version 300 es
    precision highp float;
    uniform vec2 res;
    uniform float time,ratio,mobile,light;
    uniform vec2 angle;
    uniform sampler2D noiseMap;
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return texture(noiseMap,(i+f+.5)/256.).r;
    }
    float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
    vec4 project(vec3 vert) {
      float asp=mix(res.x/res.y,1.2,mobile);
      float dep=1./(.405+vert.z*1.34);
      vec2 eye=(vert.xy-.5)*dep*vec2(asp,-1.);
      float r=eye.x-.16*asp,d=dep-1.12;
      float x=r*cos(angle.x)+d*sin(angle.x)+.16*asp;
      float z=d*cos(angle.x)-r*sin(angle.x);
      float y=eye.y*cos(angle.y)-z*sin(angle.y);
      float w=1.12+z*cos(angle.y)+eye.y*sin(angle.y);
      vec2 clip=vec2(2.*x/asp,2.*y);
      clip=mix(clip,vec2((clip.x-.326*w)*1.54,clip.y*.64-.35*w),mobile);
      return vec4(clip,w*.82-.79,w);
    }
  `;
  function program(vs,fs){
    const p=gl.createProgram();
    for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const sh=gl.createShader(kind);gl.shaderSource(sh,common+source);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(p,sh);gl.deleteShader(sh);
    }
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const loc={};for(const key of ['res','time','angle','ratio','mobile','light'])loc[key]=gl.getUniformLocation(p,key);
    return ()=>{gl.useProgram(p);gl.uniform2f(loc.res,canvas.width,canvas.height);gl.uniform1f(loc.time,time);
      gl.uniform2f(loc.angle,yaw,pitch);gl.uniform1f(loc.ratio,dpr);gl.uniform1f(loc.mobile,+mobile);
      gl.uniform1f(loc.light,+(document.documentElement.dataset.theme==='light'))};
  }
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noise);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const sky=program(`
    void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.);}
  `,`
    out vec4 color;
    float clouds(vec2 q){return .512*noise(q)+.263*noise(q*2.37+21.)+.14*noise(q*5.01+7.)+.085*noise(q*10.9);}
    void main(){
      vec2 uv=vec2(gl_FragCoord.x/res.x,1.-gl_FragCoord.y/res.y);
      float aspect=res.x/res.y;
      vec2 center=mix(vec2(.773,.339),vec2(.758,.543),mobile)+angle*vec2(.24,.26);
      vec2 q=(uv-center)*vec2(aspect,1.);
      float rad=mix(min(.137,.112*aspect),min(.088,.161*aspect),mobile);
      float r=length(q)/rad;
      float grit=grain(gl_FragCoord.xy);
      vec2 coord=vec2(uv.x*aspect,uv.y)-angle*.26;
      float c=clouds(coord*vec2(3.6,7.2)+vec2(.008*time,4.3));
      float m=clouds(coord*vec2(4.2,23.)+vec2(.013*time,15.4)+c*.92);
      float horizon=mix(.49,.69,mobile);
      float fog=exp(-pow(abs(uv.y-horizon+.059*(c-.5))/.254,2.));
      float beam=exp(-length(q*vec2(.78,1.56))*2.);
      vec3 night=mix(vec3(.020,.052,.066),vec3(.049,.139,.164),c*.8+uv.y*.225);
      night+=vec3(.18,.335,.35)*fog*(.18+.9*c+.44*m)*(.29+.86*beam);
      night+=vec3(.22,.182,.112)*beam*(.1+c);
      vec3 day=mix(vec3(.83,.89,.876),vec3(.98,.956,.868),clamp((c-.22)*1.38+beam*.43,0.,1.));
      vec3 col=mix(night,day,light);
      float haze=exp(-max(r-1.,0.)*2.)*.235+exp(-r*.69)*.205;
      col+=vec3(.99,.323,.108)*haze*(1.-light*.8);
      vec3 disc=mix(vec3(1.,.725,.396),vec3(1.,.275,.142),smoothstep(-1.,.85,q.y/rad));
      disc=mix(disc,vec3(.941,.27,.132),light*.57);
      float p=clouds(q*vec2(32.,231.)+3.*c+.008*time);
      float hazeBand=smoothstep(.48,.75,m*.78+.22*p)*smoothstep(-.75,.79,q.y/rad);
      disc+=(grit-.5)*.074+(p-.5)*.044;
      disc=mix(disc,col,hazeBand*.75);
      col=mix(col,disc,1.-smoothstep(.993,1.003,r));
      col+=vec3(.26,.34,.331)*pow(max(m-.4,0.),1.3)*smoothstep(.06,.39,uv.y)*(1.-light*.7);
      col+=.029*(grit-.5);
      color=vec4(col,1.);
    }
  `);
  const land=program(`
    layout(location=0) in vec3 p;
    layout(location=1) in vec3 data;
    out vec3 w;
    out vec3 material;
    void main(){
      w=p;material=data;
      gl_Position=project(p);
    }
  `,`
    in vec3 w;
    in vec3 material;
    out vec4 color;
    float hair(float v,float thick){
      float m=max(fwidth(v),.0001);
      return (1.-smoothstep(.0,thick,abs(fract(v-.5)-.5)/m))*(1.-smoothstep(.33,.93,m));
    }
    void main(){
      float l=material.z;
      float u=w.x,t=material.y;
      float dist=1.-w.z;
      float far=1.-smoothstep(.13,.264,w.z);
      float x=gl_FragCoord.x/res.x;
      float screenY=1.-gl_FragCoord.y/res.y;
      vec2 pp=vec2(u*31.,t*3.52+l*17.38);
      float grit=grain(gl_FragCoord.xy);
      float cloud=noise(pp*.369+vec2(time*.01,3.))+noise(pp*1.65)*.34;
      float ridges=noise(pp*vec2(1.34,1.55)+.65*cloud);
      float sunlit=smoothstep(-.63,1.43,material.x+(ridges-.56)*.61);
      float heightGlow=exp(-t*5.45);
      float highlight=heightGlow*(.37+.75*sunlit)+.19*sunlit;
      float fog=pow(max(dist,0.),2.)*(.44+.64*cloud)+smoothstep(.28,.94,t)*.19;
      float backlight=exp(-pow(abs(u-.767)*4.2,2.))*dist*.88;
      vec3 ink=mix(vec3(.012,.045,.058),vec3(.063,.177,.191),dist);
      vec3 body=ink+vec3(.04,.092,.099)*highlight*(.44+ridges)+vec3(.118,.218,.208)*fog;
      body+=vec3(.26,.21,.132)*backlight*backlight*(.37+.65*far);
      body+=vec3(.053,.082,.081)*far;
      vec3 paper=mix(vec3(.069,.183,.191),vec3(.735,.810,.777),pow(dist,.87));
      paper=mix(paper,vec3(.90,.908,.848),clamp(.39*fog+.13*highlight,0.,1.));
      body=mix(body,paper,light);
      float detail=mix(1.,.31,far);
      float wave=sin(u*12.+t*5.+l*.9+time*.28);
      float crest=(.72+.28*wave)*(.76+.38*cloud);
      float pulse=pow(max(.0,cos(t*8.+u*12.+l*1.3-time*.69)),12.);
      float lines=hair(t*64.+.23*sin(u*14.+l*2.+t*3.+time*.093),.84*ratio);
      float mesh=hair((u+.015*sin(t*4.+u*19.+l*2.))*224.,.6*ratio);
      float gain=(.2+.8*sunlit)*(.44+.66*heightGlow)*detail;
      float rim=exp(-t*133.)*(.24+.73*sunlit)*detail;
      vec3 jade=mix(vec3(.096,.595,.574),vec3(.59,.935,.806),sunlit*heightGlow);
      body+=jade*(lines*(.30+.29*pulse)+mesh*.077+rim*.89)*gain*crest*(1.-light*.67);
      body+=vec3(.027,.082,.076)*pulse*gain;
      float mist=exp(-pow(abs(screenY-mix(.62,.74,mobile)+.054*cloud)*8.,2.))*cloud*.074;
      body+=vec3(.72,.89,.87)*mist;
      body+=(grit-.5)*.028;
      color=vec4(body,1.);
    }
  `);
  const dots=program(`
    layout(location=0) in vec3 p;
    layout(location=1) in vec3 data;
    out vec3 tint;
    out float a;
    void main(){
      float x=p.x,t=data.y,l=data.z;
      float r=fract(sin(dot(p.xy,vec2(287.18,133.29)))*7821.15);
      vec3 pos=p;
      float drift=sin(time*.43+13.*p.x+7.*p.z+r*5.);
      if(l<-.5){
        bool star=l< -1.5;
        if(star){
          vec2 uv=p.xy+angle*vec2(.26,.27);
          gl_Position=vec4(uv.x*2.-1.,1.-uv.y*2.,.94,1.);
        }else{
          pos.x+=.011*drift;
          pos.y+=.018*cos(time*.29+r*45.+p.x*5.);
          gl_Position=project(pos);
        }
        float large=pow(t,8.);
        gl_PointSize=(.6+large*(star?1.43:3.1))*ratio;
        tint=mix(vec3(.67,.894,.861),vec3(1.,.677,.334),step(.72,r));
        a=(.19+large*.61)*(.67+.33*drift)*(1.-light*.89);
        if(star){
          vec2 ctr=mix(vec2(.773,.339),vec2(.758,.543),mobile);
          if(length((p.xy-ctr)*vec2(res.x/res.y,1.))<mix(.139,.09,mobile))a=0.;
        }
      }else{
        gl_Position=project(pos);
        gl_Position.z-=.00136;
        float high=exp(-t*4.);
        float pulse=pow(max(0.,cos(t*8.+x*12.+l*1.3-time*.69)),12.);
        float s=smoothstep(-.35,1.1,data.x);
        float side=.16+.84*s;
        float v=clamp(.27+.77*high+.39*pulse,0.,1.);
        float hot=step(.983,r);
        float large=pow(r,5.);
        float intensity=mix(.61,1.,.5+.5*drift);
        gl_PointSize=ratio*mix(.84,2.03,large)*(.8+.58*p.z)*(.90+.16*drift);
        tint=mix(vec3(.15,.68,.645),vec3(.736,1.,.874),r*.59+s*.41);
        tint=mix(tint,vec3(1.,.637,.253),hot);
        a=(.49+large*.77)*side*v*intensity*mix(.25,1.,step(.22,p.z))*(1.-light*.37);
      }
    }
  `,`
    in vec3 tint;
    in float a;
    out vec4 color;
    void main(){float r=length(gl_PointCoord-.5);color=vec4(tint,(1.-smoothstep(.18,.51,r))*a);}
  `);
  function bind(array){
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,array,gl.STATIC_DRAW);
    for(let k=0;k<2;k++){gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,3,gl.FLOAT,false,24,k*12)}
    return vao;
  }
  const nx=mobile?281:461,ny=mobile?48:63,nv=nx*ny*ranges.length;
  const vertices=new Float32Array(nv*6), indices=new Uint32Array((nx-1)*(ny-1)*6*ranges.length);
  let v=0,j=0;
  for(let k=0;k<ranges.length;k++){
    for(let b=0;b<ny;b++){
      const t=b/(ny-1);
      for(let a=0;a<nx;a++){
        let x=mix(-.24,1.24,a/(nx-1));
        x+=(b?rand()-.5:0)*.00135;
        const h=surface(x,t,k), z=levels[k]+.128*t;
        const offset=v*6;
        vertices.set([x,h,z,0,t,k],offset);
        if(a>0&&b>0) {
          indices[j++]=v-nx-1;indices[j++]=v-1;indices[j++]=v;
          indices[j++]=v-nx-1;indices[j++]=v;indices[j++]=v-nx;
        }
        v++;
      }
    }
  }
  for(let i=0;i<nv;i++){
    const l=6*(i-(i%nx>0?1:0)),r=6*(i+(i%nx<nx-1?1:0)),p=i*6;
    const slope=(vertices[r+1]-vertices[l+1])/(vertices[r]-vertices[l]);
    vertices[p+3]=clamp(.16+.62*Math.tanh(slope*.44)+n(vertices[p]*52,vertices[p+4]*9.+vertices[p+5])*.68,-1,1.3);
  }
  const landVAO=bind(vertices);
  const idx=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  const extras=[];
  for(let i=0;i<1450;i++) extras.push(rand()*1.24-.12,rand()*.74,0,0,rand(),-2);
  for(let i=0;i<1250;i++) extras.push(rand()*1.26-.13,rand()*.61+.286,rand()*.883+.08,0,rand(),-1);
  const pointVAO=bind(new Float32Array(extras));
  renderScene=()=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.bindVertexArray(null);
    sky();gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    gl.bindVertexArray(landVAO);land();gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE);dots();gl.drawArrays(gl.POINTS,0,nv);
    gl.bindVertexArray(pointVAO);gl.drawArrays(gl.POINTS,0,extras.length/6);
    gl.depthMask(true);
  };
  return true;
}
function wake(){
  awake=true;
  if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(draw);
}
function draw(now){
  frame=0;if(!visible||document.hidden)return;
  const elapsed=last?now-last:16.7;
  if(!awake && elapsed<1000/(mobile?30:45)-1){frame=requestAnimationFrame(draw);return}
  const dt=Math.min(elapsed*.001,.08);last=now;
  if(!paused)time+=dt;
  const idle=!paused&&focused===-1&&!drag;
  const tx=focused>=0&&!drag?yaw:dragX+(idle?hoverX*.027+Math.sin(time*.167)*.009:0);
  const ty=focused>=0&&!drag?pitch:dragY+(idle?hoverY*.025+Math.cos(time*.212)*.005:0);
  const amt=(motion.matches||paused)?1:1-Math.exp(-dt*(drag?15:5.6));
  yaw=mix(yaw,hasGL?tx:0,amt);pitch=mix(pitch,hasGL?ty:0,amt);
  if(hasGL)renderScene();mapLinks();
  awake=false;
  if(hasGL&&(!paused||Math.abs(yaw-tx)+Math.abs(pitch-ty)>.00005))frame=requestAnimationFrame(draw);
}
function update(){
  viewport.classList.toggle('paused',paused||!hasGL);
  pause.setAttribute('aria-label',paused?'播放动画':'暂停动画');
  pause.title=paused?'播放动画':'暂停动画';
  pause.setAttribute('aria-pressed',String(paused));
  wake();
}
function fallback(){
  hasGL=false;viewport.classList.add('no-3d');
  yaw=pitch=dragX=dragY=0;update();
}
function setup(){
  size();
  try{ hasGL=initGL(); }catch(err){ console.warn('Landscape:',err.message);hasGL=false; }
  if(!hasGL){fallback();return}
  viewport.classList.remove('no-3d');
  renderScene();canvas.classList.add('ready');update();
}
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();fallback()});
canvas.addEventListener('webglcontextrestored',setup);
pause.addEventListener('click',()=>{
  paused=!paused;
  if(paused){ dragX=yaw;dragY=pitch;hoverX=hoverY=0; }
  update();
  try{localStorage.setItem('lee-animation',paused?'off':'on')}catch{}
});
function reset(){dragX=dragY=hoverX=hoverY=0;restore.hidden=true;wake()}
restore.addEventListener('click',reset);
motion.addEventListener('change',()=>{paused=motion.matches;update()});
viewport.addEventListener('pointermove',e=>{
  if(drag){
    if(drag.id!==e.pointerId)return;
    dragX=clamp(drag.yaw+(e.clientX-drag.x)/width*.56,-.19,.19);
    dragY=clamp(drag.pitch-(e.clientY-drag.y)/height*.36,-.125,.125);
    restore.hidden=Math.abs(dragX)+Math.abs(dragY)<.006;wake();
  }else if(e.pointerType==='mouse'){
    hoverX=2*e.clientX/width-1;hoverY=2*e.clientY/height-1;
  }
});
viewport.addEventListener('pointerleave',()=>{hoverX=hoverY=0});
canvas.addEventListener('pointerdown',e=>{
  if(!hasGL||e.button!==0||!e.isPrimary)return;
  canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:dragX,pitch:dragY};canvas.classList.add('grabbing');
});
canvas.addEventListener('lostpointercapture',()=>{drag=null;canvas.classList.remove('grabbing')});
pins.forEach((pin,i)=>{
  const focus=on=>{
    focused=on?i:-1;
    pins.forEach((p,j)=>p.classList.toggle('selected',j===focused));
    document.querySelector('.paths').dataset.highlight=String(focused);
    wake();
  };
  pin.addEventListener('pointerenter',()=>focus(true));pin.addEventListener('pointerleave',()=>focus(false));
  pin.addEventListener('focus',()=>focus(true));pin.addEventListener('blur',()=>focus(false));
});
new ResizeObserver(size).observe(viewport);
new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){last=0;wake()}}).observe(viewport);
document.addEventListener('visibilitychange',()=>{last=0;wake()});
document.addEventListener('lee-theme',wake);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!restore.hidden)reset()});
setup();
})();
