import { base, step, inside, sideOf, result } from './common.js?v=0.2.0';

const KNIGHT = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const DIAGONAL = [[-1,-1],[-1,1],[1,-1],[1,1]];
const STRAIGHT = [[-1,0],[1,0],[0,-1],[0,1]];
const ALL = [...DIAGONAL, ...STRAIGHT];
const VALUES = { p:100, n:320, b:335, r:500, q:900, k:0 };
export const squareName = i => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
export const squareIndex = name => (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0]);

export function attacked(s, at, by) {
  const r = Math.floor(at / 8), c = at % 8;
  const has = (rr, cc, p) => inside(rr,cc,8) && s.board[rr*8+cc] === (by === 1 ? p.toUpperCase() : p);
  for (const dc of [-1,1]) if (has(r + by, c + dc, 'p')) return true;
  for (const [dr,dc] of KNIGHT) if (has(r+dr,c+dc,'n')) return true;
  for (const [dr,dc] of ALL) {
    let rr=r+dr, cc=c+dc, distance=1;
    while (inside(rr,cc,8)) {
      const p=s.board[rr*8+cc];
      if (p) {
        if (sideOf(p)===by && (p.toLowerCase()==='q' || (distance===1 && p.toLowerCase()==='k') || (dr*dc===0 ? p.toLowerCase()==='r' : p.toLowerCase()==='b'))) return true;
        break;
      }
      rr+=dr; cc+=dc; distance++;
    }
  }
  return false;
}
export function inCheck(s, side=s.turn) {
  const king=s.board.indexOf(side===1?'K':'k');
  return king < 0 || attacked(s,king,-side);
}
function pseudo(s) {
  const moves=[], side=s.turn;
  function add(from,to,extra={}) {
    if (s.board[to]?.toLowerCase()==='k') return;
    if (s.board[from].toLowerCase()==='p' && [0,7].includes(Math.floor(to/8))) {
      for(const promotion of ['q','r','b','n']) moves.push({from,to,promotion,...extra});
    } else moves.push({from,to,...extra});
  }
  for(let from=0;from<64;from++) {
    const p=s.board[from]; if(sideOf(p)!==side) continue;
    const type=p.toLowerCase(), r=Math.floor(from/8), c=from%8;
    if(type==='p') {
      const nr=r-side;
      if(inside(nr,c,8) && !s.board[nr*8+c]) {
        add(from,nr*8+c);
        if(r===(side===1?6:1) && !s.board[(r-2*side)*8+c]) add(from,(r-2*side)*8+c);
      }
      for(const dc of [-1,1]) if(inside(nr,c+dc,8)) {
        const to=nr*8+c+dc;
        if(sideOf(s.board[to])===-side) add(from,to);
        else if(to===s.ep && s.board[r*8+c+dc]===(side===1?'p':'P')) add(from,to,{enPassant:true});
      }
    } else if(type==='n' || type==='k') {
      for(const [dr,dc] of type==='n'?KNIGHT:ALL) if(inside(r+dr,c+dc,8)) {
        const to=(r+dr)*8+c+dc;
        if(sideOf(s.board[to])!==side) add(from,to);
      }
      const home=side===1?60:4, rook=side===1?'R':'r';
      if(type==='k' && from===home && !inCheck(s,side)) {
        for(const [right,delta,rookAt,gaps] of side===1 ? [['K',2,63,[61,62]],['Q',-2,56,[59,58,57]]] : [['k',2,7,[5,6]],['q',-2,0,[3,2,1]]]) {
          if(s.castling.includes(right) && s.board[rookAt]===rook && gaps.every(i=>!s.board[i]) && !attacked(s,home+Math.sign(delta),-side) && !attacked(s,home+delta,-side)) add(from,home+delta,{castle:true});
        }
      }
    } else {
      const dirs=type==='b'?DIAGONAL:type==='r'?STRAIGHT:ALL;
      for(const [dr,dc] of dirs) {
        let rr=r+dr, cc=c+dc;
        while(inside(rr,cc,8)) {
          const to=rr*8+cc;
          if(sideOf(s.board[to])===side) break;
          add(from,to);
          if(s.board[to]) break;
          rr+=dr; cc+=dc;
        }
      }
    }
  }
  return moves;
}
export function apply(s,m,record=true) {
  const board=s.board.slice(), p=board[m.from], captured=board[m.to];
  board[m.from]=''; board[m.to]=m.promotion?(s.turn===1?m.promotion.toUpperCase():m.promotion):p;
  if(m.enPassant) board[m.to+8*s.turn]='';
  if(m.castle) {
    const rookFrom=m.to>m.from?m.from+3:m.from-4, rookTo=m.to>m.from?m.from+1:m.from-1;
    board[rookTo]=board[rookFrom]; board[rookFrom]='';
  }
  let castling=s.castling;
  if(p==='K') castling=castling.replace(/[KQ]/g,'');
  if(p==='k') castling=castling.replace(/[kq]/g,'');
  for(const [at,right] of [[63,'K'],[56,'Q'],[7,'k'],[0,'q']]) if(m.from===at || m.to===at) castling=castling.replace(right,'');
  const next=step(s,board,m,{castling,ep:p.toLowerCase()==='p' && Math.abs(m.to-m.from)===16?(m.from+m.to)/2:-1,halfmove:p.toLowerCase()==='p'||captured||m.enPassant?0:s.halfmove+1});
  next.history=record?[...s.history,key(next)]:s.history;
  return next;
}
export function legalMoves(s) { return pseudo(s).filter(m=>!inCheck(apply(s,m,false),s.turn)); }
// FIDE repetition distinguishes en-passant only when that capture is legal.
export function key(s) {
  const legalEp=s.ep>=0 && pseudo(s).some(m=>m.enPassant&&!inCheck(apply(s,m,false),s.turn));
  return `${s.board.map(p=>p||'.').join('')}:${s.turn}:${s.castling}:${legalEp?s.ep:-1}`;
}
function insufficient(s) {
  const pieces=s.board.map((p,i)=>({p:p.toLowerCase(),i})).filter(x=>x.p && x.p!=='k');
  if(!pieces.length) return true;
  if(pieces.length===1 && ['b','n'].includes(pieces[0].p)) return true;
  return pieces.every(x=>x.p==='b') && new Set(pieces.map(x=>(Math.floor(x.i/8)+x.i%8)%2)).size===1;
}
export function outcome(s,moves=legalMoves(s)) {
  if(!moves.length) return inCheck(s)?result(-s.turn,'将死'):result(0,'逼和');
  if(insufficient(s)) return result(0,'双方均无可能将死的子力');
  // This prototype automatically accepts claimable draws for both players.
  if(s.halfmove>=100) return result(0,'五十回合规则（试玩版自动判和）');
  if(s.history.filter(k=>k===s.history.at(-1)).length>=3) return result(0,'三次重复局面（试玩版自动判和）');
  return null;
}
export function fromFEN(fen) {
  const [placement,turn='w',castling='-',ep='-',halfmove='0',fullmove='1']=fen.split(/\s+/);
  const board=[];
  for(const char of placement) {
    if(char==='/') continue;
    if(/[1-8]/.test(char)) board.push(...Array(Number(char)).fill(''));
    else if(/[prnbqkPRNBQK]/.test(char)) board.push(char);
    else throw new Error('不合法的 FEN');
  }
  if(board.length!==64 || board.filter(x=>x==='K').length!==1 || board.filter(x=>x==='k').length!==1) throw new Error('不合法的 FEN');
  const s=base('chess',board,{turn:turn==='w'?1:-1,castling:castling==='-'?'':castling,ep:ep==='-'?-1:squareIndex(ep),halfmove:Number(halfmove),ply:(Number(fullmove)-1)*2+(turn==='b'?1:0),history:[]});
  s.history=[key(s)]; return s;
}
export function toFEN(s) {
  const rows=[];
  for(let r=0;r<8;r++) {
    let row='',empty=0;
    for(let c=0;c<8;c++) { const p=s.board[r*8+c]; if(!p) empty++; else { if(empty) row+=empty; empty=0; row+=p; } }
    if(empty) row+=empty; rows.push(row);
  }
  return `${rows.join('/')} ${s.turn===1?'w':'b'} ${s.castling||'-'} ${s.ep<0?'-':squareName(s.ep)} ${s.halfmove} ${Math.floor(s.ply/2)+1}`;
}
export function evaluate(s,side) {
  let score=0;
  for(let i=0;i<64;i++) {
    const p=s.board[i]; if(!p) continue;
    const t=p.toLowerCase(), owner=sideOf(p), r=Math.floor(i/8), c=i%8;
    const center=7-Math.abs(3.5-r)-Math.abs(3.5-c), advance=owner===1?6-r:r-1;
    score+=owner*(VALUES[t]+(t==='p'?advance*7:t==='n'||t==='b'?center*7:t==='k'?-center*3:center*2));
  }
  return score*side;
}
export const chess = {
  id:'chess',name:'国际象棋',rows:8,cols:8,sides:['白方','黑方'],
  create:()=>fromFEN('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'),
  legalMoves,apply,outcome,evaluate,key,inCheck,fromFEN,toFEN,
  describe:m=>`${squareName(m.from)} → ${squareName(m.to)}${m.promotion?' 升变 '+({q:'后',r:'车',b:'象',n:'马'}[m.promotion]):''}`,
  order:(s,m)=>(VALUES[s.board[m.to]?.toLowerCase()]||0)*10-(VALUES[s.board[m.from]?.toLowerCase()]||0)+(m.promotion?8000:0)+(m.enPassant?1000:0)
};
