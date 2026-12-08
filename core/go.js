import {base,step,inside,result} from './common.js?v=0.2.0';
export function neighbors(i,size){const r=Math.floor(i/size),c=i%size;return [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].filter(([rr,cc])=>inside(rr,cc,size)).map(([rr,cc])=>rr*size+cc);}
export function group(board,at,size) {
  const side=board[at],stones=new Set([at]),liberties=new Set(),stack=[at];
  while(stack.length){for(const n of neighbors(stack.pop(),size)){if(!board[n])liberties.add(n);else if(board[n]===side&&!stones.has(n)){stones.add(n);stack.push(n);}}}
  return{stones:[...stones],liberties:[...liberties]};
}
export const positionKey=board=>board.map(x=>x===1?'b':x===-1?'w':'.').join('');
export function simulate(s,to) {
  if(s.phase!=='play'||!Number.isInteger(to)||to<0||to>=s.board.length||s.board[to])return null;
  const board=s.board.slice(),captured=[];board[to]=s.turn;
  for(const n of neighbors(to,s.size))if(board[n]===-s.turn){const g=group(board,n,s.size);if(!g.liberties.length){captured.push(...g.stones);g.stones.forEach(i=>board[i]=0);}}
  if(!group(board,to,s.size).liberties.length)return null;
  const key=positionKey(board);
  if(s.positions.includes(key))return null; // positional superko
  return{board,captured,key};
}
export function legalMoves(s) {
  if(s.phase!=='play')return[];
  const moves=[];for(let i=0;i<s.board.length;i++)if(simulate(s,i))moves.push({to:i});moves.push({pass:true});return moves;
}
export function apply(s,m) {
  if(m.pass)return step(s,s.board.slice(),m,{passes:s.passes+1,phase:s.passes>=1?'scoring':'play',dead:[]});
  const next=simulate(s,m.to);if(!next)throw new Error('该处不可落子：占位、自杀或全局同形');
  return step(s,next.board,{...m,captured:next.captured},{passes:0,positions:[...s.positions,next.key],captures:{...s.captures,[s.turn]:s.captures[s.turn]+next.captured.length},dead:[]});
}
export function score(s) {
  const board=s.board.map((p,i)=>s.dead.includes(i)?0:p),seen=new Set();let black=0,white=0,neutral=0;
  board.forEach(p=>{if(p===1)black++;else if(p===-1)white++;});
  for(let i=0;i<board.length;i++)if(!board[i]&&!seen.has(i)){
    const region=[i],border=new Set(),stack=[i];seen.add(i);
    while(stack.length)for(const n of neighbors(stack.pop(),s.size)){if(board[n])border.add(board[n]);else if(!seen.has(n)){seen.add(n);region.push(n);stack.push(n);}}
    if(border.size===1){if(border.has(1))black+=region.length;else white+=region.length;}else neutral+=region.length;
  }
  const margin=black-white-s.komi;
  return{black,white,komi:s.komi,neutral,margin,winner:margin>0?1:margin<0?-1:0};
}
export function toggleDead(s,at) {
  if(s.phase!=='scoring'||!s.board[at])return s;
  const stones=group(s.board,at,s.size).stones,dead=new Set(s.dead),remove=stones.every(i=>dead.has(i));
  stones.forEach(i=>remove?dead.delete(i):dead.add(i));return{...s,dead:[...dead]};
}
export function finish(s) {
  if(s.phase!=='scoring')throw new Error('双方停着后才可确认数子');
  const counted=score(s);return{...s,phase:'finished',counted,result:result(counted.winner,`中国数子法，${counted.winner===1?'黑':'白'}方胜 ${Math.abs(counted.margin)} 点`)};
}
export const resume=s=>({...s,phase:'play',passes:0,dead:[],result:null});
export function create(config={}) {
  if(config.size!==undefined&&config.size!==9)throw new Error('首版仅开放九路；十三路待验证后开放');
  const board=Array(81).fill(0);return base('go9',board,{size:9,komi:7.5,phase:'play',passes:0,captures:{1:0,'-1':0},positions:[positionKey(board)],dead:[]});
}
export function evaluate(s,side) {
  let value=0;const visited=new Set();
  s.board.forEach((p,i)=>{if(!p||visited.has(i))return;const g=group(s.board,i,s.size);g.stones.forEach(n=>visited.add(n));value+=p*(g.stones.length*12+Math.min(g.liberties.length,6)*4-(g.liberties.length===1?g.stones.length*18:0));});
  return value*side;
}
export const go9={id:'go9',name:'九路围棋',rows:9,cols:9,sides:['黑方','白方'],create,legalMoves,apply,outcome:s=>s.result,evaluate,
  key:s=>positionKey(s.board)+s.turn,describe:m=>m.pass?'停一手':`${'ABCDEFGHJ'[m.to%9]}${9-Math.floor(m.to/9)}`,simulate,score,toggleDead,finish,resume};
