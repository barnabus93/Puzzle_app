/* Castle Chess: the full rules of chess and the computer player. No drawing code. Also runs as a Web Worker.
   Pieces: 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king. Ivory is positive, red is negative.
   Square 0 is a1, 7 is h1, 63 is h8. A game is {b: board, w: 1 or -1 to move, c: castling bits KQkq, e: en passant square or -1, h: quiet half-moves}. */
(function(root){
const ORTH=[[1,0],[-1,0],[0,1],[0,-1]],DIAG=[[1,1],[1,-1],[-1,1],[-1,-1]],LEAP=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
// for every square: the squares met along each line, worked out once
const rays=dirs=>Array.from({length:64},(_,i)=>dirs.map(([y,x])=>{const o=[];for(let r=(i>>3)+y,c=(i&7)+x;r>=0&&c>=0&&r<8&&c<8;r+=y,c+=x)o.push(r*8+c);return o}).filter(a=>a.length));
const RO=rays(ORTH),RD=rays(DIAG),RA=RO.map((a,i)=>a.concat(RD[i])),KN=rays(LEAP).map(a=>a.map(l=>l[0])),KI=RA.map(a=>a.map(l=>l[0]));
const start=()=>({b:[4,2,3,5,6,3,2,4,1,1,1,1,1,1,1,1,...Array(32).fill(0),-1,-1,-1,-1,-1,-1,-1,-1,-4,-2,-3,-5,-6,-3,-2,-4],w:1,c:15,e:-1,h:0});
const copy=g=>({...g,b:g.b.slice()});
const key=g=>g.b.join()+g.w+'/'+g.c+'/'+g.e;

/* is square s attacked by side w? */
function hit(b,s,w){
 for(const j of KN[s])if(b[j]===2*w)return true;
 for(const j of KI[s])if(b[j]===6*w)return true;
 const c=s&7,r=(s>>3)-w;if(r>=0&&r<8){if(c>0&&b[r*8+c-1]===w)return true;if(c<7&&b[r*8+c+1]===w)return true}
 for(const l of RO[s])for(const j of l){const p=b[j];if(p){if(p===4*w||p===5*w)return true;break}}
 for(const l of RD[s])for(const j of l){const p=b[j];if(p){if(p===3*w||p===5*w)return true;break}}
 return false}
const check=(g,w)=>hit(g.b,g.b.indexOf(6*w),-w);
/* every move that follows the piece's pattern; may still leave the king in check */
function pseudo(g,caps){const{b,w}=g,o=[];
 for(let f=0;f<64;f++){const p=b[f]*w;if(p<=0)continue;
  if(p===1){const r=f>>3,c=f&7,last=r===(w>0?6:1),t=f+8*w,add=(t,x)=>{if(last)for(const q of[5,4,3,2])o.push({f,t,x,q});else o.push({f,t,x})};
   if(!b[t]&&(!caps||last)){add(t,0);if(!caps&&r===(w>0?1:6)&&!b[t+8*w])o.push({f,t:t+8*w,x:0})}
   for(const d of[-1,1])if(c+d>=0&&c+d<8){if(b[t+d]*w<0)add(t+d,-b[t+d]*w);else if(t+d===g.e)o.push({f,t:t+d,x:1,ep:f+d})}
  }else if(p===2||p===6){for(const t of(p===2?KN:KI)[f]){const v=b[t]*w;if(v<0||!v&&!caps)o.push({f,t,x:-v||0})}
   if(p===6&&!caps){const k=w>0?1:4,h=w>0?0:56;// castling: nothing between, and the king never crosses an attacked square
    if(f===h+4&&g.c&(k|k*2)&&!hit(b,f,-w)){
     if(g.c&k&&b[h+7]===4*w&&!b[h+5]&&!b[h+6]&&!hit(b,h+5,-w)&&!hit(b,h+6,-w))o.push({f,t:h+6,x:0,ca:[h+7,h+5]});
     if(g.c&k*2&&b[h]===4*w&&!b[h+1]&&!b[h+2]&&!b[h+3]&&!hit(b,h+3,-w)&&!hit(b,h+2,-w))o.push({f,t:h+2,x:0,ca:[h,h+3]})}}
  }else for(const l of(p===3?RD:p===4?RO:RA)[f])for(const t of l){const v=b[t]*w;if(v>0)break;if(v<0){o.push({f,t,x:-v});break}if(!caps)o.push({f,t,x:0})}}
 return o}
const KEEP=Array(64).fill(15);KEEP[0]=13;KEEP[7]=14;KEEP[4]=12;KEEP[56]=7;KEEP[63]=11;KEEP[60]=3;
function make(g,m){const b=g.b,p=b[m.f],u={v:b[m.t],c:g.c,e:g.e,h:g.h};b[m.t]=m.q?m.q*g.w:p;b[m.f]=0;if(m.ep!==undefined)b[m.ep]=0;if(m.ca){b[m.ca[1]]=b[m.ca[0]];b[m.ca[0]]=0}
 g.c&=KEEP[m.f]&KEEP[m.t];g.e=-1;if(p===g.w&&Math.abs(m.t-m.f)===16){const t=m.t,c=t&7;if(c>0&&b[t-1]===-g.w||c<7&&b[t+1]===-g.w)g.e=(m.f+m.t)/2}
 g.h=p===g.w||m.x?0:g.h+1;g.w=-g.w;return u}
function undo(g,m,u){const b=g.b;g.w=-g.w;b[m.f]=m.q?g.w:b[m.t];b[m.t]=u.v;if(m.ep!==undefined)b[m.ep]=-g.w;if(m.ca){b[m.ca[0]]=b[m.ca[1]];b[m.ca[1]]=0}g.c=u.c;g.e=u.e;g.h=u.h}
function legal(g){const w=g.w;return pseudo(g).filter(m=>{const u=make(g,m),ok=!check(g,w);undo(g,m,u);return ok})}
const from=(g,i)=>legal(g).filter(m=>m.f===i);
/* squares a piece threatens right now, whoever's turn it is */
function reach(g,i){const b=g.b,p=b[i],w=Math.sign(p),k=Math.abs(p);if(k===1){const o=[],t=i+8*w,c=i&7;if(c>0)o.push(t-1);if(c<7)o.push(t+1);return o}if(k===2)return KN[i];if(k===6)return KI[i];
 const o=[];for(const l of(k===3?RD:k===4?RO:RA)[i])for(const t of l){o.push(t);if(b[t])break}return o}
/* seen = keys of all earlier positions. Gives null while the game goes on. */
function result(g,seen=[]){if(!legal(g).length)return check(g,g.w)?'mate':'stalemate';
 const n=[0,0,0,0,0,0,0];let minor=0;const col=[];g.b.forEach((p,i)=>{const k=Math.abs(p);n[k]++;if(k===3)col.push((i+(i>>3))&1)});minor=n[2]+n[3];
 if(!n[1]&&!n[4]&&!n[5]&&(minor<2||!n[2]&&new Set(col).size<2))return'bare';
 if(g.h>=100)return'fifty';const k=key(g);if(seen.filter(s=>s===k).length>=2)return'repeat';return null}

/* ---------- the computer player ---------- */
const VAL=[0,100,320,330,500,900,0];
const T=[null,// how good each square is, seen from ivory's side with row 8 first
[0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
[-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
[-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
[0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
[-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
[-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20]];
const mid=i=>Math.abs((i>>3)-3.5)+Math.abs((i&7)-3.5);
function score(g){const b=g.b;let s=0,army=[0,0],K=[0,0];for(let i=0;i<64;i++){const p=b[i];if(!p)continue;const k=p>0?p:-p;if(k===6){K[p>0?0:1]=i;continue}if(k>1)army[p>0?0:1]+=VAL[k];s+=p>0?VAL[k]+T[k][i^56]:-VAL[k]-T[k][i]}
 const end=army[0]+army[1]<2600;s+=end?(mid(K[1])-mid(K[0]))*8:T[6][K[0]^56]-T[6][K[1]];
 // with a won ending, push the bare king to the edge and walk up to it
 if(end&&Math.abs(s)>350){const l=s>0?1:0,d=Math.abs((K[0]>>3)-(K[1]>>3))+Math.abs((K[0]&7)-(K[1]&7));s+=(l?1:-1)*(mid(K[l])*12+(14-d)*6)}
 return s*g.w}
let stop=0,nodes=0;const OUT={};
const order=(L,first)=>{for(const m of L)m.o=(m===first?1e6:0)+(m.x?1000+VAL[m.x]*10:0)+(m.q===5?9000:0);return L.sort((a,b)=>b.o-a.o)};
function calm(g,a,z){if(!(++nodes&511)&&Date.now()>stop)throw OUT;const s=score(g);if(s>=z)return s;if(s>a)a=s;const w=g.w;
 for(const m of order(pseudo(g,true))){const u=make(g,m);if(check(g,w)){undo(g,m,u);continue}let v;try{v=-calm(g,-z,-a)}finally{undo(g,m,u)}if(v>=z)return v;if(v>a)a=v}return a}
function search(g,d,a,z,ply){if(!(++nodes&511)&&Date.now()>stop)throw OUT;const w=g.w,ck=check(g,w);if(ck&&ply<12)d++;if(d<=0)return calm(g,a,z);if(g.h>=100)return 0;let any=false;
 for(const m of order(pseudo(g))){const u=make(g,m);if(check(g,w)){undo(g,m,u);continue}any=true;let v;try{v=-search(g,d-1,-z,-a,ply+1)}finally{undo(g,m,u)}if(v>=z)return v;if(v>a)a=v}
 return any?a:ck?-90000+ply:0}
function ranked(g,depth,ms,seen,wide){stop=Date.now()+ms;g=copy(g);let L=order(legal(g)).map(m=>({m,v:0}));
 try{for(let d=1;d<=depth;d++){let a=-1e6;const now=[];for(const e of L){const u=make(g,e.m);let v;try{v=seen.includes(key(g))?0:-search(g,d-1,-1e6,wide?1e6:-a,1)}finally{undo(g,e.m,u)}now.push({m:e.m,v});if(v>a)a=v}
   L=now.sort((x,y)=>y.v-x.v);if(a>80000)break}}catch(e){if(e!==OUT)throw e}
 return L}
/* level: easy makes plenty of mistakes, medium looks a move ahead, hard thinks for a second or so */
function think(g,level,seen=[],rnd=Math.random){const all=legal(g);if(!all.length)return null;
 if(level==='easy'){if(rnd()<.45)return all[rnd()*all.length|0];return ranked(g,1,400,seen,true).map(e=>({m:e.m,v:e.v+(rnd()-.5)*260})).sort((a,b)=>b.v-a.v)[0].m}
 if(level==='medium'){if(rnd()<.06)return all[rnd()*all.length|0];return ranked(g,2,1200,seen,true).map(e=>({m:e.m,v:e.v+(rnd()-.5)*50})).sort((a,b)=>b.v-a.v)[0].m}
 if(key(g)===key(start()))return all.find(m=>m.t===(rnd()<.5?28:27));
 return ranked(g,level==='hint'?4:12,level==='hint'?700:1300,seen,false)[0].m}
const R={start,copy,key,check,legal,from,reach,make,undo,result,think,score};
if(typeof module!=='undefined')module.exports=R;
else if(typeof window==='undefined'&&typeof importScripts==='function')self.onmessage=e=>{const{id,g,level,seen}=e.data;self.postMessage({id,m:think(g,level,seen)})};
else root.ChessRules=R;
})(this);
