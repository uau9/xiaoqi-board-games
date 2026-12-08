import {getGame} from './registry.js?v=0.4.0';
import {sameMove} from './common.js?v=0.4.0';
import {createProblemState} from './practice.js?v=0.4.0';
import {goalResult} from './problem-solver.js?v=0.4.0';

export function createPracticeSession(kind,problem){
  return{state:createProblemState(kind,problem),snapshots:[],moves:[],player:problem.goal.side,difficulty:'normal',remaining:problem.goal.maxPlies,withinGoal:false};
}
// Legal moves are always playable. Proof status is feedback, not input permission.
export function playPracticeMove(kind,session,problem,requested){
  const game=getGame(kind),move=game.legalMoves(session.state).find(candidate=>sameMove(candidate,requested));
  if(!move||session.state.result)throw new Error('这步不符合规则');
  const state=game.apply(session.state,move),remaining=session.remaining-1;
  state.result=goalResult(kind,state,problem.goal);
  const withinGoal=state.result?.winner===session.player&&remaining>=0;
  return{...session,state,moves:[...session.moves,move],snapshots:[...session.snapshots,session.state],remaining,withinGoal};
}
