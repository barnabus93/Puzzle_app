// node tools/castle-chess-test.js: counts every possible line of play and compares with the published totals, then plays the levels against each other
const R=require('../castle-chess/chess-rules.js');
const fen=f=>{const[p,w,c,e]=f.split(' ');const b=Array(64).fill(0);p.split('/').forEach((r,y)=>{let x=0;for(const k of r)if(k>'0'&&k<'9')x+=+k;else{const v=' pnbrqk'.indexOf(k.toLowerCase());b[(7-y)*8+x++]=k<'a'?v:-v}});return{b,w:w==='w'?1:-1,c:[...'KQkq'].reduce((a,k,i)=>a|(c.includes(k)?1<<i:0),0),e:e==='-'?-1:'abcdefgh'.indexOf(e[0])+8*(e[1]-1),h:0}};
const perft=(g,d)=>{if(!d)return 1;let n=0;for(const m of R.legal(g)){const u=R.make(g,m);n+=perft(g,d-1);R.undo(g,m,u)}return n};
for(const[f,d,want]of[['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -',4,197281],['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -',3,97862],['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -',5,674624],['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -',4,422333],['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -',4,2103487]]){const n=perft(fen(f),d);console.log(n===want?'ok  ':'BAD ',n,want)}
const game=(a,b)=>{const g=R.start(),seen=[];for(let i=0;i<240;i++){const r=R.result(g,seen);if(r)return r==='mate'?-g.w:0;seen.push(R.key(g));R.make(g,R.think(g,g.w>0?a:b,seen))}return 0};
const match=(a,b,n)=>{let s=[0,0,0];for(let i=0;i<n;i++){const r=i%2?-game(b,a):game(a,b);s[r>0?0:r<0?2:1]++}console.log(a,'v',b,'win/draw/loss',s.join('/'))};
match('medium','easy',10);if(process.argv[2])match('hard','medium',+process.argv[2]);
for(const f of['8/8/8/4k3/8/8/8/1Q2K3 w - -','8/8/8/4k3/8/8/8/R3K3 w - -']){const g=fen(f),seen=[];let i=0;while(!R.result(g,seen)&&i++<140){seen.push(R.key(g));R.make(g,R.think(g,'hint',seen))}console.log('ending',R.result(g,seen),i)}
