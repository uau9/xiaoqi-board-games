import {clone,sameMove,VERSION} from './common.js?v=0.3.0';
import {getGame} from './registry.js?v=0.3.0';

export const SESSION_SCHEMA='xiaoqi.board-session.v1';
export function createSession(kind='chess',config={}) {
  const game=getGame(kind),player=config.player===-1?-1:1;
  return{schema:SESSION_SCHEMA,kind,player,difficulty:config.difficulty==='easy'?'easy':'normal',initial:game.create(config),state:game.create(config),moves:[],snapshots:[],updatedAt:Date.now()};
}
export function playMove(session,requested) {
  if(session.state.result)throw new Error('本局已经结束');
  if(session.kind==='go9'&&requested.action==='resume') {
    if(session.state.phase!=='scoring')throw new Error('当前不在数子阶段');
    return{...session,state:getGame('go9').resume(session.state),moves:[...session.moves,{action:'resume'}],snapshots:[...session.snapshots,session.state],updatedAt:Date.now()};
  }
  const game=getGame(session.kind),move=game.legalMoves(session.state).find(m=>sameMove(m,requested));
  if(!move)throw new Error('这步不符合规则');
  const state=game.apply(session.state,move);state.result=game.outcome(state);
  return{...session,state,moves:[...session.moves,move],snapshots:[...session.snapshots,session.state],updatedAt:Date.now()};
}
export function undoTurn(session) {
  if(!session.snapshots.length)return session;
  let count=1,index=session.snapshots.length-1;
  if(session.snapshots[index].turn!==session.player&&index>0){count=2;index--;}
  return{...session,state:clone(session.snapshots[index]),snapshots:session.snapshots.slice(0,index),moves:session.moves.slice(0,-count),updatedAt:Date.now()};
}
export function exportSession(session) {
  // Persist moves rather than all search/history snapshots. Separate key per game.
  const payload={schema:SESSION_SCHEMA,kind:session.kind,player:session.player,difficulty:session.difficulty,moves:session.moves,updatedAt:session.updatedAt};
  if(session.kind==='go9')payload.scoring={phase:session.state.phase,dead:session.state.dead};
  return clone(payload);
}
export function importSession(payload) {
  if(!payload||payload.schema!==SESSION_SCHEMA||!Array.isArray(payload.moves)||payload.moves.length>5000||![1,-1].includes(payload.player))throw new Error('存档格式或版本不受支持');
  let session=createSession(payload.kind,payload);
  for(const move of payload.moves)session=playMove(session,move);
  if(payload.kind==='go9'&&payload.scoring) {
    const {phase,dead}=payload.scoring;
    if(!['play','scoring','finished'].includes(phase)||!Array.isArray(dead)||dead.some(i=>!Number.isInteger(i)||!session.state.board[i]))throw new Error('数子记录已损坏');
    const game=getGame('go9');
    if(phase==='play'&&session.state.phase==='scoring')session.state=game.resume(session.state);
    else if(phase!==session.state.phase&&!(phase==='finished'&&session.state.phase==='scoring'))throw new Error('数子阶段不一致');
    if(phase!=='play') {
      // A dead group must be stored in its entirety, never as isolated pieces.
      let marked={...session.state,dead:[]};
      for(const i of dead)if(!marked.dead.includes(i))marked=game.toggleDead(marked,i);
      if(marked.dead.length!==new Set(dead).size)throw new Error('死子标记不完整');
      session.state=phase==='finished'?game.finish(marked):marked;
    }
  }
  session.updatedAt=payload.updatedAt||session.updatedAt;
  return session;
}
export function createController({kind='chess',config={},storage,onEvent=()=>{}}={}) {
  let session=createSession(kind,config),error=null;
  const storageKey=`xiaoqi.board-lab.v1.${kind}`;
  function emit(type,detail={}){onEvent({schemaVersion:VERSION,source:'board-games-lab',kind,type,...detail});}
  function persist(){try{storage?.set(storageKey,JSON.stringify(exportSession(session)));error=null;emit('saved');}catch{error='未保存，请勿关闭页面';emit('storage-error');}}
  if(storage)try{const saved=storage.get(storageKey);if(saved)session=importSession(JSON.parse(saved));}catch{error='旧存档无法读取，已保留原记录；新对局操作后会保存当前局';}
  return{
    get snapshot(){return clone(session);},get error(){return error;},
    move(move){session=playMove(session,move);persist();emit(session.state.result?'finished':'move',{move:clone(session.moves.at(-1)),result:session.state.result});return this.snapshot;},
    undo(){session=undoTurn(session);persist();emit('undo');return this.snapshot;},
    restart(config={}){session=createSession(kind,config);persist();emit('started');return this.snapshot;},
    updateGo(action,at){if(kind!=='go9')throw new Error('当前不是围棋');const game=getGame(kind);session=action==='resume'?playMove(session,{action:'resume'}):{...session,state:action==='dead'?game.toggleDead(session.state,at):action==='finish'?game.finish(session.state):session.state};persist();emit(action==='finish'?'finished':action,{result:session.state.result});return this.snapshot;},
    export(){return exportSession(session);},
    restore(payload){if(payload.kind!==kind)throw new Error('存档棋种不符');session=importSession(payload);persist();emit('restored');return this.snapshot;}
  };
}
