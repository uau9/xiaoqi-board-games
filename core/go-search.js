import {go9,group,neighbors,score} from './go.js?v=0.3.0';

function chains(state){
  const result=[],seen=new Set();
  for(let i=0;i<state.board.length;i++)if(state.board[i]&&!seen.has(i)){
    const item={...group(state.board,i,state.size),side:state.board[i]};item.stones.forEach(n=>seen.add(n));result.push(item);
  }
  return result;
}
export function trueEye(board,at,side,size=9){
  if(board[at]||neighbors(at,size).some(n=>board[n]!==side))return false;
  const r=Math.floor(at/size),c=at%size;let enemyDiagonals=0,edge=false;
  for(const [dr,dc]of [[-1,-1],[-1,1],[1,-1],[1,1]]){
    const rr=r+dr,cc=c+dc;if(rr<0||cc<0||rr>=size||cc>=size){edge=true;continue;}
    if(board[rr*size+cc]!==side)enemyDiagonals++;
  }
  return enemyDiagonals<=(edge?0:1);
}
export function hasTwoEyes(state,target){
  const at=target.find(i=>state.board[i]===state.board[target[0]]&&state.board[i]);
  if(at===undefined)return false;
  const owner=state.board[at],chain=group(state.board,at,state.size),members=new Set(chain.stones);
  if(!target.every(i=>members.has(i)))return false;
  return chain.liberties.filter(i=>trueEye(state.board,i,owner,state.size)&&neighbors(i,state.size).every(n=>members.has(n))).length>=2;
}
export function positionValue(state,side){
  let value=(state.captures[1]-state.captures[-1])*25;
  for(const chain of chains(state)){
    const n=chain.stones.length,libs=chain.liberties.length;
    const eyes=chain.liberties.filter(i=>trueEye(state.board,i,chain.side,state.size)).length;
    // A threatened enemy must never become negative material: otherwise the
    // evaluator perversely prefers keeping it in atari over actually capturing it.
    const material=n*25+Math.min(libs,7)*2-(libs===1?n*18+5:libs===2?n*4:0);
    value+=chain.side*(Math.max(0,material)+Math.min(eyes,2)*95);
  }
  // Short-range influence encourages enclosing useful space instead of chasing stones.
  for(let at=0;at<81;at++)if(!state.board[at]){
    const r=Math.floor(at/9),c=at%9;let b=6,w=6;
    for(let dr=-3;dr<=3;dr++)for(let dc=-3;dc<=3;dc++){
      const distance=Math.abs(dr)+Math.abs(dc);if(distance>3||!distance)continue;
      const rr=r+dr,cc=c+dc;if(rr<0||cc<0||rr>8||cc>8)continue;
      const stone=state.board[rr*9+cc];if(stone===1)b=Math.min(b,distance);if(stone===-1)w=Math.min(w,distance);
    }
    if(b<w)value+=b===1?9:3;else if(w<b)value-=w===1?9:3;
  }
  return value*side;
}
export function rankMove(state,move,simulation=go9.simulate(state,move.to)){
  if(move.pass)return -10000;
  if(!simulation)return -Infinity;
  const side=state.turn,own=group(simulation.board,move.to,9),adjacent=neighbors(move.to,9),seen=new Set();
  let rescue=0,threat=0,connections=0;
  for(const at of adjacent)if(state.board[at]&&!seen.has(at)){
    const chain=group(state.board,at,9);chain.stones.forEach(i=>seen.add(i));
    if(state.board[at]===side){connections++;if(chain.liberties.length===1&&own.liberties.length>1)rescue+=120+chain.stones.length*100;}
    else if(simulation.board[at]){const remaining=group(simulation.board,at,9);if(remaining.liberties.length===1)threat+=35+remaining.stones.length*6;}
  }
  const r=Math.floor(move.to/9),c=move.to%9,edge=Math.min(r,c,8-r,8-c),emptyOpening=state.ply<10;
  const opening=emptyOpening?(edge===2?22:edge===3?15:edge===0?-18:edge===1?-8:3):0;
  return simulation.captured.length*160+rescue+threat+Math.min(own.liberties.length,5)*5+Math.max(0,connections-1)*10+opening-(own.liberties.length===1?230+own.stones.length*20:0)-(trueEye(state.board,move.to,side)?1400:0);
}
function ordered(state,width){
  const list=[];
  for(let to=0;to<81;to++)if(!state.board[to]){const simulation=go9.simulate(state,to);if(simulation)list.push({move:{to},rank:rankMove(state,{to},simulation)});}
  list.sort((a,b)=>b.rank-a.rank);
  // Include pass once useful safe moves have been exhausted, not at an arbitrary ply.
  if(!list.length||list[0].rank<0)list.push({move:{pass:true},rank:0});
  return list.sort((a,b)=>b.rank-a.rank).slice(0,width);
}
export function chooseGoMove(state,options={}){
  const started=Date.now(),deadline=started+(options.timeMs??(options.difficulty==='easy'?200:1100));
  const maxNodes=options.maxNodes??5000,width=options.difficulty==='easy'?5:9,maxDepth=options.difficulty==='easy'?1:3;
  let nodes=0,depthDone=0,best=null,completedValue=-Infinity;
  const expired=Symbol('deadline');
  function check(){if(nodes>=maxNodes||Date.now()>=deadline)throw expired;}
  function value(s,depth,alpha,beta){
    nodes++;check();
    if(s.phase==='scoring'){const counted=score(s);return (counted.winner===s.turn?1:-1)*20000+counted.margin*s.turn;}
    if(depth===0)return positionValue(s,s.turn);
    let v=-Infinity;
    for(const {move}of ordered(s,width)){const candidate=-value(go9.apply(s,move),depth-1,-beta,-alpha);v=Math.max(v,candidate);alpha=Math.max(alpha,candidate);if(alpha>=beta)break;}
    return Number.isFinite(v)?v:positionValue(s,s.turn);
  }
  let roots=ordered(state,width);
  best=roots[0]?.move||{pass:true};
  for(let depth=1;depth<=maxDepth;depth++){
    try{
      let selected=roots[0]?.move,score=-Infinity;const ranked=[];
      for(const item of roots){check();const candidate=-value(go9.apply(state,item.move),depth-1,-Infinity,-score);ranked.push({...item,value:candidate});if(candidate>score){score=candidate;selected=item.move;}}
      if(selected){best=selected;completedValue=score;depthDone=depth;roots=ranked.sort((a,b)=>b.value-a.value);}
    }catch(error){if(error!==expired)throw error;break;}
  }
  return{move:best,nodes,depth:depthDone,elapsedMs:Date.now()-started,value:Number.isFinite(completedValue)?completedValue:null,engine:'go-tactical-v2'};
}
