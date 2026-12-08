import { base,step,inside,result } from './common.js?v=0.3.0';
const SIZE=15,DIRS=[[1,0],[0,1],[1,1],[1,-1]];
export function lineLength(s,at,side,dr,dc) {
  const r=Math.floor(at/SIZE),c=at%SIZE;let n=1;
  for(const sign of [-1,1]){let rr=r+dr*sign,cc=c+dc*sign;while(inside(rr,cc,SIZE)&&s.board[rr*SIZE+cc]===side){n++;rr+=dr*sign;cc+=dc*sign;}}
  return n;
}
export function outcome(s) {
  const at=s.lastMove?.to;
  if(at!==undefined&&DIRS.some(([dr,dc])=>lineLength(s,at,-s.turn,dr,dc)>=5))return result(-s.turn,'五子连线');
  return s.board.every(Boolean)?result(0,'棋盘已满'):null;
}
export const apply=(s,m)=>step(s,s.board.map((x,i)=>i===m.to?s.turn:x),m);
export const legalMoves=s=>s.board.flatMap((x,i)=>x?[]:[{to:i}]);
export function candidates(s) {
  if(!s.board.some(Boolean))return[{to:112}];
  const found=new Set();
  s.board.forEach((p,i)=>{if(!p)return;const r=Math.floor(i/SIZE),c=i%SIZE;for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++)if(inside(r+dr,c+dc,SIZE)&&!s.board[(r+dr)*SIZE+c+dc])found.add((r+dr)*SIZE+c+dc);});
  return [...found].map(to=>({to}));
}
export function potential(s,at,side) {
  let total=0;
  for(const [dr,dc] of DIRS) {
    const r=Math.floor(at/SIZE),c=at%SIZE;let n=1,open=0;
    for(const sign of [-1,1]){let rr=r+dr*sign,cc=c+dc*sign;while(inside(rr,cc,SIZE)&&s.board[rr*SIZE+cc]===side){n++;rr+=dr*sign;cc+=dc*sign;}if(inside(rr,cc,SIZE)&&!s.board[rr*SIZE+cc])open++;}
    total+=n>=5?1000000:!open?0:n===4?(open===2?100000:12000):n===3?(open===2?3000:300):n===2?(open===2?140:25):open*3;
  }
  return total;
}
export function evaluate(s,side) {
  let score=0;
  s.board.forEach((p,i)=>{if(p)score+=p*potential(s,i,p);});return score*side;
}
export const gomoku={id:'gomoku',name:'五子棋',rows:15,cols:15,sides:['黑方','白方'],create:()=>base('gomoku',Array(225).fill(0)),legalMoves,apply,outcome,evaluate,candidates,
  key:s=>s.board.join(',')+s.turn,describe:m=>`${'ABCDEFGHIJKLMNO'[m.to%15]}${15-Math.floor(m.to/15)}`,
  order:(s,m)=>potential(s,m.to,s.turn)+potential(s,m.to,-s.turn)*0.95};
