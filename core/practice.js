import {chessPuzzles} from '../data/chess-puzzles.js?v=0.3.0';
import {xiangqiProblems,goProblems,goProblemAliases} from '../data/practice-problems.js?v=0.3.0';
import {getGame} from './registry.js?v=0.3.0';
import {positionKey} from './go.js?v=0.3.0';
export const problemSets={chess:chessPuzzles.map(p=>({...p,topic:p.topic,source:'小憩棋室原创编排',goal:{type:'mate',side:1,maxPlies:p.mateIn*2-1}})),xiangqi:xiangqiProblems,go9:goProblems};
export const normalizeProblemId=id=>goProblemAliases[id]||id;
export function createProblemState(kind,problem){
  const game=getGame(kind);if(kind!=='go9')return game.fromFEN(problem.fen);
  const state=game.create();state.board=problem.board.slice();state.turn=problem.goal.side;state.positions=[positionKey(state.board)];return state;
}
