import {getGame} from './registry.js?v=0.4.0';
import {sameMove,result} from './common.js?v=0.4.0';
import {group} from './go.js?v=0.4.0';
import {hasTwoEyes,rankMove} from './go-search.js?v=0.4.0';

export function goalResult(kind,state,goal){
  if(kind!=='go9')return getGame(kind).outcome(state);
  const target=goal.target||[],targetSide=goal.type==='capture'?-goal.side:goal.side;
  const remaining=target.filter(at=>state.board[at]===targetSide);
  if(goal.type==='capture'&&!remaining.length)return result(goal.side,'目标棋块已被提走');
  if(goal.type==='live'&&remaining.length!==target.length)return result(-goal.side,'目标棋块未能完整存活');
  if(goal.type==='live'&&hasTwoEyes(state,target))return result(goal.side,'目标棋块形成两个独立真眼');
  if(goal.type==='capture'&&remaining.length&&hasTwoEyes(state,remaining))return result(-goal.side,'目标棋块已有两个独立真眼');
  return null;
}
// No answer file is imported. Every defence is considered; there is no beam cutoff.
// A horizon or time/node limit produces unknown, never a fake winning certificate.
export function solveProblem(kind,state,goal,options={}){
  const game=getGame(kind),started=Date.now(),deadline=started+(options.timeMs??1500),limit=options.maxNodes??80000;
  const attacker=goal.side??state.turn,maxPlies=options.maxPlies??goal.maxPlies??5;
  let nodes=0;const expired=Symbol('limit'),cache=new Map();
  function visit(s,depth){
    nodes++;if(nodes>limit||Date.now()>=deadline)throw expired;
    const end=goalResult(kind,s,goal);if(end)return{status:end.winner===attacker?'solved':'refuted',line:[]};
    if(depth<=0||s.phase==='scoring')return{status:'unknown',line:[]};
    const history=kind==='go9'?s.positions.join(';'):s.history.join(';');
    const key=game.key(s)+':'+depth+':'+history;
    if(cache.has(key))return cache.get(key);
    let moves=game.legalMoves(s);
    const focus=new Set(),scanned=new Set();
    if(kind==='go9')for(const at of goal.target)if(s.board[at]&&!scanned.has(at)){const chain=group(s.board,at,9);chain.stones.forEach(i=>scanned.add(i));chain.liberties.forEach(i=>focus.add(i));}
    const ranked=moves.map(move=>({move,rank:kind==='go9'?rankMove(s,move)+(focus.has(move.to)?10000:0):game.order(s,move)+(game.inCheck(game.apply(s,move,false),-s.turn)?100000:0)}));
    moves=ranked.sort((a,b)=>b.rank-a.rank).map(item=>item.move);
    if(options.rootMove&&s===state)moves=moves.filter(m=>sameMove(m,options.rootMove));
    if(!moves.length)return{status:'refuted',line:[]};
    const attacking=s.turn===attacker;let unknown=false,longest=[];
    for(const move of moves){
      const child=visit(game.apply(s,move),depth-1),line=[move,...child.line];
      if(attacking&&child.status==='solved'){const answer={status:'solved',line};cache.set(key,answer);return answer;}
      if(!attacking&&child.status==='refuted'){const answer={status:'refuted',line};cache.set(key,answer);return answer;}
      if(child.status==='unknown')unknown=true;
      if(line.length>longest.length)longest=line;
    }
    const answer={status:unknown?'unknown':attacking?'refuted':'solved',line:longest};cache.set(key,answer);return answer;
  }
  let answer;
  try{answer=visit(state,maxPlies);}catch(error){if(error!==expired)throw error;answer={status:'unknown',line:[]};}
  return{...answer,move:answer.status==='solved'?answer.line[0]||null:null,nodes,elapsedMs:Date.now()-started,maxPlies,engine:'bounded-proof-v1',completeDefences:answer.status==='solved'};
}
