import {getGame} from './registry.js';
import {group,neighbors} from './go.js';

function goRank(game,s,m) {
  if(m.pass)return -9999;
  const next=game.simulate(s,m.to),own=group(next.board,m.to,s.size);
  const adjacent=neighbors(m.to,s.size),friendly=adjacent.filter(i=>s.board[i]===s.turn);
  const fillsEye=adjacent.every(i=>s.board[i]===s.turn) && !next.captured.length;
  const r=Math.floor(m.to/9),c=m.to%9;
  let rescue=0,pressure=0;
  const seen=new Set();
  for(const i of adjacent)if(s.board[i]&&!seen.has(i)) {
    const g=group(s.board,i,s.size);g.stones.forEach(x=>seen.add(x));
    if(s.board[i]===s.turn&&g.liberties.length===1&&own.liberties.length>1)rescue+=g.stones.length*90;
    if(s.board[i]===-s.turn){const remaining=g.stones.find(x=>next.board[x]);if(remaining!==undefined&&group(next.board,remaining,9).liberties.length===1)pressure+=30;}
  }
  return next.captured.length*150+rescue+pressure+Math.min(own.liberties.length,5)*5-(own.liberties.length===1?160:0)-(fillsEye?220:0)+(4-Math.max(Math.abs(4-r),Math.abs(4-c)))*3+friendly.length*2;
}
export function chooseMove(kind,state,options={}) {
  const game=getGame(kind),difficulty=options.difficulty||'normal';
  const started=Date.now(),budget=options.timeMs??(difficulty==='easy'?250:1000),deadline=started+budget;
  let nodes=0,completedDepth=0;
  const legal=game.legalMoves(state);
  if(state.result||game.outcome(state,legal)||!legal.length)return{move:null,nodes,depth:0,elapsedMs:Date.now()-started};
  if(kind==='go9') {
    const ranked=legal.filter(m=>!m.pass).map(m=>({move:m,value:goRank(game,state,m)})).sort((a,b)=>b.value-a.value);
    let move=ranked[0]?.move||{pass:true};
    // Accept a pass only near a settled board, or if no useful safe move remains.
    if(state.passes && (state.ply>40 || !ranked.length))move={pass:true};
    else if(state.ply>60 && ranked[0]?.value<8)move={pass:true};
    if(difficulty==='normal'&&!move.pass) {
      for(const item of ranked.slice(0,8)) {
        if(Date.now()>deadline)break;
        const next=game.apply(state,item.move),own=group(next.board,item.move.to,9);
        let worst=0;
        if(own.liberties.length<=2)for(const liberty of own.liberties){const reply=game.simulate(next,liberty);nodes++;if(reply)worst=Math.max(worst,reply.captured.length*120);}
        item.value-=worst;
      }
      ranked.sort((a,b)=>b.value-a.value);move=ranked[0]?.move||{pass:true};
    }
    return{move,nodes,depth:difficulty==='normal'?2:1,elapsedMs:Date.now()-started};
  }
  const TIMEOUT=Symbol('search deadline');
  const maxNodes=options.maxNodes??(difficulty==='easy'?3500:24000);
  const maxDepth=options.depth??(difficulty==='easy'?2:kind==='gomoku'?4:4);
  function checkTime(){if(nodes>maxNodes||Date.now()>=deadline)throw TIMEOUT;}
  function candidates(s,moves) {
    const list=kind==='gomoku'?game.candidates(s):moves;
    list.sort((a,b)=>game.order(s,b)-game.order(s,a));
    return kind==='gomoku'?list.slice(0,14):list;
  }
  function terminalValue(s,end,ply){return end.winner===0?0:end.winner===s.turn?100000000-ply:-100000000+ply;}
  function negamax(s,depth,alpha,beta,ply) {
    nodes++;if((nodes&63)===0)checkTime();
    const moves=kind==='gomoku'?game.candidates(s):game.legalMoves(s),end=game.outcome(s,moves);
    if(end)return terminalValue(s,end,ply);
    if(depth===0)return game.evaluate(s,s.turn);
    let value=-Infinity;
    for(const m of candidates(s,moves)) {
      const score=-negamax(game.apply(s,m),depth-1,-beta,-alpha,ply+1);
      value=Math.max(value,score);alpha=Math.max(alpha,score);if(alpha>=beta)break;
    }
    return value;
  }
  let roots=candidates(state,legal),best=roots[0],bestValue=-Infinity;
  // Always resolve immediate wins and forced gomoku blocks before bounded search.
  if(kind==='gomoku') {
    const wins=roots.filter(m=>game.outcome(game.apply(state,m))?.winner===state.turn);
    if(wins.length)return{move:wins[0],nodes,depth:1,elapsedMs:Date.now()-started};
    const threats=game.candidates({...state,turn:-state.turn}).filter(m=>game.outcome(game.apply({...state,turn:-state.turn},m))?.winner===-state.turn);
    if(threats.length===1)return{move:threats[0],nodes,depth:1,elapsedMs:Date.now()-started};
  }
  for(let depth=1;depth<=maxDepth;depth++) {
    try {
      let iterationBest=roots[0],value=-Infinity;
      const evaluated=[];
      for(const move of roots){checkTime();const score=-negamax(game.apply(state,move),depth-1,-Infinity,-value,1);evaluated.push({move,score});if(score>value){value=score;iterationBest=move;}}
      best=iterationBest;bestValue=value;completedDepth=depth;roots=evaluated.sort((a,b)=>b.score-a.score).map(x=>x.move);
      if(bestValue>99900000)break;
    }catch(error){if(error!==TIMEOUT)throw error;break;}
  }
  return{move:best,nodes,depth:completedDepth,elapsedMs:Date.now()-started};
}
