/* Castle Chess: the board, the battle scenes and the turns. Rules live in chess-rules.js, models in chess-statues.js. */
{
const T=THREE,R=ChessRules,S=Statues,$=i=>document.getElementById(i),V=(x,y,z)=>new T.Vector3(x,y,z);
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,TAU=Math.PI*2;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),io=t=>t<.5?2*t*t:1-(2-2*t)**2/2,out=t=>1-(1-t)**3,inn=t=>t*t*t,lin=t=>t;
const NAME={p:'pawn',r:'rook',n:'knight',b:'bishop',q:'queen',k:'king'};
const RULE={k:'One step, any way. Lose him and you lose the game.',q:'Slides any way, as far as she likes.',r:'Slides in straight lines.',b:'Slides corner to corner.',n:'Jumps in an L shape. Nothing blocks it.',p:'Walks one step, or two on its first move. Strikes on the red squares. Cross the board to become a queen.'};
const CH=' pnbrqk',letter=p=>p>0?CH[p].toUpperCase():CH[-p],kind=p=>CH[Math.abs(p)];

/* ---------- saved progress (this device only) ---------- */
const KEY='castle-chess-v1';let save={mute:false,foe:'easy',side:1,game:null};
try{Object.assign(save,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save))}catch(e){}};

/* ---------- sound: all made on the fly ---------- */
let ac;const wake=()=>{if(save.mute)return;try{ac=ac||new(window.AudioContext||webkitAudioContext)();if(ac.state!=='running')ac.resume().catch(()=>{})}catch(e){}};
function tone(f,to,d,type='triangle',v=.16,at=0){if(save.mute||!ac)return;const t=ac.currentTime+at,o=ac.createOscillator(),a=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d);a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(a).connect(ac.destination);o.start(t);o.stop(t+d)}
function hiss(d,v,cut=1400,at=0,flat){if(save.mute||!ac)return;const n=ac.sampleRate*d|0,b=ac.createBuffer(1,n,ac.sampleRate),x=b.getChannelData(0);for(let i=0;i<n;i++)x[i]=(Math.random()*2-1)*(flat?Math.sin(i/n*Math.PI):(1-i/n)**2);
 const s=ac.createBufferSource(),f=ac.createBiquadFilter(),a=ac.createGain();s.buffer=b;f.type='lowpass';f.frequency.value=cut;a.gain.value=v;s.connect(f).connect(a).connect(ac.destination);s.start(ac.currentTime+at)}
const snd={pick(){hiss(.08,.3,1800);tone(190,150,.1,'sine',.15)},slide(d){hiss(d,.5,360,0,true)},thud(){hiss(.16,.7,420);tone(95,42,.2,'sine',.4)},
 swish(){hiss(.24,.35,3400,0,true)},clang(){for(const f of[820,1270,1930,2750])tone(f,f*.985,.5,'square',.028);hiss(.05,.5,6000)},
 smash(){hiss(.9,1,1500);hiss(.25,.8,5000);tone(120,30,.5,'sine',.55);for(let i=0;i<9;i++)hiss(.07,.35*Math.random()+.1,1200+Math.random()*2400,.18+Math.random()*.8)},
 hoof(at){hiss(.06,.5,900,at);tone(170,80,.07,'sine',.25,at)},bolt(){hiss(1.1,1,2600);tone(1800,60,.35,'sawtooth',.12);tone(60,28,.9,'sine',.5)},hum(){tone(180,540,.7,'sine',.12);tone(270,812,.7,'triangle',.06)},
 bad(){tone(240,120,.4,'triangle',.18);tone(180,90,.5,'triangle',.14,.12)},win(){[262,330,392,523].forEach((f,i)=>{tone(f,f,.55,'sawtooth',.05,i*.16);tone(f*1.5,f*1.5,.55,'triangle',.08,i*.16)});tone(659,659,1,'sawtooth',.05,.64);tone(784,784,1,'triangle',.1,.64)}};

/* ---------- scene ---------- */
const cv=$('c'),ren=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
ren.shadowMap.enabled=true;ren.shadowMap.autoUpdate=false;ren.shadowMap.type=T.PCFShadowMap;ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=1.12;
const scene=new T.Scene();scene.background=new T.Color('#0d0b10');scene.fog=new T.Fog('#0d0b10',16,44);
const cam=new T.PerspectiveCamera(35,1,.1,80);
scene.add(new T.HemisphereLight('#a9b8dc','#6a4630',1.3));
const moon=new T.DirectionalLight('#dfe6ff',2.7);moon.position.set(-6,11,5);moon.castShadow=true;moon.shadow.mapSize.set(1024,1024);Object.assign(moon.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:1,far:26});moon.shadow.bias=-.0006;moon.shadow.normalBias=.025;scene.add(moon);
const warm=[[7,3.4,-4],[-7,3.2,-7]].map(p=>{const l=new T.PointLight('#ff9540',75,24,1.7);l.position.set(...p);scene.add(l);return l});
// magic light borrows one of the torches, so the phone never has an extra lamp to work out
const spark={intensity:0,position:V(0,0,0)},torch=warm[1].position.clone(),warmC=warm[1].color.clone(),coldC=new T.Color('#bcd4ff');
const flames=S.hall(scene);
for(const[x,z,r]of[[-6.6,-7.4,.5],[6.8,-7.8,.4],[0,-9.4,.45]]){const m=new T.Mesh(new T.PlaneGeometry(2.6,6).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:S.glass,transparent:true,opacity:.2,blending:T.AdditiveBlending,depthWrite:false}));m.position.set(x,-.49,z);m.rotation.y=r;scene.add(m)}

/* ---------- board ---------- */
const N=8;let boardG=null,view=1;const lightM=S.marble('#cbb994','#e6d9b8','#6d5735'),darkM=S.marble('#27424a','#3d6069','#a9c4c0');
const mL=new T.MeshPhongMaterial({map:lightM,shininess:60,specular:'#33302a'}),mD=new T.MeshPhongMaterial({map:darkM,shininess:70,specular:'#3a4248'}),mF=new T.MeshLambertMaterial({color:'#4a3527'}),mG=new T.MeshPhongMaterial({color:'#b98a35',shininess:50,specular:'#6a5020'});
const px=i=>(i%N-(N-1)/2)*view,pz=i=>((N-1)/2-(i/N|0))*view,pos=i=>V(px(i),0,pz(i));
function buildBoard(n){boardG=new T.Group();
 for(const dark of[0,1]){const p=[],uv=[],nn=[];for(let i=0;i<n*n;i++){if(((i%n)+(i/n|0)+1)%2!==dark)continue;const x=px(i),z=pz(i),h=.488,u=Math.random()*.75,v=Math.random()*.75;
   for(const[a,b]of[[-1,1],[1,1],[1,-1],[-1,1],[1,-1],[-1,-1]]){p.push(x+a*h,0,z+b*h);uv.push(u+(a+1)*.125,v+(b+1)*.125);nn.push(0,1,0)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('normal',new T.Float32BufferAttribute(nn,3));const m=new T.Mesh(g,dark?mD:mL);m.receiveShadow=true;boardG.add(m)}
 const slab=(w,h,y,m)=>{const b=new T.Mesh(new T.BoxGeometry(w,h,w),m);b.position.y=y-h/2;b.receiveShadow=true;b.castShadow=true;boardG.add(b)};
 slab(n+.02,.1,-.006,mG);slab(n+.7,.24,-.02,mF);slab(n+.86,.05,-.09,mG);slab(n+1.7,.3,-.24,mF);scene.add(boardG)}

/* ---------- squares that light up ---------- */
const sqTex=(fn)=>{const c=document.createElement('canvas');c.width=c.height=128;fn(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t};
const rr=(g,p,r)=>{g.beginPath();g.moveTo(p+r,p);g.arcTo(128-p,p,128-p,128-p,r);g.arcTo(128-p,128-p,p,128-p,r);g.arcTo(p,128-p,p,p,r);g.arcTo(p,p,128-p,p,r);g.closePath()};
const plain=sqTex(g=>{rr(g,7,12);g.fillStyle='#ffffffb0';g.fill();g.lineWidth=7;g.strokeStyle='#fff';g.stroke()}),target=sqTex(g=>{rr(g,7,12);g.fillStyle='#ffffffd0';g.fill();g.lineWidth=12;g.strokeStyle='#fff';g.stroke()});
const lit=[],spots=new T.Group();scene.add(spots);const flatG=new T.PlaneGeometry(.95,.95).rotateX(-Math.PI/2),hoopG=new T.TorusGeometry(.46,.028,8,40).rotateX(Math.PI/2);
function light(i,color,hit){const m=new T.Mesh(flatG,new T.MeshBasicMaterial({map:hit?target:plain,color,transparent:true,opacity:.8,depthWrite:false,toneMapped:false}));m.position.copy(pos(i)).setY(.012);spots.add(m);lit.push(m);
 if(hit){const h=new T.Mesh(hoopG,new T.MeshBasicMaterial({color,toneMapped:false}));h.position.copy(pos(i)).setY(.3);h.userData.hoop=1;spots.add(h);lit.push(h)}}
const dark=()=>{for(const m of lit){m.material.dispose();spots.remove(m)}lit.length=0};

/* ---------- tweens ---------- */
let spd=1,slow=1;const tws=new Set();
const tw=(d,f,e=io)=>new Promise(r=>{f(0);tws.add({t:0,d:Math.max(d,.001),f,e,r})}),wait=d=>tw(d,()=>{});
/* ---------- camera ---------- */
const base={p:V(0,10,10),l:V(0,0,0),f:35,o:0};let shake=0,W=1,H=1,menuOn=true;
const camTo=(to,d,e=io)=>{const a={p:base.p.clone(),l:base.l.clone(),f:base.f,o:base.o};return tw(d,k=>{base.p.lerpVectors(a.p,to.p,k);base.l.lerpVectors(a.l,to.l,k);base.f=a.f+(to.f-a.f)*k;base.o=a.o+((to.o||0)-a.o)*k},e)};
function setCam(b){cam.fov=b.f;cam.aspect=W/H;cam.position.copy(b.p);cam.lookAt(b.l);if(b.o)cam.setViewOffset(W,H,0,b.o*H,W,H);else cam.clearViewOffset();cam.updateProjectionMatrix();cam.updateMatrixWorld()}
/* closest view from which the whole board shows between the top bar and the buttons */
function playView(){const tall=W/H<.8,short=H<520,el=(tall?62:52)*Math.PI/180,top=short?.03:104/H,bot=short?.02:176/H,ex=N/2+.12,pts=[];for(const x of[-ex,ex])pts.push(V(x,0,ex),V(x,0,-ex),V(x*.9,1.45,-N/2+.5));
 const b={p:V(0,0,0),l:V(0,0,0),f:tall?34:32,o:0};for(let d=N;d<60;d+=.15){b.p.set(0,Math.sin(el)*d,Math.cos(el)*d);setCam(b);let x=0,lo=9,hi=-9;for(const q of pts){const v=q.clone().project(cam);x=Math.max(x,Math.abs(v.x));lo=Math.min(lo,v.y);hi=Math.max(hi,v.y)}
  if(x<=.985&&(hi-lo)/2<=1-top-bot){b.o=clamp(((1-top)+bot)/2-(((hi+lo)/2+1)/2),-.3,.3);break}}
 setCam(base);return b}
function menuView(){const tall=W/H<.8;return{p:tall?V(2.5,1.75,7.6):V(3.4,1.6,6.6),l:tall?V(.1,1.05,0):V(0,1,0),f:tall?48:38,o:tall?.2:.22}}
function size(){W=innerWidth;H=innerHeight;if(!W||!H)return;ren.setPixelRatio(Math.min(devicePixelRatio||1,ratio));ren.setSize(W,H,false);dirty=2;if(!busy){Object.assign(base,menuOn?menuView():playView())}}

/* ---------- pieces ---------- */
let st=new Map(),G=R.start(),busy=false;
const facing=c=>(c==='w')===(view===1)?Math.PI-.55:.22;
function put(i,ch){const p=S.make(ch);p.position.copy(pos(i));p.rotation.y=facing(p.userData.c);scene.add(p);st.set(i,p);return p}
function sync(){for(const p of st.values())scene.remove(p);st.clear();G.b.forEach((c,i)=>c&&put(i,letter(c)))}
const turn=(p,a,d)=>{const s=p.rotation.y;let k=(a-s)%TAU;if(k>Math.PI)k-=TAU;if(k<-Math.PI)k+=TAU;return tw(d,t=>p.rotation.y=s+k*t)};
const slideTo=(p,to,d,e=io,hop=0)=>{const a=p.position.clone();return tw(d,k=>{p.position.lerpVectors(a,to,k);p.position.y=Math.sin(Math.min(k,1)*Math.PI)*hop},e)};

/* ---------- broken stone and dust ---------- */
const bits=[],puffs=[];let moving=false;// true only while stone is still flying
const chips=new T.InstancedMesh(new T.IcosahedronGeometry(.05,0),new T.MeshLambertMaterial({flatShading:true}),160);chips.frustumCulled=false;chips.count=0;chips.setColorAt(0,new T.Color('#fff'));scene.add(chips);
const chipC={w:new T.Color('#cdbb95'),r:new T.Color('#c0a08a')};
function dust(p,n,col='#c9b99a',sp=1.4,sz=.7){for(let i=0;i<n;i++){const s=new T.Sprite(new T.SpriteMaterial({map:S.puff,color:col,transparent:true,opacity:.5,depthWrite:false}));const a=Math.random()*TAU,v=sp*(.3+Math.random());s.position.copy(p).add(V((Math.random()-.5)*.4,Math.random()*.5,(Math.random()-.5)*.4));s.userData={v:V(Math.cos(a)*v,.3+Math.random()*.8,Math.sin(a)*v),t:0,d:.7+Math.random()*.9,s:sz*(.6+Math.random())};scene.add(s);puffs.push(s)}}
function burst(p,dir,power,o={}){const list=S.shards(p),c=p.userData.c,at=p.position;
 for(let i=0;i<30;i++){const m=new T.Object3D();m.userData.chip=chipC[c];m.scale.set(.4+Math.random()*1.1,.4+Math.random(),.4+Math.random()*1.1);m.position.copy(at).add(V((Math.random()-.5)*.4,.2+Math.random()*p.userData.h*.75,(Math.random()-.5)*.4));m.userData.r=.04;list.push(m)}
 if(p.crown){const m=p.crown;p.updateMatrixWorld(true);scene.attach(m);m.userData.r=.02;m.userData.crown=1;list.push(m)}
 for(const m of list){const h=m.position.y,away=m.position.clone().sub(at).setY(0);m.userData.v=dir.clone().multiplyScalar(power*(.35+Math.random()*.9)*(.5+h*.6)).add(away.multiplyScalar(1.6+Math.random()*3)).add(V((Math.random()-.5)*1.4,(o.up??1.6)*(.3+Math.random()*1.2),(Math.random()-.5)*1.4));
  if(m.userData.crown)m.userData.v.set(dir.x*.5+.5,3.4,dir.z*.5+.5);m.userData.w=V((Math.random()-.5)*11,(Math.random()-.5)*11,(Math.random()-.5)*11);m.userData.t=0;m.userData.s=m.scale.clone();if(!m.userData.chip&&m.parent!==scene)scene.add(m);bits.push(m)}moving=true;
 scene.remove(p);dust(at,9);while(bits.length>120)drop(0)}
const drop=i=>{const m=bits.splice(i,1)[0];scene.remove(m);moving=true};
const sweep=()=>{while(bits.length)drop(0);for(const s of puffs)scene.remove(s);puffs.length=0};
function physics(dt){moving=puffs.length>0;for(let i=bits.length-1;i>=0;i--){const m=bits[i],u=m.userData;if(u.rest&&(!u.on||u.crown))continue;moving=true;u.t+=dt;if(!u.rest){u.v.y-=9.5*dt;m.position.addScaledVector(u.v,dt);m.rotation.x+=u.w.x*dt;m.rotation.y+=u.w.y*dt;m.rotation.z+=u.w.z*dt;
   const e=N/2+.35,on=Math.abs(m.position.x)<e&&Math.abs(m.position.z)<e,s=N/2+.85,mid=Math.abs(m.position.x)<s&&Math.abs(m.position.z)<s,g=(on?0:mid?-.24:-.5)+u.r;
   if(m.position.y<g){m.position.y=g;if(u.v.y<-1.2&&Math.random()<.25)hiss(.05,.12,1500+Math.random()*1500);u.v.y*=-.32;u.v.x*=.62;u.v.z*=.62;u.w.multiplyScalar(.5);if(u.v.lengthSq()<.06){u.rest=1;u.on=on}}
   const w=13.5;if(Math.abs(m.position.x)>w||Math.abs(m.position.z)>w){m.position.x=clamp(m.position.x,-w,w);m.position.z=clamp(m.position.z,-w,w);u.v.x*=-.3;u.v.z*=-.3}
   if(u.crown){m.rotation.x*=1-dt*5;m.rotation.z*=1-dt*5}}
  else if(u.on&&!u.crown&&u.t>1.5){const k=1-(u.t-1.5)/.5;if(k<=0){drop(i);continue}m.scale.copy(u.s).multiplyScalar(k)}
  if(u.t>4)u.rest=1}
 let n=0;for(const m of bits)if(m.userData.chip&&n<160){m.updateMatrix();chips.setMatrixAt(n,m.matrix);chips.setColorAt(n++,m.userData.chip)}chips.count=n;chips.instanceMatrix.needsUpdate=chips.instanceColor.needsUpdate=true;
 for(let i=puffs.length-1;i>=0;i--){const s=puffs[i],u=s.userData;u.t+=dt;const k=u.t/u.d;if(k>=1){scene.remove(s);s.material.dispose();puffs.splice(i,1);continue}s.position.addScaledVector(u.v,dt);u.v.multiplyScalar(1-2.2*dt);s.scale.setScalar(u.s*(.6+k*1.7));s.material.opacity=.42*(1-k)**1.5}}
const flash=(a=.5,d=.25)=>{if(!calm)tw(d,k=>$('flash').style.opacity=a*(1-k),lin)};
function hit(v,dir,pow,o){snd.smash();burst(v,dir,pow,o);flash(o&&o.flash||.35);shake=calm?0:.16;slow=.22;tw(.09,()=>{},lin).then(()=>slow=1)}

/* ---------- battle scenes: one for each kind of attacker, about 4 seconds ---------- */
const film=on=>{document.body.classList.toggle('film',on);if(!on)spd=1};
const filmFov=()=>clamp(2*Math.atan(Math.tan(17*Math.PI/180)/(W/H))*180/Math.PI,34,62);
let hidden=[];
function filmView(at,dir,back,side,y,look,mid=.55){const l=at.clone().add(V(0,look,0)).addScaledVector(dir,-mid),best=[1,-1].map(s=>{const p=l.clone().addScaledVector(dir,-back).add(V(-dir.z*s*side,0,dir.x*s*side));p.y=y;return{p,s,n:0}});
 const near=(q,p)=>{const a=V(q.x,.6,q.z),d=l.clone().sub(p),t=clamp(a.clone().sub(p).dot(d)/d.lengthSq(),0,1);return a.distanceTo(p.clone().addScaledVector(d,t))};
 for(const v of best){for(const q of st.values())if(near(q.position,v.p)<.8)v.n++;v.n-=v.p.z>l.z?.5:0}best.sort((a,z)=>a.n-z.n);return{p:best[0].p,l,f:filmFov(),near}}
/* on a crowded board, statues standing between the camera and the fight step out of the picture */
function clearView(v,keep){const d=v.l.clone().sub(v.p).setY(0),far=d.length();d.normalize();const front=q=>q.position.clone().sub(v.p).setY(0).dot(d)<far-.75;for(const q of st.values())if(!keep.includes(q)&&(v.near(q.position,v.p)<.75||front(q))){q.visible=false;hidden.push(q)}}
const showAll=()=>{hidden.forEach(q=>q.visible=true);hidden=[]};

const ATTACK={
 async p(A,v,dir){const a=A.arm;await tw(.32,k=>{a.rotation.x=1.45*k;a.position.z=.01-.22*k;A.inner.rotation.y=-.35*k},out);
  for(const last of[0,1]){snd.swish();await tw(.13,k=>{a.position.z=-.21+.62*k;A.inner.position.z=.22*k},inn);if(last){hit(v,dir,2.6);break}snd.clang();shake=.05;v.inner.rotation.x=-.16;dust(v.position.clone().setY(.8),3);await tw(.26,k=>{a.position.z=.41-.62*k;A.inner.position.z=.22*(1-k);v.inner.rotation.x=-.16+.1*k},out)}},
 async n(A,v,dir){const a=A.arm,s=A.position.clone();snd.pick();await tw(.42,k=>{A.inner.rotation.x=-.5*Math.sin(k*Math.PI);A.inner.position.y=.16*Math.sin(k*Math.PI);a.rotation.x=1.42*k});
  for(let i=0;i<4;i++)snd.hoof(i*.09);const e=v.position.clone().addScaledVector(dir,-.62);await tw(.34,k=>{A.position.lerpVectors(s,e,k);A.inner.position.y=.13*Math.abs(Math.sin(k*9));A.inner.rotation.x=.1*Math.sin(k*18)},inn);snd.clang();hit(v,dir,5.2,{up:2.4});
  await tw(.3,k=>{A.position.lerpVectors(e,v.position,k);A.inner.position.y=.1*Math.sin(k*Math.PI);A.inner.rotation.x=0},out)},
 async b(A,v,dir){const a=A.arm,o=v.position.clone();await tw(.35,k=>{a.position.y=.77+.2*k;a.rotation.x=-.2*k;A.inner.position.y=.05*k},out);
  snd.hum();const col=new T.Mesh(new T.CylinderGeometry(.42,.42,9,24,1,true),new T.MeshBasicMaterial({color:'#bfe0ff',transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));col.position.copy(o).setY(4.5);scene.add(col);spark.position.copy(o).setY(2);
  await tw(.7,k=>{v.position.y=.32*k;v.rotation.y+=.05*k;col.material.opacity=.28*k;col.scale.set(1.2-.5*k,1,1.2-.5*k);spark.intensity=26*k});
  const pts=[];for(let i=0;i<13;i++)pts.push(V(o.x+(i>11?0:(Math.random()-.5)*.8),9-i*.7,o.z+(i>11?0:(Math.random()-.5)*.8)));const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts,false,'catmullrom',0),60,.045,5),z=new T.Mesh(g,new T.MeshBasicMaterial({color:'#f4faff',toneMapped:false}));scene.add(z);
  a.position.y=.7;a.rotation.x=.15;A.inner.position.y=0;snd.bolt();spark.intensity=160;hit(v,V(0,0,0),0,{up:3.4,flash:.85});tw(.32,k=>{z.visible=Math.random()<.75;spark.intensity=160*(1-k);col.material.opacity=.4*(1-k)},lin).then(()=>{scene.remove(z,col);g.dispose()})},
 async r(A,v,dir){const s=A.position.clone(),u=v.position.clone();snd.slide(.5);await tw(.5,k=>{A.position.lerpVectors(s,u,k*.92);A.position.y=1.5*out(k);A.inner.rotation.x=-.12*Math.sin(k*Math.PI);A.inner.rotation.z=.04*Math.sin(k*40)},io);
  await tw(.24,k=>{A.inner.rotation.z=.035*Math.sin(k*30)},lin);snd.swish();const p=A.position.clone();let done=false;await tw(.2,k=>{A.position.lerpVectors(p,u,k);A.position.y=1.5*(1-k);if(!done&&k>.45){v.scale.set(1+.5*(k-.45),1-1.1*(k-.45),1+.5*(k-.45))}if(!done&&k>.8){done=true;hit(v,V(0,0,0),0,{up:1.1,n:26})}},inn);
  snd.thud();shake=calm?0:.3;dust(u,12,'#c9b99a',3.2,.9);await tw(.22,k=>{A.scale.set(1+.1*Math.sin(k*Math.PI),1-.12*Math.sin(k*Math.PI),1+.1*Math.sin(k*Math.PI))})},
 async q(A,v,dir){const a=A.arm,s=A.position.clone(),e=v.position.clone().addScaledVector(dir,-.5);await tw(.28,k=>{a.rotation.x=1.35*k;a.rotation.y=-.9*k;A.inner.rotation.y=-.7*k},out);snd.swish();setTimeout(snd.swish,190);
  let c=0;await tw(.62,k=>{A.inner.rotation.y=-.7+k*TAU*2;A.position.lerpVectors(s,e,k);A.inner.position.y=.14*Math.sin(k*Math.PI);if(k>.35+c*.2&&c<3){c++;snd.clang();v.inner.rotation.z=(c%2?1:-1)*.13;dust(A.position.clone().setY(.15),4,'#c9b99a',2,.5)}},inn);
  hit(v,V(-dir.z,0,dir.x).multiplyScalar(.7).add(dir),3.6,{n:36});await tw(.45,k=>{A.inner.rotation.y=-.7+TAU*2+.7*k},out);A.inner.rotation.y=0},
 async k(A,v,dir){const a=A.arm;await tw(.55,k=>{a.rotation.x=-1.1*k;a.position.y=.86+.12*k;A.inner.rotation.x=-.14*k;A.inner.position.y=.1*k},out);await wait(.14);snd.swish();
  await tw(.15,k=>{a.rotation.x=-1.1+2.75*k;A.inner.rotation.x=-.14+.36*k;A.inner.position.y=.1*(1-k);A.inner.position.z=.22*k},inn);snd.clang();
  // the statue splits for a moment before it falls
  const cut=new T.Mesh(new T.PlaneGeometry(.035,1.5),new T.MeshBasicMaterial({color:'#fff6d8',side:T.DoubleSide,toneMapped:false}));cut.position.copy(v.position).setY(.8).addScaledVector(dir,-.3);cut.rotation.y=Math.atan2(-dir.x,-dir.z);scene.add(cut);await tw(.2,k=>{cut.scale.y=k;v.inner.rotation.z=.03*Math.sin(k*30)},lin);scene.remove(cut);hit(v,V(-dir.z,0,dir.x),1.5,{up:1.8})}};

async function duel(f,t,q=t){const A=st.get(f),v=st.get(q),land=pos(t),a=A.position.clone(),e=v.position.clone(),dir=e.clone().sub(a).setY(0),far=dir.length();dir.normalize();A.detail(true);v.detail(true);const ang=Math.atan2(dir.x,dir.z),k=A.userData.t,tall=W/H<.8;
 film(true);const gap=k==='b'?1.6:k==='n'?1.6:1.05,long=gap>1.2?.9:0,w=filmView(e,dir,(tall?1.75:1.2)+long*1.3,(tall?3.2:3.6)+long*.4+(k==='r')*.7,1.5+long*.2,k==='b'?.95:k==='r'?1.15:.8,gap*.5);clearView(w,[A,v]);
 const stand=e.clone().addScaledVector(dir,-gap),walk=k==='n'?far>0:far>gap+.05;
 if(walk){if(k!=='n')snd.slide(.65)}
 await Promise.all([calm?wait(.5):camTo(w,.7),turn(A,ang,.3),turn(v,ang+Math.PI,.5),walk?slideTo(A,stand,.7,io,k==='n'?.7:0):wait(.6)]);
 if(!calm)camTo({p:w.p.clone().lerp(w.l,.12),l:w.l,f:w.f},1.6,lin);
 st.delete(q);await ATTACK[k](A,v,dir);await wait(.55);
 const r0=A.arm.rotation.clone(),p0=A.arm.position.clone(),h=V(...A.home),i0=A.inner.position.clone(),ir=A.inner.rotation.clone();snd.slide(.4);
 await Promise.all([slideTo(A,land,.42),tw(.42,q=>{A.arm.rotation.set(r0.x*(1-q),r0.y*(1-q),0);A.arm.position.lerpVectors(p0,h,q);A.inner.position.copy(i0).multiplyScalar(1-q);A.inner.rotation.set(ir.x*(1-q),ir.y*(1-q),ir.z*(1-q))})]);
 snd.thud();shake=calm?0:.05;dust(land.clone(),5,'#c9b99a',1,.5);A.scale.set(1,1,1);await wait(.22);
 st.delete(f);st.set(t,A);turn(A,facing(A.userData.c),.4);showAll();if(!calm)await camTo(playView(),.55);A.detail(false);film(false);while(bits.length>30)drop(0)}

async function kingFalls(i){const v=st.get(i);v.detail(true);const e=v.position.clone(),dir=V(Math.sin(v.rotation.y),0,Math.cos(v.rotation.y)).negate();film(true);const w=filmView(e,dir,3.1,1.2,1.25,.8);w.l.copy(e).setY(.85);clearView(w,[v]);
 await (calm?wait(.4):camTo(w,.7));if(!calm)camTo({p:w.p.clone().lerp(w.l,.22),l:w.l,f:w.f},2.4,lin);const a=v.arm;
 await tw(.8,k=>{v.inner.rotation.z=.035*Math.sin(k*38);a.rotation.x=1.5*k*k;if(Math.random()<.18)dust(e.clone().setY(1),1,'#c9b99a',.6,.4)},lin);snd.clang();await tw(.35,k=>{v.inner.rotation.x=.3*k;v.position.y=-.02},inn);
 st.delete(i);hit(v,dir.negate(),1,{n:40,up:1.4});await wait(1.35);showAll();if(!calm)await camTo(playView(),.6);film(false)}

/* ---------- the computer thinks in the background, so the picture never freezes ---------- */
let brain=null,asked=0;const waiting=new Map();
try{brain=new Worker('castle-chess/chess-rules.js');brain.onmessage=e=>{const f=waiting.get(e.data.id);waiting.delete(e.data.id);f&&f(e.data.m)};brain.onerror=e=>{e.preventDefault?.();brain=null;for(const[,f]of waiting)f(null);waiting.clear()}}catch(e){brain=null}
async function think(level){const g=R.copy(G);let m=null;if(brain)m=await new Promise(f=>{const id=++asked;waiting.set(id,f);brain.postMessage({id,g,level,seen});setTimeout(()=>{if(waiting.delete(id)){brain=null;f(null)}},5000)});return m||(await new Promise(f=>setTimeout(f,30)),R.think(g,level,seen))}

/* ---------- a game of chess ---------- */
/* log holds every move, so undo and "continue" rebuild the game from the start. seen = keys of earlier positions */
let foe='easy',side=1,log=[],seen=[],moves=[],sel=null,over=true,run=0,ending='';
const solo=()=>foe!=='friend',mine=()=>!solo()||G.w===side,NM={1:'Ivory','-1':'Red'};
const say=(t,bad)=>{$('say').textContent=t;$('say').className=bad?'bad':''};
const keep=()=>{save.game=over||!log.length?null:{foe,side,log:log.map(m=>[m.f,m.t,m.q||0])};store()};
const find=(f,t,q)=>R.legal(G).find(m=>m.f===f&&m.t===t&&(m.q||0)===(q||0));
function record(m){seen.push(R.key(G));log.push(m);R.make(G,m)}
function status(){const ck=R.check(G,G.w);$('where').innerHTML=(over?'Game over':solo()?mine()?'Your turn':'Thinking…':NM[G.w]+"'s turn")+`<small>${solo()?{easy:'Easy',medium:'Medium',hard:'Hard'}[foe]+' computer':'Two players'}</small>`;
 if(over)return;const who=solo()?G.w===side?'Your king':'The '+NM[G.w].toLowerCase()+' king':NM[G.w]+"'s king";
 say(ck?`${who} is in check!`+(mine()?' Get him safe.':''):mine()?log.length<2?'Tap a piece to see where it can go.':'':'',ck&&mine())}
function buttons(){$('undo').hidden=$('hint').hidden=over;$('undo').disabled=busy||log.length<(solo()&&side<0?2:1);$('hint').disabled=busy;$('fresh').hidden=!over;$('t2').hidden=over;trays()}
/* faces of the pieces each side has lost */
function trays(){const lost=w=>{const n=[0,8,2,2,2,1,0];for(const p of G.b)if(p*w>0)n[p*w]--;return[5,4,3,2,1].flatMap(k=>Array(Math.max(0,n[k])).fill(k*w))},bottom=solo()?side:1;
 for(const[id,w]of[['t1',bottom],['t2',-bottom]]){const l=lost(w);$(id).innerHTML=l.map(p=>`<img src="${face[letter(p)]}" alt="">`).join('');$(id).setAttribute('aria-label',l.length?`${NM[w]} has lost: ${l.map(p=>NAME[kind(p)]).join(', ')}`:'')}}
/* standing marks: the last move in soft gold, a king in check in red */
const rest=()=>{dark();const l=log[log.length-1];if(l&&!over){light(l.f,'#e8b43c');light(l.t,'#e8b43c');lit.forEach(m=>m.userData.dim=.42)}if(!over&&R.check(G,G.w))light(G.b.indexOf(6*G.w),'#ff3a26')};
function begin(f,s,moved){run++;tws.clear();film(false);slow=1;spark.intensity=0;foe=f;side=s;view=solo()?s:1;G=R.start();log=[];seen=[];over=false;busy=false;ending='';sel=null;
 for(const[a,t,q]of moved||[]){const m=find(a,t,q);if(!m)break;record(m)}
 menuOn=false;$('menu').hidden=$('end').hidden=$('promo').hidden=true;$('hud').hidden=false;sweep();showAll();sync();shot();Object.assign(base,playView());rest();status();keep();
 if(!finished()){buttons();if(!mine())reply()}}
function pick(i){const p=st.get(sel);if(p&&sel!==i)tw(.12,k=>p.position.y=.13*(1-k));sel=null;moves=[];rest();if(i==null){status();return}
 const c=G.b[i],n=NAME[kind(c)];snd.pick();dark();
 if(c*G.w>0){sel=i;moves=R.from(G,i);const q=st.get(i);tw(.14,k=>q.position.y=.13*k,out);light(i,'#ffe9a8');[...new Set(moves.map(m=>m.t))].forEach(t=>light(t,'#22e05a',!!G.b[t]||moves.some(m=>m.t===t&&m.ep!==undefined)));
  if(R.check(G,G.w))light(G.b.indexOf(6*G.w),'#ff3a26');
  const cas=moves.some(m=>m.ca);if(moves.length)cas?say('Your king can castle: he slides two squares and the rook hops over.'):status();else say(R.check(G,G.w)?`The ${n} can't help the king right now.`:R.reach(G,i).some(t=>G.b[t]*G.w<=0)&&kind(c)!=='p'?kind(c)==='k'?"The king can't step into danger.":`The ${n} must stay to guard your king.`:`The ${n} is blocked for now.`)}
 else{R.reach(G,i).forEach(t=>light(t,'#ff4a36'));say(`Careful: that ${n} can strike the red squares.`)}}
async function travel(m){const{f,t}=m,A=st.get(f),k=A.userData.t;if(m.x)await duel(f,t,m.ep??t);
 else{const a=A.position.clone().setY(0),e=pos(t),far=a.distanceTo(e),d=clamp(.28+far*.09,.35,.8);k==='n'?setTimeout(()=>snd.hoof(0),d*900):snd.slide(d);const jobs=[slideTo(A,e,d,io,k==='n'?1.1:0)];
  if(m.ca){const r=st.get(m.ca[0]);jobs.push(wait(.25).then(()=>slideTo(r,pos(m.ca[1]),.55,io,1.7)).then(()=>{snd.thud();dust(pos(m.ca[1]),6)}));st.delete(m.ca[0]);st.set(m.ca[1],r)}
  await Promise.all(jobs);A.position.y=0;snd.thud();dust(e,3,'#c9b99a',.8,.4);st.delete(f);st.set(t,A)}
 if(m.q){snd.hum();spark.position.copy(pos(t)).setY(1.4);scene.remove(st.get(t));const q=put(t,letter(m.q*G.w));dust(pos(t),12,'#ffe2a0',1.4,.6);await tw(.6,k=>{q.scale.setScalar(.6+.4*k);q.rotation.y=facing(q.userData.c)+TAU*(1-k);spark.intensity=70*Math.sin(k*Math.PI)},out)}}
async function play(m){const me=run;busy=true;dark();sel=null;moves=[];const p=st.get(m.f);p.position.y=0;$('undo').disabled=$('hint').disabled=true;await travel(m);if(me!==run)return;record(m);keep();rest();status();
 if(await finish(me)||me!==run)return;busy=false;buttons();if(!mine())reply()}
async function reply(){const me=run;busy=true;buttons();$('undo').disabled=true;const[m]=await Promise.all([think(foe),wait(.55)]);if(me!==run||!m)return;await play(find(m.f,m.t,m.q))}
const finished=()=>{const e=R.result(G,seen);if(!e)return false;over=true;ending=e;closing();return true};
async function finish(me){const e=R.result(G,seen);if(!e)return false;over=true;ending=e;keep();dark();if(e==='mate'){say('Checkmate!');await wait(.35);await kingFalls(G.b.indexOf(6*G.w));if(me!==run)return true}closing();return true}
function closing(){busy=false;keep();const won=ending==='mate'?-G.w:0,good=!solo()||won===side;$('endword').textContent=!won?'A draw':solo()?good?'Victory!':'Checkmate':NM[won]+' wins!';
 say(!won?{stalemate:`${NM[G.w]} has no move, but the king is not in check. Nobody wins.`,bare:'Not enough pieces are left to trap a king.',fifty:'Fifty moves each with nothing taken.',repeat:'The same position came up three times.'}[ending]:good?'The king has fallen!':`${NM[won]} wins this time. Play again?`);
 $('end').hidden=false;$('where').innerHTML='';dark();won&&good?snd.win():snd.bad();buttons();
 if(won)for(const p of st.values())if(p.userData.c===(won>0?'w':'r'))setTimeout(()=>tw(.5,k=>p.position.y=.35*Math.abs(Math.sin(k*TAU)),lin),Math.random()*300)}
function takeBack(){if(busy||over||!log.length)return;let n=1;if(solo())n=G.w===side?2:1;if(log.length<n)return;const l=log.slice(0,-n);G=R.start();log=[];seen=[];l.forEach(record);sel=null;moves=[];sweep();sync();snd.pick();rest();status();keep();buttons()}
async function hint(){if(busy||over)return;const me=run;pick(null);busy=true;buttons();say('Let me look…');const m=await think('hint');if(me!==run)return;busy=false;buttons();if(!m)return;pick(m.f);light(m.f,'#ffc933');light(m.t,'#ffc933',true);say(`Try the ${NAME[kind(G.b[m.f])]} to the gold square.`)}
/* a pawn on the far side: let the player choose what it becomes */
const promote=list=>new Promise(r=>{$('promo').hidden=false;$('choices').innerHTML=list.map((m,i)=>`<button data-i="${i}"><img src="${face[letter(m.q*G.w)]}" alt="">${NAME[CH[m.q]]}</button>`).join('');$('choices').onclick=e=>{const x=e.target.closest('button');if(x){$('promo').hidden=true;r(list[x.dataset.i])}}});
async function go(t){const l=moves.filter(m=>m.t===t),me=run;if(l.length<2)return play(l[0]);busy=true;const m=await promote(l);if(me===run)play(m)}

/* ---------- small portraits, taken of the real statues ---------- */
const face={};
function portraits(){const s=new T.Scene(),c=new T.PerspectiveCamera(24,.75,.1,20);s.add(new T.HemisphereLight('#ffffff','#8a6a50',2.6));const l=new T.DirectionalLight('#fff4e0',3.2);l.position.set(-3,4,5);s.add(l);c.position.set(0,1.25,4.5);c.lookAt(0,.8,0);
 ren.setPixelRatio(1);ren.setSize(120,160,false);ren.setClearColor(0,0);for(const k of 'KQRBNPkqrbnp'){const p=S.make(k);p.detail(true);p.rotation.y=k.toLowerCase()==='n'?.9:.3;s.add(p);ren.render(s,c);face[k]=cv.toDataURL('image/png');s.remove(p)}}

/* draw one of everything once while loading, and keep it, so no scene has to stop and prepare its materials */
function warmUp(){const g=new T.Group(),add=(ge,m)=>g.add(new T.Mesh(ge,m)),p=new T.PlaneGeometry(.1,.1);add(p,new T.MeshBasicMaterial({transparent:true,opacity:.1,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));add(p,new T.MeshBasicMaterial({toneMapped:false}));add(p,new T.MeshBasicMaterial({toneMapped:false,side:T.DoubleSide}));add(p,new T.MeshBasicMaterial({map:plain,transparent:true,depthWrite:false,toneMapped:false}));
 g.add(new T.Sprite(new T.SpriteMaterial({map:S.puff,transparent:true,depthWrite:false})));for(const c of 'KQRBNPkqrbnp')for(const r of S.carve(c).rock)add(r.g,S.broken);g.children.forEach(m=>{m.frustumCulled=false;m.castShadow=true});scene.add(g);chips.count=1;ren.shadowMap.needsUpdate=true;setCam(base);ren.render(scene,cam);chips.count=0;scene.remove(g);warmUp.keep=g;ren.clear()}

/* ---------- menu ---------- */
const mark=(id,v)=>{for(const x of $(id).children)x.setAttribute('aria-pressed',x.dataset.v===String(v))};
function options(){mark('foe',save.foe);mark('side',save.side);$('sidebox').hidden=save.foe==='friend'}
function menu(){run++;menuOn=true;busy=false;over=true;film(false);tws.clear();slow=1;spark.intensity=0;sweep();showAll();dark();$('hud').hidden=$('end').hidden=$('promo').hidden=true;$('menu').hidden=false;$('menu').scrollTop=0;
 $('resume').hidden=!save.game;$('play').textContent=save.game?'New game':'Play';$('play').classList.toggle('r',!!save.game);options();
 view=1;for(const p of st.values())scene.remove(p);st.clear();const at=(f,r,c)=>put(r*8+f,c);
 at(4,2,'N');at(3,1,'K');at(5,1,'P');at(2,2,'P');at(3,4,'k');at(2,5,'r');at(4,5,'q');at(5,4,'p');at(1,5,'b');at(6,5,'n');at(5,6,'r');at(2,6,'p');
 for(const p of st.values())p.detail(true);const n=st.get(20);n.rotation.y=2.3;n.inner.rotation.x=-.32;n.inner.position.y=.1;n.arm.rotation.x=.75;shot();Object.assign(base,menuView())}

/* ---------- input ---------- */
const box=new T.Box3(),at=V(0,0,0),ray=new T.Raycaster(),ground=new T.Plane(V(0,1,0),0);
cv.addEventListener('pointerdown',e=>{wake();if(document.body.classList.contains('film')){spd=7;return}if(busy||over||menuOn)return;
 ray.setFromCamera(new T.Vector2(e.clientX/W*2-1,1-e.clientY/H*2),cam);let P=null,Q=null,near=1e9;for(const[i,p]of st){box.min.set(p.position.x-.27,0,p.position.z-.27);box.max.set(p.position.x+.27,p.userData.h*.92,p.position.z+.27);if(ray.ray.intersectBox(box,at)){const d=at.distanceTo(cam.position);if(d<near){near=d;P=i}}}
 const g=ray.ray.intersectPlane(ground,V(0,0,0));if(g){const c=Math.floor(g.x*view+N/2),r=Math.floor(N/2-g.z*view);if(c>=0&&r>=0&&c<N&&r<N)Q=r*N+c}
 const own=i=>i!=null&&G.b[i]*G.w>0,can=i=>sel!=null&&i!=null&&moves.some(m=>m.t===i);
 // the square under the finger wins over a tall statue leaning across it
 if(can(Q))return go(Q);if(own(Q)&&Q!==sel)return pick(Q);if(can(P))return go(P);if(own(P)&&P!==sel)return pick(P);
 const i=Q!=null&&G.b[Q]?Q:P;pick(i!=null&&i!==sel?i:null)});
$('back').onclick=menu;$('undo').onclick=takeBack;$('hint').onclick=hint;$('fresh').onclick=()=>begin(foe,side);
$('play').onclick=()=>{wake();begin(save.foe,save.side)};$('resume').onclick=()=>{wake();const g=save.game;begin(g.foe,g.side,g.log)};
$('foe').onclick=$('side').onclick=e=>{const x=e.target.closest('button');if(!x)return;wake();const id=x.parentNode.id;save[id]=id==='side'?+x.dataset.v:x.dataset.v;store();options()};
const muted=()=>{$('wav').style.display=save.mute?'none':'';$('mute').setAttribute('aria-label',save.mute?'Turn sound on':'Turn sound off')};$('mute').onclick=()=>{save.mute=!save.mute;store();muted();wake()};
addEventListener('resize',size);

/* ---------- loop ---------- */
let last=0,clock=0,odd=0,dirty=2,slowT=0,ratio=innerWidth<900?1.5:2;const shot=()=>dirty=2;
function step(dt){clock+=dt;const d=dt*spd;for(const t of[...tws]){t.t+=d;const k=Math.min(1,t.t/t.d);t.f(t.e(k));if(k>=1){tws.delete(t);t.r()}}
 if(moving||puffs.length)for(let r=Math.min(d*slow,.15);r>0;r-=.034)physics(Math.min(r,.034));
 flames.forEach((f,i)=>f.children.forEach((s,j)=>{const w=Math.sin(clock*(7+j*3)+i*2)+Math.sin(clock*(11+j)+i);s.position.y=j*.05+w*.03;s.scale.setScalar([2.4,.9][j]*(1+w*.06))}));warm.forEach((l,i)=>l.intensity=75+7*Math.sin(clock*8+i*3)+5*Math.sin(clock*13+i));
 const p=.72+.2*Math.sin(clock*5);for(const m of lit){if(m.userData.hoop)m.position.y=.32+.1*Math.sin(clock*4);else m.material.opacity=m.userData.dim||p}
 setCam(base);{const d=base.p.distanceTo(base.l);scene.fog.near=d+7;scene.fog.far=d+34}if(menuOn&&!calm){cam.position.x+=Math.sin(clock*.22)*.45;cam.lookAt(base.l)}
 if(shake>.002){cam.position.x+=(Math.random()-.5)*shake;cam.position.y+=(Math.random()-.5)*shake;shake*=Math.pow(.004,d)}
 {const l=warm[1],on=spark.intensity>.5;l.position.copy(on?spark.position:torch);l.color.copy(on?coldC:warmC);if(on)l.intensity=spark.intensity}
 if(tws.size||moving)dirty=2;if(dirty>0){dirty--;ren.shadowMap.needsUpdate=true}
 ren.render(scene,cam)}
function loop(t){requestAnimationFrame(loop);const gap=t-last,dt=Math.min(.12,gap/1000),active=tws.size||moving;if(!active&&(odd^=1))return;last=t;
 // on a slow phone, draw fewer pixels to stay smooth
 if(active&&gap<400){slowT=slowT*.96+gap*.04;if(slowT>22&&ratio>.8){ratio=Math.max(.8,ratio*(slowT>34?.72:.86));slowT=12;ren.setPixelRatio(Math.min(devicePixelRatio||1,ratio));ren.setSize(W,H,false)}}
 step(dt)}
portraits();buildBoard(8);muted();size();
/* a tiny 5 by 5 board for each piece: green squares it can reach, arrows for the way it goes */
function moveMap(k){const O=[[0,-1],[1,0],[0,1],[-1,0]],D=[[1,-1],[1,1],[-1,1],[-1,-1]],far=k==='R'||k==='B'||k==='Q',ways=k==='R'?O:k==='B'?D:k==='N'||k==='P'?[]:[...O,...D],cy=k==='P'?3:2,go=new Map(),mark=(x,y,c)=>go.set(x+','+y,c),mid=n=>n*16+8;
 for(const[x,y]of ways)for(let i=1;i<=(far?2:1);i++)mark(2+x*i,2+y*i,'#3fbf68');
 if(k==='N')for(const[x,y]of[[1,2],[2,1]])for(const a of[1,-1])for(const b of[1,-1])mark(2+x*a,2+y*b,'#3fbf68');
 if(k==='P'){mark(2,2,'#3fbf68');mark(2,1,'#3fbf68');mark(1,2,'#dc5a48');mark(3,2,'#dc5a48')}
 const tip=(x,y,a)=>`<path d="M-4.500 -4.500L1.500 0L-4.500 4.500" transform="translate(${x} ${y}) rotate(${a})"/>`,line=(x,y,n)=>{const l=Math.hypot(x,y),ux=x/l,uy=y/l,ex=mid(2)+x*16*n+ux*3,ey=mid(cy)+y*16*n+uy*3;return`<path d="M${mid(2)+ux*8} ${mid(cy)+uy*8}L${ex} ${ey}"/>`+tip(ex,ey,Math.atan2(y,x)*180/Math.PI)};
 let s='';for(let y=0;y<5;y++)for(let x=0;x<5;x++)s+=`<rect x="${x*16}" y="${y*16}" width="16" height="16" fill="${go.get(x+','+y)||((x+y)%2?'#7d979c':'#e3d6b6')}" stroke="#f2e7cf"/>`;
 s+='<g fill="none" stroke="#1c3a26" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round">'+ways.map(([x,y])=>line(x,y,far?2:1)).join('')+(k==='N'?`<path d="M40 32V8H53"/>`+tip(55,8,0):'')+(k==='P'?line(0,-1,2):'')+'</g>';
 const say={K:'one square in every direction',Q:'any distance in all eight directions',R:'any distance up, down, left and right',B:'any distance along the diagonals, like an X',N:'an L shape: two squares, then one to the side',P:'forward one or two squares; strikes one square diagonally forward'}[k];
 return`<svg viewBox="0 0 80 80" role="img" aria-label="Moves ${say}">${s}<circle cx="${mid(2)}" cy="${mid(cy)}" r="5.500" fill="#9c2f27" stroke="#fff" stroke-width="1.500"/></svg>`}
$('guide').innerHTML=[...'KQRBNP'].map(k=>`<div><img src="${face[k]}" alt=""><p><b>${NAME[k.toLowerCase()]}</b>${RULE[k.toLowerCase()]}</p>${moveMap(k)}</div>`).join('');
[['easy','p'],['medium','n'],['hard','q'],['friend','K']].forEach(([v,k])=>$('foe').querySelector(`[data-v=${v}]`).insertAdjacentHTML('afterbegin',`<img src="${face[k]}" alt="">`));
warmUp();menu();
requestAnimationFrame(loop);
window.castle={begin,state:()=>({g:R.copy(G),busy,over,ending,n:log.length,say:$('say').textContent,where:$('where').textContent,bits:bits.length}),load(g){G=g;sync();rest();status();busy=false;buttons()},info:()=>ren.info.render,screen:i=>{const v=pos(i).project(cam);return[(v.x+1)/2*W,(1-v.y)/2*H]}};
}
