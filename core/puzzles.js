import {chess} from './chess.js?v=0.3.0';

// A mate certificate quantifies over every legal defence; evaluations are not proofs.
export function mateMoves(state,attacker,remaining,cache=new Map()) {
  const cacheKey=chess.toFEN(state)+':'+attacker+':'+remaining;
  if(cache.has(cacheKey))return cache.get(cacheKey);
  const moves=chess.legalMoves(state),end=chess.outcome(state,moves);
  if(end)return end.winner===attacker?[{terminal:true}]:[];
  if(remaining<=0)return[];
  const winning=[];
  if(state.turn===attacker) {
    for(const move of moves)if(mateMoves(chess.apply(state,move),attacker,remaining-1,cache).length)winning.push(move);
  } else {
    let every=true;
    for(const move of moves)if(!mateMoves(chess.apply(state,move),attacker,remaining-1,cache).length){every=false;break;}
    if(every)winning.push(...moves);
  }
  cache.set(cacheKey,winning);return winning;
}
export function puzzleHint(state,remaining) {
  const move=mateMoves(state,1,remaining)[0];
  if(!move||move.terminal)return null;
  const next=chess.apply(state,move),end=chess.outcome(next);
  return{move,text:end?.winner===1?'这步将死：黑王被将军，而且没有任何合法应对。':chess.inCheck(next)?'先将军，限制黑王的应对；还需要核对所有逃路。':'先限制黑王的逃路，为下一步将死作准备。'};
}
