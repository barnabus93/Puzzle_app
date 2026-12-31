/* Castle Chess: the carved pieces and the hall. Everything is built from code; there are no model files.
   A piece faces +z, stands on a round plinth and is made of a body, a weapon arm that swings, and (kings, queens) a crown. */
const Statues=(()=>{
const T=THREE,V=(x,y,z)=>new T.Vector3(x,y,z);
const PAL={
 w:{stone:'#e9dcc0',pale:'#fbf3df',deep:'#b59f78',cloth:'#cdb98f',metal:'#d6d2c4',gold:'#c99a3a',dark:'#4a3a28',base:'#bda984'},
 r:{stone:'#9d3a2e',pale:'#c9705a',deep:'#5e1d18',cloth:'#7a231d',metal:'#8b8782',gold:'#c48f3c',dark:'#1d0d0b',base:'#4b1a16'}};

/* ---- shape helpers ---- Q is how finely things are carved: 1 is finest */
let Q=1;const seg_=(n,m=6)=>Math.max(m,Math.round(n*Q));
/* a turned or draped shape: rows are [y, radius, fold depth] */
function surf(rows,o={}){
 const{folds=0,sx=1,sz=1,cap=true}=o,seg=Math.max(folds*2,seg_(o.seg||40,12)),p=[],ix=[];
 for(const[y,r,f=0]of rows)for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,k=r*(1+f*Math.cos(a*folds)+f*.4*Math.cos(a*folds*.5+1));p.push(Math.sin(a)*k*sx,y,Math.cos(a)*k*sz)}
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<seg;i++){const a=j*(seg+1)+i,b=a+1,c=a+seg+1,d=c+1;ix.push(a,b,d,a,d,c)}
 if(cap)for(const[j,up]of[[0,0],[rows.length-1,1]]){const m=p.length/3;p.push(0,rows[j][0],0);for(let i=0;i<seg;i++){const a=j*(seg+1)+i;up?ix.push(a,a+1,m):ix.push(a+1,a,m)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g}
/* cloth hanging down the back: an outer and an inner skin, open at the front */
function drape(rows,wide,folds,sz=.86,thick=.03){const p=[],ix=[],n=seg_(30,10),all=[...rows.map(r=>[...r,0]),...rows.slice().reverse().map(r=>[...r,thick])],m=all.length;
 for(const[y,r,f,t]of all)for(let i=0;i<=n;i++){const u=i/n*2-1,a=Math.PI+u*wide,k=(r-t)*(1+f*Math.cos(u*folds*Math.PI));p.push(Math.sin(a)*k,y,Math.cos(a)*k*sz)}
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+1,c=(j+1)%m*(n+1)+i,d=c+1;ix.push(a,d,b,a,c,d)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g}
const at=(g,x,y,z,rx=0,ry=0,rz=0)=>g.applyMatrix4(new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),V(1,1,1)));
const box=(w,h,d)=>new T.BoxGeometry(w,h,d),ball=(r,x=1,y=1,z=1,s=14)=>new T.SphereGeometry(r,seg_(s,5),Math.max(4,Math.ceil(s*.7*Q))).scale(x,y,z),
 cyl=(a,b,h,s=12)=>new T.CylinderGeometry(a,b,h,seg_(s,5)),cone=(r,h,s=10)=>new T.ConeGeometry(r,h,s),ring=(r,t,s=20)=>new T.TorusGeometry(r,t,seg_(7,4),seg_(s,10));
function slab(pts,d,bevel=.008){const s=new T.Shape();pts(s);const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:Q>.5,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,curveSegments:seg_(10,3)});g.translate(0,0,-d/2);return g}
class Kit{
 constructor(c){this.c=PAL[c];this.p=[];this.n=[];this.k=[]}
 add(g,col,shade=1){g=g.index?g.toNonIndexed():g;const P=g.attributes.position.array,N=g.attributes.normal.array,c=new T.Color(this.c[col]||col).multiplyScalar(shade);
  for(let i=0;i<P.length;i+=3){this.p.push(P[i],P[i+1],P[i+2]);this.n.push(N[i],N[i+1],N[i+2]);this.k.push(c.r,c.g,c.b)}return this}
 limb(a,b,ra,rb,col){a=V(...a);b=V(...b);const d=b.clone().sub(a),g=cyl(rb,ra,d.length(),10);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize()));const m=a.clone().add(b).multiplyScalar(.5);
  this.add(g.translate(m.x,m.y,m.z),col);this.add(ball(ra,1,1,1,10).translate(a.x,a.y,a.z),col);return this.add(ball(rb,1,1,1,10).translate(b.x,b.y,b.z),col)}
 geo(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T.Float32BufferAttribute(this.k,3));return g}
}
const Y=.17;// top of the plinth
function plinth(k,s=1,sz=1){k.add(surf([[0,.41*s],[.05,.41*s],[.065,.385*s],[.085,.35*s],[.115,.35*s],[.135,.375*s],[.16,.375*s],[.17,.36*s]],{sz,seg:44}),'base');
 k.add(surf([[.088,.357*s],[.113,.357*s]],{sz,seg:44,cap:false}),'gold',.8)}
/* wide-eyed carved face, after the walrus-ivory chessmen of the 1100s */
function face(k,y,r,beard){
 k.add(ball(r,.92,1.12,.95,18).translate(0,y,0),'pale');
 for(const s of[-1,1]){k.add(ball(r*.23,1,.85,.6).translate(s*r*.38,y+r*.16,r*.84),'pale');k.add(ball(r*.115,1,1,.7).translate(s*r*.38,y+r*.15,r*.97),'dark');
  k.add(at(box(r*.46,r*.1,r*.2),s*r*.38,y+r*.44,r*.82,0,0,-s*.14),'deep')}
 k.add(at(cone(r*.19,r*.6,7),0,y-r*.06,r*.97,-.18),'stone');
 if(beard){k.add(at(surf([[-r*1.25,r*.06],[-r*.9,r*.34,.1],[-r*.45,r*.66,.1],[-r*.1,r*.74,.06]],{folds:9,sz:.62}),0,y-r*.12,r*.42),'deep');
  for(const s of[-1,1])k.add(at(ball(r*.24,1.5,.5,.7),s*r*.26,y-r*.36,r*.9,0,0,-s*.35),'deep')}
 else k.add(at(box(r*.42,r*.07,r*.1),0,y-r*.5,r*.88),'deep')}
const kite=(w,h)=>s=>{s.moveTo(0,-h*.58);s.quadraticCurveTo(w*.52,-h*.1,w*.5,h*.22);s.quadraticCurveTo(w*.42,h*.42,0,h*.42);s.quadraticCurveTo(-w*.42,h*.42,-w*.5,h*.22);s.quadraticCurveTo(-w*.52,-h*.1,0,-h*.58)};
function shield(k,x,y,z,ry,w,h){const m=g=>at(g,x,y,z,0,ry,0);
 k.add(m(slab(kite(w,h),.03,.012)),'gold',.85);k.add(m(slab(kite(w*.86,h*.88),.045,.006)),'cloth');
 k.add(m(box(w*.13,h*.7,.066).translate(0,-h*.04,0)),'pale');k.add(m(box(w*.74,h*.1,.066).translate(0,h*.13,0)),'pale');k.add(m(ball(w*.12,1,1,.6).translate(0,h*.13,.035)),'gold')}
const SH=[-.2,.77,.01];// right shoulder of the standing figures
function sword(k,x,z,y,len){k.add(at(slab(s=>{s.moveTo(-.026,0);s.lineTo(-.02,len*.86);s.lineTo(0,len);s.lineTo(.02,len*.86);s.lineTo(.026,0)},.012,.004),x,y+.03,z,0,Math.PI/2),'metal');
 k.add(box(.03,.03,.17).translate(x,y+.02,z),'gold');k.add(cyl(.013,.013,.11,8).translate(x,y-.04,z),'dark');k.add(ball(.026).translate(x,y-.105,z),'gold')}

const MAKE={
p(c){const k=new Kit(c),a=new Kit(c);plinth(k,.88);
 for(const s of[-1,1]){k.add(ball(.062,.85,.7,1.55).translate(s*.085,Y+.035,.04),'dark',1.5);k.limb([s*.085,Y+.05,0],[s*.075,.42,0],.045,.062,'deep')}
 k.add(surf([[.32,.215,.07],[.4,.2,.06],[.52,.16,.03],[.56,.15],[.66,.17],[.74,.165],[.79,.1],[.8,.05]],{folds:14,sz:.8}),'cloth');
 k.add(surf([[.535,.16],[.575,.16]],{sz:.82,cap:false}),'gold',.8);k.add(box(.05,.05,.02).translate(0,.555,.135),'gold');
 k.add(surf([[.72,.185,.03],[.79,.13,.02],[.83,.085]],{folds:20,sz:.85}),'metal',.8);
 face(k,.91,.105,false);
 k.add(surf([[.955,.205],[.965,.21],[.98,.13],[1.03,.122],[1.075,.09],[1.1,.03],[1.105,.001]],{seg:32}),'metal');k.add(surf([[.985,.137],[1.005,.133]],{cap:false}),'gold',.8);
 k.limb([.17,.73,0],[.22,.6,.12],.052,.045,'cloth');shield(k,.2,.56,.17,.35,.28,.42);
 a.limb([0,0,0],[-.06,-.13,.05],.052,.046,'cloth');a.limb([-.06,-.13,.05],[-.05,-.15,.19],.042,.036,'stone');a.add(ball(.042).translate(-.05,-.15,.2),'pale');
 a.add(cyl(.014,.014,1.12,8).translate(-.05,-.02,.2),'deep');a.add(cone(.042,.15,4).translate(-.05,.61,.2),'metal');a.add(cyl(.024,.018,.05,8).translate(-.05,.52,.2),'gold');
 return{k,a,sh:[-.18,.73,0],h:1.3}},
r(c){const k=new Kit(c),a=new Kit(c);plinth(k,1);let q=7;const R=()=>(q=q*16807%2147483647)/2147483647;
 k.add(surf([[Y,.31],[Y+.05,.31],[Y+.09,.27],[.86,.235]],{seg:28}),'deep',.8);
 for(let r=0;r<8;r++){const y=.25+r*.078,rad=.285-r*.0055,n=12;for(let i=0;i<n;i++){const t=(i+(r%2)/2)/n*Math.PI*2;if(Math.abs(Math.sin(t))<.3&&Math.cos(t)>0&&r<3)continue;
  k.add(at(box(rad*.5,.068,.05),Math.sin(t)*rad*.93,y,Math.cos(t)*rad*.93,0,t),'stone',.82+R()*.3)}}
 k.add(at(slab(s=>{s.moveTo(-.085,0);s.lineTo(-.085,.15);s.quadraticCurveTo(-.08,.22,0,.26);s.quadraticCurveTo(.08,.22,.085,.15);s.lineTo(.085,0)},.05),0,.2,.255),'dark');
 for(let i=-1;i<2;i++)k.add(box(.012,.22,.02).translate(i*.045,.31,.292),'metal');k.add(box(.17,.012,.02).translate(0,.33,.292),'metal');
 for(const t of[0,Math.PI/2,-Math.PI/2])k.add(at(box(.03,.13,.03),Math.sin(t)*.272,.62,Math.cos(t)*.272,0,t),'dark');
 for(let i=0;i<14;i++){const t=i/14*Math.PI*2;k.add(at(box(.05,.09,.09),Math.sin(t)*.27,.86,Math.cos(t)*.27,.35*0,t),'deep')}
 k.add(surf([[.89,.33],[.97,.335],[.97,.27],[.93,.265]],{seg:32}),'stone');
 for(let i=0;i<8;i++){const t=(i+.5)/8*Math.PI*2;k.add(at(box(.14,.13,.07),Math.sin(t)*.3,1.03,Math.cos(t)*.3,0,t),'pale',.92);k.add(at(box(.155,.022,.085),Math.sin(t)*.3,1.1,Math.cos(t)*.3,0,t),'deep')}
 // the warder biting his shield rim keeps watch on top
 k.add(surf([[.93,.13],[1.1,.15],[1.17,.12],[1.2,.05]],{sz:.8}),'cloth');face(k,1.27,.088,true);
 k.add(surf([[1.29,.1],[1.33,.098],[1.39,.07],[1.46,.012],[1.465,.001]],{seg:24}),'metal');k.add(box(.026,.1,.025).translate(0,1.28,.098),'metal');
 a.limb([0,0,0],[-.05,.02,.12],.04,.034,'cloth');a.add(ball(.036).translate(-.05,.02,.13),'pale');a.add(cyl(.012,.012,.62,8).translate(-.05,.18,.13),'deep');
 a.add(at(slab(s=>{s.moveTo(0,.06);s.lineTo(.13,.1);s.quadraticCurveTo(.17,0,.13,-.1);s.lineTo(0,-.06)},.018,.004),-.05,.42,.13,0,-Math.PI/2),'metal');
 return{k,a,sh:[-.14,1.14,0],h:1.5}},
b(c){const k=new Kit(c),a=new Kit(c);plinth(k,.94);
 k.add(surf([[Y,.245,.06],[.24,.24,.07],[.45,.2,.06],[.66,.18,.03],[.78,.18],[.86,.12],[.89,.06]],{folds:16,sz:.86}),'stone');
 k.add(surf([[.36,.275,.05],[.42,.262,.05],[.6,.225,.03],[.78,.2],[.86,.13],[.89,.07]],{folds:8,sz:.86}),'cloth');
 k.add(surf([[.355,.285,.05],[.39,.28,.05]],{folds:8,sz:.86,cap:false}),'gold');
 k.add(at(box(.062,.46,.02),0,.6,.19,-.13),'gold');k.add(at(box(.2,.05,.02),0,.73,.176,-.2),'gold');for(let i=0;i<4;i++)k.add(ball(.013).translate(0,.44+i*.09,.225-i*.012),'pale');
 face(k,.99,.108,true);
 // mitre
 for(const s of[-1,1]){k.add(at(slab(t=>{t.moveTo(-.115,0);t.quadraticCurveTo(-.15,.13,0,.33);t.quadraticCurveTo(.15,.13,.115,0)},.035,.012),0,1.06,s*.05,s*.1),'pale');}
 k.add(surf([[1.045,.122],[1.095,.125]],{sz:.95}),'gold');k.add(at(box(.03,.24,.02),0,1.2,.092,.1),'gold');k.add(at(box(.12,.026,.02),0,1.19,.092,.1),'gold');
 for(const s of[-1,1])k.add(at(box(.04,.26,.012),s*.05,.93,-.13,.12),'gold');
 k.limb([.17,.78,0],[.24,.66,.1],.056,.05,'cloth');k.limb([.24,.66,.1],[.2,.82,.2],.05,.034,'stone');k.add(ball(.036,1,1.1,.6).translate(.2,.86,.21),'pale');
 for(const s of[0,1])k.add(cyl(.011,.012,.085,6).translate(.187+s*.024,.92,.212),'pale');
 a.limb([0,0,0],[-.06,-.13,.06],.056,.05,'cloth');a.limb([-.06,-.13,.06],[-.06,-.08,.2],.048,.034,'stone');a.add(ball(.04).translate(-.06,-.08,.21),'pale');
 a.add(cyl(.015,.015,1.12,8).translate(-.06,-.03,.21),'gold');a.add(ball(.03).translate(-.06,.53,.21),'gold');
 for(let i=0;i<15;i++){const t=i/14*Math.PI*1.75,r=.1-.0045*i;a.add(ball(.024-.0007*i,1,1,1,8).translate(-.06,.64-Math.cos(t)*r*1,.21-.0+Math.sin(t)*r),'gold')}
 a.add(ball(.026).translate(-.06,.64,.215),'pale');
 return{k,a,sh:[-.18,.77,0],h:1.5}},
q(c){const k=new Kit(c),a=new Kit(c),cr=new Kit(c);plinth(k,.94);
 k.add(surf([[Y,.29,.07],[.22,.28,.08],[.4,.215,.07],[.56,.15,.03],[.62,.13],[.72,.155],[.8,.15],[.86,.085],[.9,.055],[.95,.05]],{folds:14,sz:.88}),'cloth');
 k.add(surf([[Y,.298,.07],[.215,.29,.08]],{folds:14,sz:.88,cap:false}),'gold');
 k.add(surf([[.555,.155],[.59,.146]],{sz:.9,cap:false}),'gold');k.add(at(box(.045,.32,.02),0,.4,.195,-.32),'gold');k.add(ring(.09,.014).rotateX(Math.PI/2-.25).translate(0,.86,.02),'gold');k.add(ball(.024).translate(0,.835,.115),'gold');
 // cloak and veil
 k.add(drape([[.87,.13,0],[.8,.2,.01],[.6,.235,.03],[.36,.3,.05],[Y+.01,.355,.07]],1.35,5),'deep');
 face(k,1.03,.103,false);k.add(surf([[.84,.15,.05],[.92,.135,.05],[1.02,.128,.02],[1.1,.115],[1.15,.07],[1.16,.001]],{folds:10,sz:.92}).translate(0,0,-.045),'pale',.93);
 for(const s of[-1,1])for(let i=0;i<6;i++)k.add(ball(.028-.0012*i,1,.9,1,8).translate(s*(.105+.004*i),.96-i*.043,.075+.01*i),'deep');
 cr.add(surf([[0,.112],[.05,.12],[.05,.1],[0,.095]],{seg:28,cap:false}),'gold');for(let i=0;i<8;i++){const t=i/8*Math.PI*2;cr.add(at(cone(.022,.12,5),Math.sin(t)*.115,.1,Math.cos(t)*.115,Math.cos(t)*.12,0,-Math.sin(t)*.12),'gold');cr.add(ball(.019,1,1,1,8).translate(Math.sin(t)*.124,.165,Math.cos(t)*.124),'pale')}
 k.limb([.15,.79,0],[.21,.63,.06],.046,.042,'cloth');k.limb([.21,.63,.06],[.07,.6,.17],.04,.03,'pale');k.add(ball(.036).translate(.05,.6,.18),'pale');
 a.limb([0,0,0],[-.07,-.14,.05],.046,.042,'cloth');a.limb([-.07,-.14,.05],[-.07,-.08,.18],.04,.03,'pale');a.add(ball(.036).translate(-.07,-.08,.19),'pale');
 sword(a,-.07,.19,-.02,.62);
 return{k,a,cr,cy:1.115,sh:[-.16,.79,0],h:1.5}},
k(c){const k=new Kit(c),a=new Kit(c),cr=new Kit(c);plinth(k,1);
 k.add(surf([[Y,.27,.05],[.24,.265,.06],[.5,.215,.05],[.62,.19,.02],[.8,.21],[.9,.19],[.96,.11],[.98,.06]],{folds:14,sz:.84}),'stone');
 k.add(surf([[Y,.278,.05],[.225,.274,.06]],{folds:14,sz:.84,cap:false}),'gold');
 k.add(surf([[.6,.205],[.655,.2]],{sz:.86,cap:false}),'dark',1.4);k.add(box(.07,.07,.02).translate(0,.628,.176),'gold');k.add(at(box(.07,.36,.02),0,.41,.21,-.12),'gold');
 // mantle
 k.add(drape([[.93,.2,0],[.86,.262,.01],[.62,.285,.03],[.4,.32,.05],[Y+.045,.352,.07]],1.5,5),'cloth');k.add(drape([[Y+.045,.357,.07],[Y+.01,.36,.07]],1.5,5),'gold');
 k.add(surf([[.84,.24,.03],[.92,.215,.04],[.97,.13,.03]],{folds:12,sz:.86}),'pale');for(let i=0;i<9;i++){const t=i/9*Math.PI*2;k.add(ball(.014,1,1.6,1,6).translate(Math.sin(t)*.235,.885,Math.cos(t)*.2),'dark')}
 face(k,1.07,.122,true);k.add(surf([[.97,.12,.06],[1.06,.135,.05],[1.15,.128,.02],[1.2,.08],[1.21,.001]],{folds:12,sz:.9}).translate(0,0,-.04),'deep');
 cr.add(surf([[0,.133],[.065,.14],[.065,.118],[0,.112]],{seg:32,cap:false}),'gold');
 for(let i=0;i<4;i++){const t=i/4*Math.PI*2+0;const m=g=>at(g.translate(0,.065,.132),0,0,0,0,t);cr.add(m(box(.036,.12,.022).translate(0,.05,0)),'gold');cr.add(m(box(.1,.034,.022).translate(0,.07,0)),'gold');cr.add(m(at(cone(.03,.05,4),0,.13,0)),'gold');
  const u=t+Math.PI/4;cr.add(at(cone(.026,.075,5),Math.sin(u)*.13,.1,Math.cos(u)*.13),'gold');cr.add(ball(.017,1,1,1,8).translate(Math.sin(u)*.142,.034,Math.cos(u)*.142),c==='w'?'#a8322a':'#e9dcc0')}
 k.limb([.21,.86,0],[.27,.7,.07],.065,.055,'cloth');k.limb([.27,.7,.07],[.18,.68,.21],.05,.038,'stone');k.add(ball(.042).translate(.17,.68,.22),'pale');k.add(ball(.062).translate(.17,.76,.22),'gold');k.add(box(.018,.075,.018).translate(.17,.85,.22),'gold');k.add(box(.055,.018,.018).translate(.17,.855,.22),'gold');
 a.limb([0,0,0],[-.07,-.15,.07],.065,.056,'cloth');a.limb([-.07,-.15,.07],[-.06,-.12,.22],.05,.038,'stone');a.add(ball(.044).translate(-.06,-.12,.23),'pale');sword(a,-.06,.23,-.06,.82);
 return{k,a,cr,cy:1.165,sh:[-.21,.86,0],h:1.6}},
n(c){const k=new Kit(c),a=new Kit(c);plinth(k,.98,1.12);
 for(const[x,z,l]of[[-.1,.24,1],[.1,.24,0],[-.1,-.27,0],[.1,-.27,0]]){if(l){k.limb([x,.46,z],[x,.42,z+.15],.055,.04,'stone');k.limb([x,.42,z+.15],[x,.29,z+.12],.036,.03,'stone');k.add(at(cyl(.034,.046,.05,8),x,.25,z+.115,.3),'dark')}
  else{k.limb([x,.46,z],[x*1.05,.31,z+.01],.055,.036,'stone');k.limb([x*1.05,.31,z+.01],[x*1.05,Y+.05,z],.032,.03,'stone');k.add(cyl(.034,.046,.05,8).translate(x*1.05,Y+.025,z+.005),'dark')}}
 k.add(ball(.2,.82,.88,1.75,20).translate(0,.55,-.02),'stone');
 // caparison: the horse's long cloth
 k.add(surf([[.3,.2,.06],[.36,.195,.06],[.52,.185,.03],[.64,.165],[.71,.1],[.725,.02]],{folds:18,sz:1.85}).translate(0,0,-.03),'cloth');k.add(surf([[.295,.205,.06],[.335,.203,.06]],{folds:18,sz:1.85,cap:false}).translate(0,0,-.03),'gold');
 k.limb([0,.62,.24],[0,.95,.4],.13,.082,'stone');k.limb([0,.6,.24],[0,.84,.37],.142,.1,'cloth');
 k.limb([0,.98,.41],[0,.83,.62],.082,.05,'stone');k.add(ball(.054,.9,.85,1).translate(0,.815,.64),'pale');k.add(at(box(.1,.03,.11),0,.965,.52,.62),'metal');k.add(at(cone(.022,.09,5),0,1.03,.53,.7),'gold');
 for(const s of[-1,1]){k.add(at(cone(.026,.1,6),s*.045,1.08,.39,-.1,0,-s*.15),'stone');k.add(ball(.017).translate(s*.066,.965,.49),'dark');k.add(ball(.011).translate(s*.03,.83,.688),'dark')}
 for(let i=0;i<7;i++)k.add(at(box(.034,.1,.09),0,1.05-i*.055,.33-i*.034,-.5+i*.03),'deep',.9+(i%2)*.25);
 k.limb([0,.6,-.37],[0,.52,-.47],.04,.05,'deep');k.limb([0,.52,-.47],[0,.32,-.46],.05,.018,'deep');
 k.add(surf([[.69,.13],[.74,.14],[.72,.09]],{sz:1.3}).translate(0,0,-.05),'deep');k.add(box(.2,.13,.035).translate(0,.76,-.2),'deep');
 // rider
 for(const s of[-1,1]){k.limb([s*.09,.74,-.03],[s*.19,.6,.1],.066,.05,'metal');k.limb([s*.19,.6,.1],[s*.2,.42,.05],.045,.036,'metal');k.add(ball(.04,.8,.7,1.6).translate(s*.2,.39,.09),'metal')}
 k.add(surf([[.66,.17,.05],[.76,.14,.03],[.8,.13],[.92,.155],[1,.14],[1.04,.07]],{folds:12,sz:.82}).translate(0,0,-.05),'pale');k.add(surf([[.78,.14],[.81,.138]],{sz:.84,cap:false}).translate(0,0,-.05),'gold');k.add(box(.045,.2,.02).translate(0,.9,.075),'cloth');k.add(box(.16,.045,.02).translate(0,.93,.077),'cloth');
 k.add(surf([[1.03,.098],[1.1,.112],[1.19,.112],[1.25,.09],[1.28,.04],[1.285,.001]],{seg:26}).translate(0,0,-.04),'metal');k.add(box(.17,.02,.05).translate(0,1.165,.052),'dark');k.add(box(.022,.2,.03).translate(0,1.14,.066),'gold');
 for(const s of[-1,1])for(let i=0;i<3;i++)k.add(ball(.008,1,1,1,6).translate(s*(.03+i*.02),1.1-(i%2)*.025,.068-i*.006),'dark');
 k.add(at(ball(.045,.6,1.9,1),0,1.35,-.07,-.25),'cloth');k.add(at(ball(.035,.6,1.7,1),0,1.36,-.13,-.7),'cloth',1.3);
 k.limb([.14,.96,-.05],[.21,.84,.04],.055,.045,'metal');shield(k,.215,.8,.08,.95,.26,.42);
 a.limb([0,0,0],[-.08,-.13,.03],.055,.045,'metal');a.limb([-.08,-.13,.03],[-.07,-.13,.17],.042,.036,'metal');a.add(ball(.042).translate(-.07,-.13,.18),'metal');
 a.add(cyl(.013,.024,1.3,8).translate(-.07,.18,.18),'pale');a.add(cyl(.06,.02,.09,10).translate(-.07,-.05,.18),'gold');a.add(cone(.03,.13,5).translate(-.07,.89,.18),'metal');
 a.add(at(slab(s=>{s.moveTo(0,.07);s.lineTo(.2,.05);s.lineTo(.13,0);s.lineTo(.2,-.05);s.lineTo(0,-.07)},.008,.003),-.07,.72,.17,0,Math.PI/2),'cloth');
 return{k,a,sh:[-.14,.95,-.05],h:1.6}}};

/* ---- stone surface: the grain comes from one small repeating picture, which phones read far faster than computed noise ---- */
const grain=(()=>{const n=256,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),im=g.createImageData(n,n);
 const field=k=>{const v=Float32Array.from({length:k*k},Math.random),e=t=>t*t*(3-2*t);return(x,y)=>{const a=x*k/n,b=y*k/n,i=a|0,j=b|0,u=e(a-i),w=e(b-j),i2=(i+1)%k,j2=(j+1)%k;return(v[j*k+i]*(1-u)+v[j*k+i2]*u)*(1-w)+(v[j2*k+i]*(1-u)+v[j2*k+i2]*u)*w}},A=field(8),B=field(32);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=A(x,y),v=Math.max(0,1-Math.abs(a-.5)*22),o=(y*n+x)*4;im.data[o]=255*(a*.55+B(x,y)*.45-.22*v);im.data[o+3]=255}
 g.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t})();
const stone=side=>{const m=new T.MeshPhongMaterial({vertexColors:true,shininess:26,specular:'#2b2620',side});
 m.onBeforeCompile=s=>{s.uniforms.grain={value:grain};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vG;varying float vD;').replace('#include <begin_vertex>','#include <begin_vertex>\nvG=vec2(position.x+position.z*.8,position.y+position.z*.35)*1.1;vD=mix(.7,1.,smoothstep(0.,.55,position.y+.25));');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vG;varying float vD;uniform sampler2D grain;').replace('#include <color_fragment>','#include <color_fragment>\n'+(side===T.DoubleSide?'if(!gl_FrontFacing)diffuseColor.rgb=vec3(.62,.47,.37);\n':'')+'diffuseColor.rgb*=(.72+.56*texture2D(grain,vG).r)*vD;')};
 m.customProgramCacheKey=()=>'stone'+side;return m};
const mat=stone(T.FrontSide),broken=stone(T.DoubleSide);
/* Each statue exists twice: finely carved with moving arm for close-ups, and a light one-piece version for the board */
const cache={};
function carve(ch){const c=ch<'a'?'w':'r',t=ch.toLowerCase(),id=c+t;if(cache[id])return cache[id];
 Q=.8;const m=MAKE[t](c),d={g:m.k.geo(),a:m.a.geo(),cr:m.cr&&m.cr.geo(),cy:m.cy,sh:m.sh,h:m.h};
 Q=.4;const l=MAKE[t](c);Q=1;const k=l.k,join=(p,x,y,z)=>{for(let i=0;i<p.p.length;i+=3)k.p.push(p.p[i]+x,p.p[i+1]+y,p.p[i+2]+z);k.n=k.n.concat(p.n);k.k=k.k.concat(p.k)};
 join(l.a,...l.sh);d.rock=chip(k);if(l.cr)join(l.cr,0,l.cy,0);d.low=k.geo();return cache[id]=d}
function make(ch){const c=ch<'a'?'w':'r',d=carve(ch),root=new T.Group(),inner=new T.Group();
 const mk=g=>{const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;return m};
 const body=mk(d.g),arm=mk(d.a),low=mk(d.low);arm.position.set(...d.sh);inner.add(body,arm);let crown=null;if(d.cr){crown=mk(d.cr);crown.position.y=d.cy;inner.add(crown)}
 inner.visible=false;root.add(inner,low);root.userData={ch,c,t:ch.toLowerCase(),h:d.h};
 return Object.assign(root,{inner,body,arm,crown,low,home:d.sh,detail(on){inner.visible=on;low.visible=!on}})}

/* broken pieces, worked out once per kind of statue ahead of time so that nothing stalls at the moment of impact */
function chip(k){const P=k.p,n=P.length/9,count=22,cen=[];for(let i=0;i<count;i++){const t=(Math.random()*n|0)*9;cen.push([P[t],P[t+1],P[t+2]])}
 const bin=cen.map(()=>({p:[],n:[],c:[]}));
 for(let t=0;t<n;t++){const o=t*9,x=(P[o]+P[o+3]+P[o+6])/3,y=(P[o+1]+P[o+4]+P[o+7])/3,z=(P[o+2]+P[o+5]+P[o+8])/3;let b=0,bd=9e9;for(let i=0;i<count;i++){const c=cen[i],d=(c[0]-x)**2+((c[1]-y)*1.2)**2+(c[2]-z)**2;if(d<bd){bd=d;b=i}}
  for(let j=0;j<9;j++){bin[b].p.push(P[o+j]);bin[b].n.push(k.n[o+j]);bin[b].c.push(k.k[o+j])}}
 return bin.filter(b=>b.p.length).map(b=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));g.computeBoundingBox();const o=g.boundingBox.getCenter(V(0,0,0)),s=g.boundingBox.getSize(V(0,0,0));g.translate(-o.x,-o.y,-o.z);return{g,o,r:Math.min(.12,(s.x+s.y+s.z)/9)}})}
function shards(st){st.updateMatrixWorld(true);const q=st.inner.getWorldQuaternion(new T.Quaternion());
 return carve(st.userData.ch).rock.map(({g,o,r})=>{const m=new T.Mesh(g,broken);m.castShadow=r>.06;m.position.copy(o).applyMatrix4(st.inner.matrixWorld);m.quaternion.copy(q);m.userData.r=r;return m})}

/* ---- painted textures ---- */
const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t};
const marble=(a,b,vein)=>canvas(512,512,(g,w)=>{g.fillStyle=a;g.fillRect(0,0,w,w);
 for(let i=0;i<70;i++){const x=Math.random()*w,y=Math.random()*w,r=40+Math.random()*110,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,b+'55');q.addColorStop(1,b+'00');g.fillStyle=q;g.fillRect(0,0,w,w)}
 for(let i=0;i<26;i++){let x=Math.random()*w,y=Math.random()*w,a=Math.random()*7;g.strokeStyle=vein;g.globalAlpha=.12+Math.random()*.4;g.lineWidth=.6+Math.random()*2;g.beginPath();g.moveTo(x,y);for(let j=0;j<26;j++){a+=(Math.random()-.5)*.9;x+=Math.cos(a)*14;y+=Math.sin(a)*14;g.lineTo(x,y)}g.stroke()}g.globalAlpha=1});
const blocks=(bw,bh,base,off)=>canvas(512,512,(g,w)=>{g.fillStyle='#0c0908';g.fillRect(0,0,w,w);for(let y=0,r=0;y<w;y+=bh,r++)for(let x=off&&r%2?-bw/2:0;x<w;x+=bw){const l=base[1]+Math.random()*9-4;g.fillStyle=`hsl(${base[0]} ${base[2]}% ${l}%)`;g.fillRect(x+2,y+2,bw-4,bh-4);
 for(let i=0;i<22;i++){g.fillStyle=Math.random()<.5?'#0002':'#fff1';g.globalAlpha=.4;g.fillRect(x+Math.random()*bw,y+Math.random()*bh,3+Math.random()*16,2+Math.random()*7)}g.globalAlpha=1}});
const glass=canvas(256,512,(g,w,h)=>{const C=['#2c6fb0','#b8322c','#e0a93a','#2f8a63','#6b3f94','#d8e3e8'];
 for(let y=-1;y<17;y++)for(let x=-1;x<9;x++){g.fillStyle=C[(x*3+y*5+(x*y&3)+40)%6];g.beginPath();const X=x*32+(y&1)*16,Y=y*32;g.moveTo(X+16,Y-16);g.lineTo(X+32,Y+16);g.lineTo(X+16,Y+48);g.lineTo(X,Y+16);g.fill()}
 const M=(x,y,r,a)=>{for(let i=0;i<8;i++){g.fillStyle=a[i%a.length];g.beginPath();g.moveTo(x,y);g.arc(x,y,r,i*Math.PI/4,(i+1)*Math.PI/4);g.fill()}g.strokeStyle='#120c0a';g.lineWidth=6;g.beginPath();g.arc(x,y,r,0,7);g.stroke();g.fillStyle='#fff0c0';g.beginPath();g.arc(x,y,r*.35,0,7);g.fill();g.stroke()};
 M(128,150,72,['#e0a93a','#b8322c']);M(128,330,60,['#d8e3e8','#2c6fb0']);
 g.strokeStyle='#120c0a';g.lineWidth=3;for(let i=-20;i<30;i++){g.beginPath();g.moveTo(i*32,0);g.lineTo(i*32+256,512);g.moveTo(i*32,0);g.lineTo(i*32-256,512);g.stroke()}g.lineWidth=12;g.beginPath();g.moveTo(128,0);g.lineTo(128,512);g.moveTo(0,240);g.lineTo(256,240);g.stroke()});
const glow=canvas(128,128,(g)=>{const q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'#ffffff');q.addColorStop(.25,'#ffe2a0cc');q.addColorStop(.6,'#ff8a2a44');q.addColorStop(1,'#ff5a0000');g.fillStyle=q;g.fillRect(0,0,128,128)});
const puff=canvas(128,128,(g)=>{const q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'#ffffffaa');q.addColorStop(.5,'#ffffff44');q.addColorStop(1,'#ffffff00');g.fillStyle=q;g.fillRect(0,0,128,128)});

/* ---- the hall ---- */
function hall(scene){
 const flames=[],R=15,H=14;
 const ft=blocks(128,128,[28,13,16],true);ft.wrapS=ft.wrapT=T.RepeatWrapping;ft.repeat.set(9,9);
 const floor=new T.Mesh(new T.PlaneGeometry(60,60).rotateX(-Math.PI/2),new T.MeshLambertMaterial({map:ft}));floor.position.y=-.5;floor.receiveShadow=true;scene.add(floor);
 const wt=blocks(128,64,[25,17,15],true);wt.wrapS=wt.wrapT=T.RepeatWrapping;wt.repeat.set(6,6);
 const wm=new T.MeshLambertMaterial({map:wt}),pm=new T.MeshLambertMaterial({color:'#6d5a48'}),gm=new T.MeshBasicMaterial({map:glass,color:'#9fb4d8',fog:false}),dm=new T.MeshLambertMaterial({color:'#4b3c30'});
 const arch=(w,h)=>s=>{s.moveTo(-w/2,0);s.lineTo(-w/2,h*.6);s.quadraticCurveTo(-w/2,h*.85,0,h);s.quadraticCurveTo(w/2,h*.85,w/2,h*.6);s.lineTo(w/2,0)};
 const win=new T.Shape();arch(2.3,7)(win);const wg=new T.ShapeGeometry(win,14),uv=wg.attributes.uv,wp=wg.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,wp.getX(i)/2.3+.5,wp.getY(i)/7);
 const fr=new T.Shape();arch(3.1,7.9)(fr);const hole=new T.Path();arch(2.3,7)(hole);const hp=hole.getPoints(14).map(p=>new T.Vector2(p.x,p.y+.4));fr.holes.push(new T.Path(hp));const fg=new T.ExtrudeGeometry(fr,{depth:.5,bevelEnabled:true,bevelSize:.08,bevelThickness:.08,bevelSegments:1,curveSegments:8});
 const cg=surf([[-.5,.95],[-.1,.95],[0,.8],[.25,.78],[.4,.6,.1],[9.3,.56,.1],[9.6,.75],[10,.95],[14,1.05]],{folds:8,seg:24});
 for(let s=0;s<4;s++){const W=new T.Group();W.rotation.y=s*Math.PI/2;scene.add(W);
  const w=new T.Mesh(new T.PlaneGeometry(R*2,H+1),wm);w.position.set(0,H/2-.5,-R);W.add(w);
  for(const x of[-7.6,0,7.6]){const g=new T.Mesh(wg,gm);g.position.set(x,2.4,-R+.12);const f=new T.Mesh(fg,pm);f.position.set(x,2,-R+.05);W.add(g,f);const l=new T.Mesh(box(3.4,.3,.9),pm);l.position.set(x,1.95,-R+.4);W.add(l)}
  for(const x of[-11.4,-3.8,3.8]){const c=new T.Mesh(cg,pm);c.position.set(x,0,-R+1.5);W.add(c);
   if(x!==-11.4||s%2){const b=new T.Mesh(surf([[0,.05],[.1,.1],[.35,.3],[.42,.32],[.42,.26],[.36,.2]],{seg:18}),dm);b.position.set(x,2.6,-R+2.45);W.add(b);const a=new T.Mesh(box(.1,.1,.8),dm);a.position.set(x,2.65,-R+2.1);W.add(a);
    const f=new T.Group();f.position.set(x,3.2,-R+2.45);W.add(f);for(let i=0;i<2;i++){const p=new T.Sprite(new T.SpriteMaterial({map:glow,color:['#ff7a1e','#ffb347','#fff0c0'][i],blending:T.AdditiveBlending,depthWrite:false,fog:false}));p.scale.setScalar([2.6,1,.5][i]);f.add(p)}flames.push(f)}}}
 join(scene);return flames}
/* join every still mesh that shares a material */
function join(scene){scene.updateMatrixWorld(true);const by=new Map(),old=[];scene.traverse(o=>{if(o.isMesh&&o.geometry.type!=='PlaneGeometry'||o.isMesh&&o.parent!==scene){old.push(o);(by.get(o.material)||by.set(o.material,[]).get(o.material)).push(o)}});
 for(const[m,l]of by){const p=[],n=[],u=[];for(const o of l){const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld),A=g.attributes;for(const v of A.position.array)p.push(v);for(const v of A.normal.array)n.push(v);if(m.map)for(const v of A.uv.array)u.push(v)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));if(m.map)g.setAttribute('uv',new T.Float32BufferAttribute(u,2));const j=new T.Mesh(g,m);j.matrixAutoUpdate=false;scene.add(j)}
 old.forEach(o=>o.parent.remove(o))}
return{make,carve,shards,broken,hall,marble,glow,puff,glass,surf,mat,box}})();
