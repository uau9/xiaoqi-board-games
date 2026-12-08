import {go9,neighbors} from './go.js?v=0.4.0';
import {trueEye} from './go-search.js?v=0.4.0';

const NEIGHBORS=Array.from({length:81},(_,i)=>neighbors(i,9));
let hashSeed=0x752bac31;
function randomHash(){hashSeed^=hashSeed<<13;hashSeed^=hashSeed>>>17;hashSeed^=hashSeed<<5;return hashSeed>>>0;}
const HASH=Array.from({length:81},()=>[[randomHash(),randomHash()],[randomHash(),randomHash()]]);
function hashBoard(board){let a=0,b=0;for(let i=0;i<81;i++)if(board[i]){const pair=HASH[i][board[i]===1?0:1];a^=pair[0];b^=pair[1];}return[a>>>0,b>>>0];}
const hashKey=hash=>hash[0]+':'+hash[1];
function historyHashes(positions){return new Set(positions.map(text=>hashKey(hashBoard([...text].map(x=>x==='b'?1:x==='w'?-1:0)))));}
function chain(board,start){
  const color=board[start],seen=new Uint8Array(81),libSeen=new Uint8Array(81),stones=[start],libs=[];seen[start]=1;
  for(let index=0;index<stones.length;index++)for(const to of NEIGHBORS[stones[index]]){
    if(!board[to]){if(!libSeen[to]){libSeen[to]=1;libs.push(to);}}
    else if(board[to]===color&&!seen[to]){seen[to]=1;stones.push(to);}
  }
  return{stones,libs};
}
function play(board,side,to,hash,seen){
  if(board[to])return null;
  const next=board.slice(),nextHash=hash.slice(),captured=[];next[to]=side;
  const toggle=(at,color)=>{const pair=HASH[at][color===1?0:1];nextHash[0]=(nextHash[0]^pair[0])>>>0;nextHash[1]=(nextHash[1]^pair[1])>>>0;};
  toggle(to,side);
  for(const near of NEIGHBORS[to])if(next[near]===-side){const group=chain(next,near);if(!group.libs.length)for(const at of group.stones){captured.push(at);toggle(at,-side);next[at]=0;}}
  const own=chain(next,to);if(!own.libs.length)return null;
  const key=hashKey(nextHash);if(seen.has(key))return null;
  return{board:next,hash:nextHash,key,captured:captured.length,own};
}
function tactics(board,side){
  const seen=new Uint8Array(81),prior=new Float64Array(81);
  for(let at=0;at<81;at++)if(board[at]&&!seen[at]){
    const group=chain(board,at);for(const p of group.stones)seen[p]=1;
    if(group.libs.length===1)prior[group.libs[0]]+=board[at]===side?100+group.stones.length*35:140+group.stones.length*45;
    else if(group.libs.length===2)for(const p of group.libs)prior[p]+=board[at]===side?12:18;
  }
  return prior;
}
function moveRank(board,side,to,next,prior,ply){
  const ownEye=trueEye(board,to,side),r=Math.floor(to/9),c=to%9,edge=Math.min(r,c,8-r,8-c);
  const friendly=NEIGHBORS[to].filter(i=>board[i]===side).length;
  return prior[to]+next.captured*140+Math.min(next.own.libs.length,5)*5+(ply<12?(edge===2?15:edge===0?-12:0):0)+friendly*2-(next.own.libs.length===1?130+next.own.stones.length*15:0)-(ownEye?1200:0);
}
function choices(state,seen,limit=81){
  const prior=tactics(state.board,state.turn),list=[];
  for(let to=0;to<81;to++)if(!state.board[to]){
    const next=play(state.board,state.turn,to,state.hash,seen);if(next)list.push({to,next,rank:moveRank(state.board,state.turn,to,next,prior,state.ply)});
  }
  list.sort((a,b)=>b.rank-a.rank);
  const safe=list.filter(item=>item.rank>-80);
  if(state.ply>45&&(!safe.length||state.passes))list.push({pass:true,rank:!safe.length?50:-30});
  if(!list.length)list.push({pass:true,rank:0});
  return list.sort((a,b)=>b.rank-a.rank).slice(0,limit);
}
function nextState(state,item){return item.pass?{...state,turn:-state.turn,ply:state.ply+1,passes:state.passes+1}:{board:item.next.board,hash:item.next.hash,turn:-state.turn,ply:state.ply+1,passes:0};}
function areaMargin(board,komi){
  let b=0,w=komi;const visited=new Uint8Array(81);
  for(let i=0;i<81;i++){
    if(board[i]===1){b++;continue;}if(board[i]===-1){w++;continue;}if(visited[i])continue;
    const region=[i];visited[i]=1;let black=false,white=false;
    for(let j=0;j<region.length;j++)for(const n of NEIGHBORS[region[j]]){
      if(board[n]===1)black=true;else if(board[n]===-1)white=true;else if(!visited[n]){visited[n]=1;region.push(n);}
    }
    if(black&&!white)b+=region.length;else if(white&&!black)w+=region.length;
  }
  return b-w;
}
function rollout(start,initialSeen,rng,deadline){
  let state=start;const seen=new Set(initialSeen);
  for(let step=0;step<150&&state.passes<2;step++){
    if((step&15)===0&&Date.now()>=deadline)return null;
    const prior=tactics(state.board,state.turn),points=[];
    for(let to=0;to<81;to++)if(!state.board[to]&&prior[to]>=100)points.push(to);
    // Sample spatially across the board as well as urgent tactical points.
    for(let sample=0;sample<9;sample++)points.push(Math.floor(rng()*81));
    let best=null,value=-Infinity;
    for(const to of new Set(points)){
      if(state.board[to]||trueEye(state.board,to,state.turn))continue;
      const next=play(state.board,state.turn,to,state.hash,seen);if(!next)continue;
      const rank=moveRank(state.board,state.turn,to,next,prior,state.ply)+rng()*25;
      if(rank>value&&rank>-80){value=rank;best={to,next};}
    }
    if(!best){
      const available=choices(state,seen,8).filter(item=>!item.pass&&item.rank>-80&&!trueEye(state.board,item.to,state.turn));
      if(available.length)best=available[Math.floor(rng()*Math.min(available.length,3))];
    }
    if(best){seen.add(best.next.key);state=nextState(state,best);}else state=nextState(state,{pass:true});
  }
  return state.board;
}
// Search statistics use only simulations. No puzzle IDs, expected moves, or nets.
export function chooseGoMcts(source,options={}){
  const started=Date.now(),deadline=started+(options.timeMs??1500),maxVisits=Math.min(options.maxVisits??1200,options.maxNodes??Infinity);
  let seed=options.seed??(source.ply*7919+19791217),nodes=0;
  const rng=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296;};
  const rootState={board:Int8Array.from(source.board),hash:hashBoard(source.board),turn:source.turn,ply:source.ply,passes:source.passes};
  const originalSeen=historyHashes(source.positions),root={state:rootState,visits:0,sum:0,children:[],options:null};
  const makeNode=(state,move,rank)=>({state,move,rank,visits:0,sum:0,children:[],options:null});
  root.options=choices(rootState,originalSeen);
  for(let visit=0;visit<maxVisits&&Date.now()<deadline;visit++){
    let node=root;const path=[root],seen=new Set(originalSeen);
    while(node.state.passes<2){
      if(!node.options)node.options=choices(node.state,seen);
      const width=Math.min(node.options.length,4+Math.floor(Math.sqrt(node.visits+1)));
      if(node.children.length<width){
        const item=node.options[node.children.length],state=nextState(node.state,item);
        if(item.next)seen.add(item.next.key);
        const child=makeNode(state,item.pass?{pass:true}:{to:item.to},item.rank);node.children.push(child);node=child;path.push(node);nodes++;break;
      }
      let best=null,value=-Infinity;
      for(const child of node.children){
        const mean=child.visits?child.sum/child.visits:.5;
        const exploit=node.state.turn===source.turn?mean:1-mean;
        const score=exploit+1.15*Math.sqrt(Math.log(node.visits+2)/(child.visits+1))+.1*Math.tanh(child.rank/100)/(child.visits+1);
        if(score>value){value=score;best=child;}
      }
      if(!best)break;node=best;path.push(node);seen.add(hashKey(node.state.hash));
    }
    const finish=rollout(node.state,seen,rng,deadline);if(!finish)break;
    const margin=areaMargin(finish,source.komi)*source.turn;
    const reward=.5+.5*Math.tanh(margin/14);
    for(const item of path){item.visits++;item.sum+=reward;}
  }
  const legal=go9.legalMoves(source);
  const ranked=root.children.filter(child=>child.visits>0).sort((a,b)=>b.visits-a.visits||b.sum/b.visits-a.sum/a.visits);
  let move=ranked.find(child=>legal.some(m=>!!m.pass===!!child.move.pass&&m.to===child.move.to))?.move;
  if(!move){const item=root.options.find(item=>legal.some(m=>!!m.pass===!!item.pass&&m.to===item.to));move=item?.pass?{pass:true}:item?{to:item.to}:legal[0];}
  return{move:move||null,nodes,visits:root.visits,depth:null,elapsedMs:Date.now()-started,engine:'go-mcts-v3',rootCandidates:ranked.slice(0,5).map(child=>({move:child.move,visits:child.visits,mean:child.sum/child.visits}))};
}
// Differential validation surface for the fast simulation used inside search.
export function simulateGoSearchMove(source,to){
  if(source.phase!=='play'||!Number.isInteger(to)||to<0||to>80)return null;
  const result=play(Int8Array.from(source.board),source.turn,to,hashBoard(source.board),historyHashes(source.positions));
  return result?{board:Array.from(result.board),captured:result.captured}:null;
}
