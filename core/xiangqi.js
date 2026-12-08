import { base, step, inside, sideOf, result } from './common.js?v=0.2.0';
const VALUES={k:0,r:900,c:450,n:400,a:200,b:200,p:100};
const ORTHO=[[-1,0],[1,0],[0,-1],[0,1]];
const DIAG=[[-1,-1],[-1,1],[1,-1],[1,1]];
const palace=(r,c,side)=>c>=3&&c<=5&&(side===1?r>=7&&r<=9:r>=0&&r<=2);
const crossed=(r,side)=>side===1?r<=4:r>=5;
function pseudo(s) {
  const moves=[],side=s.turn;
  const add=(from,r,c)=>{if(inside(r,c,10,9)&&sideOf(s.board[r*9+c])!==side)moves.push({from,to:r*9+c});};
  for(let from=0;from<90;from++) {
    const piece=s.board[from];if(sideOf(piece)!==side)continue;
    const p=piece.toLowerCase(),r=Math.floor(from/9),c=from%9;
    if(p==='r'||p==='c') {
      for(const [dr,dc] of ORTHO) {
        let rr=r+dr,cc=c+dc,screen=false;
        while(inside(rr,cc,10,9)) {
          const target=s.board[rr*9+cc];
          if(p==='r') { if(sideOf(target)!==side)add(from,rr,cc);if(target)break; }
          else if(!screen) { if(!target)add(from,rr,cc);else screen=true; }
          else if(target) { if(sideOf(target)!==side)add(from,rr,cc);break; }
          rr+=dr;cc+=dc;
        }
      }
    } else if(p==='n') {
      for(const [dr,dc] of [[-2,-1],[-2,1],[2,-1],[2,1],[-1,-2],[1,-2],[-1,2],[1,2]]) {
        const leg=(r+(Math.abs(dr)===2?Math.sign(dr):0))*9+c+(Math.abs(dc)===2?Math.sign(dc):0);
        if(!s.board[leg])add(from,r+dr,c+dc);
      }
    } else if(p==='b') {
      for(const [dr,dc] of DIAG) {
        const rr=r+dr*2,cc=c+dc*2;
        if((side===1?rr>=5:rr<=4)&&!s.board[(r+dr)*9+c+dc])add(from,rr,cc);
      }
    } else if(p==='a') {
      for(const [dr,dc] of DIAG)if(palace(r+dr,c+dc,side))add(from,r+dr,c+dc);
    } else if(p==='k') {
      for(const [dr,dc] of ORTHO)if(palace(r+dr,c+dc,side))add(from,r+dr,c+dc);
      // Flying general is also used by check detection.
      let rr=r-side;
      while(inside(rr,c,10,9)) {const target=s.board[rr*9+c];if(target){if(target.toLowerCase()==='k'&&sideOf(target)===-side)add(from,rr,c);break;}rr-=side;}
    } else if(p==='p') {
      add(from,r-side,c);
      if(crossed(r,side)){add(from,r,c-1);add(from,r,c+1);}
    }
  }
  return moves;
}
export function inCheck(s,side=s.turn) {
  const at=s.board.indexOf(side===1?'K':'k');
  return at<0||pseudo({...s,turn:-side}).some(m=>m.to===at);
}
export function key(s){return s.board.map(x=>x||'.').join('')+':'+s.turn;}
export function apply(s,m,record=true) {
  const board=s.board.slice(),captured=board[m.to];board[m.to]=board[m.from];board[m.from]='';
  const next=step(s,board,m,{quiet:captured?0:s.quiet+1});
  next.history=record?[...s.history,key(next)]:s.history;
  next.checks=record?[...s.checks,{side:s.turn,check:inCheck(next,next.turn)}]:s.checks;
  return next;
}
export function legalMoves(s){return pseudo(s).filter(m=>s.board[m.to]?.toLowerCase()!=='k'&&!inCheck(apply(s,m,false),s.turn));}
export function outcome(s,moves=legalMoves(s)) {
  if(!moves.length)return result(-s.turn,inCheck(s)?'将死':'困毙');
  const current=s.history.at(-1),matches=[];
  s.history.forEach((k,i)=>{if(k===current)matches.push(i);});
  if(matches.length>=3) {
    const start=matches.at(-3),cycle=s.checks.slice(start);
    const checkers=[1,-1].filter(side=>{const actions=cycle.filter(x=>x.side===side);return actions.length&&actions.every(x=>x.check);});
    if(checkers.length===1)return result(-checkers[0],'单方连续长将判负（试玩规则）');
    return result(0,'三次重复局面（长捉等复杂裁定暂按和棋）');
  }
  if(s.quiet>=120)return result(0,'连续六十回合未吃子（试玩规则）');
  return null;
}
export function create() {
  const board=Array(90).fill('');
  [...'rnbakabnr'].forEach((p,i)=>board[i]=p);
  [...'RNBAKABNR'].forEach((p,i)=>board[81+i]=p);
  for(const i of [19,25])board[i]='c';
  for(const i of [64,70])board[i]='C';
  for(let c=0;c<9;c+=2){board[27+c]='p';board[54+c]='P';}
  const s=base('xiangqi',board,{quiet:0,history:[],checks:[]});s.history=[key(s)];return s;
}
export function fromFEN(fen){
  const [layout,turn='w']=fen.split(/\s+/),rows=layout.split('/'),board=[];
  if(rows.length!==10)throw new Error('象棋FEN应有十行');
  for(const row of rows){const before=board.length;for(const char of row){if(/[1-9]/.test(char))board.push(...Array(Number(char)).fill(''));else if(/[rnbakcpRNBAKCPheHE]/.test(char))board.push(({h:'n',H:'N',e:'b',E:'B'})[char]||char);else throw new Error('未知象棋棋子');}if(board.length-before!==9)throw new Error('象棋FEN每行应有九路');}
  if(board.filter(x=>x==='K').length!==1||board.filter(x=>x==='k').length!==1)throw new Error('象棋局面缺少将帅');
  const s=base('xiangqi',board,{turn:turn==='b'?-1:1,quiet:0,history:[],checks:[]});s.history=[key(s)];return s;
}
export function evaluate(s,side) {
  let score=0;
  for(let i=0;i<90;i++) {
    const p=s.board[i];if(!p)continue;
    const owner=sideOf(p),type=p.toLowerCase(),r=Math.floor(i/9),c=i%9;
    score+=owner*(VALUES[type]+(type==='p'?(crossed(r,owner)?100:0)+(owner===1?9-r:r)*4:type==='n'||type==='c'?20-Math.abs(4-c)*4:0));
  }
  return side*score;
}
export const xiangqi={id:'xiangqi',name:'中国象棋',rows:10,cols:9,sides:['红方','黑方'],create,fromFEN,legalMoves,apply,outcome,evaluate,key,inCheck,
  describe:m=>`${Math.floor(m.from/9)+1}行${m.from%9+1}路 → ${Math.floor(m.to/9)+1}行${m.to%9+1}路`,
  order:(s,m)=>(VALUES[s.board[m.to]?.toLowerCase()]||0)*10-(VALUES[s.board[m.from]?.toLowerCase()]||0)};
