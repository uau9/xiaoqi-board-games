import {games,getGame} from './core/registry.js?v=0.4.0';
import {createController} from './core/session.js?v=0.4.0';
import {sideOf} from './core/common.js?v=0.4.0';
import {browserStorage,createBrowserAI,createBrowserProblemSolver} from './adapters/browser.js?v=0.4.0';
import {renderBoard} from './ui/board.js?v=0.4.0';
import {problemSets,normalizeProblemId} from './core/practice.js?v=0.4.0';
import {createPracticeSession,playPracticeMove} from './core/practice-session.js?v=0.4.0';
import {createMovePacer} from './ui/pacing.js?v=0.4.0';
import {phasePresentation} from './ui/presentation.js?v=0.4.0';

const $=id=>document.getElementById(id);
const guides={
  chess:{subtitle:'CHESS / 01',title:'先看清，再落子。',copy:'先看王是否安全，再留意没有保护的棋子。选中自己的棋子，圆点就是可以走到的位置。',tags:['白方先行','王不可被吃','四种升变'],rules:['白方先行。王、后、车、象、马、兵各按自己的规则走，不能让自己的王受到攻击。将军时必须应将；被将军且没有合法走法为将死，没有被将军但无棋可走为逼和。','支持王车易位、吃过路兵、升变为后／车／象／马。三次重复局面和五十回合规则，在试玩版中为双方自动判和，不单独弹出申请。','无子力将死的常见局面自动和棋；其他罕见死局尚未穷尽判定。电脑是传统搜索陪练，尚未标定等级分。提示展示建议走法，不保证最优。','基础残局为20道王后／王车配合杀王题，覆盖一步与两步将杀。每题所有合法防守均经程序核查；接受不同的正确走法。尚不支持任意摆题求解。']},
  xiangqi:{subtitle:'XIANGQI / 02',title:'照顾好你的将帅。',copy:'先观察对方的车、马、炮，再安排进攻。选中棋子查看走法，别忘了马腿、象眼与将帅照面。',tags:['红方先行','马腿与象眼','将帅不照面'],rules:['红先黑后。车走直线，马走日但不能蹩腿，炮隔一个棋子吃子，相象不能过河、不能塞眼，仕士和将帅不能离开九宫。兵卒过河后可横走，不能后退。','将帅不能照面，不能走出让自己被将军的棋。将死和困毙均判负。单方连续长将在三次重复时判负；其他重复局面暂按和棋。','试玩版未实现完整竞赛规则中的长捉、长兑、复杂循环责任裁定。连续六十回合未吃子自动和棋，不能作为正式比赛裁判。电脑难度与棋力尚待真人测试。']},
  gomoku:{subtitle:'GOMOKU / 03',title:'进攻之前，先看防守。',copy:'留意连续的三子与四子。自己有机会时，也别忘了对手可能只差一步。',tags:['黑方先行','自由规则','五子或以上获胜'],rules:['采用15×15自由五子棋规则，黑方先行。横、竖、斜任意方向连成五子或以上即获胜。','本版没有三三、四四、长连等禁手，也没有交换开局规则。长连同样获胜。与专业连珠规则不同。','电脑会优先处理直接获胜和单个必挡点，再在有限候选中搜索。复杂连续威胁并不保证全部看清。']},
  go9:{subtitle:'GO / 04',title:'先认清一块棋的气。',copy:'黑先白后，黑贴7.5目。没有气的整块棋会被提走。双方停一手后，标记死子，再确认数子。',tags:['九路棋盘','黑贴7.5','全局同形禁着'],rules:['首版仅开放9×9，黑方先行，黑贴7.5目。相邻棋子连接为一块；一块棋没有气时被提走。禁止自杀，并采用全局同形禁着，避免劫争循环。','采用中国数子法：活子加围住的空点，白方再加7.5点。双方连续停着后，点击整块棋标记／取消死子，核对后确认数子。对死活有疑问可继续落子。','死子由你核对，电脑不会可靠裁定所有死活、双活或复杂劫争。数子结果以你的死子标记为前提；电脑仅为入门陪练。','十三路围棋暂未开放。棋盘参数和接入接口已预留，验证后再开放入口。']}
};
const controllers=new Map();
const pacer=createMovePacer();
let kind=games[new URL(location.href).searchParams.get('game')]?new URL(location.href).searchParams.get('game'):'chess';
let mode='play',selected=-1,hint=null,note='',flipped=false,busy=false,job=null,replay=-1,puzzleIndex=0,puzzle=null,pendingProof=null;
let practiceFeedback='';
let screen=new URL(location.href).searchParams.has('game')?'play':'home',notifiedPhase='',resumeKind=null;
const problems=()=>problemSets[kind]||[];
const currentProblem=()=>problems()[puzzleIndex];
let completed=[];
try{const value=JSON.parse(localStorage.getItem('xiaoqi.board-lab.v1.puzzles')||'[]');if(Array.isArray(value))completed=[...new Set(value.map(normalizeProblemId))].filter(x=>Object.values(problemSets).flat().some(p=>p.id===x));}catch{}
function emitHost(event){window.dispatchEvent(new CustomEvent('xiaoqi-board-event',{detail:event}));}
function controller(id=kind){if(!controllers.has(id))controllers.set(id,createController({kind:id,storage:browserStorage,onEvent:emitHost}));return controllers.get(id);}
function live(){return mode==='puzzle'?puzzle:controller().snapshot;}
function displayState(){const session=live();return replay>=0?[...session.snapshots,session.state][replay]:session.state;}
function sideName(side){return getGame(kind).sides[side===1?0:1];}
function stop(){ai.cancel();solver.cancel();pacer.cancel();pendingProof=null;busy=false;job=null;}
function resetView(){selected=-1;hint=null;note='';replay=-1;}
const ai=createBrowserAI(result=>{
  const purpose=job;
  if(!result.move){busy=false;job=null;note='当前没有可用的电脑走法。';render();return;}
  if(purpose==='hint'){busy=false;job=null;hint=result.move;note=result.move.pass?'建议停一手，检查是否已没有需要继续争夺的地方。':`可以考虑 ${getGame(kind).describe(result.move)}。这是有限搜索建议，请再观察对方应对。`;render();return;}
  pacer.deliver(()=>{busy=false;job=null;if(purpose==='defence'){applyPracticeMove(result.move);return;}try{controller().move(result.move);note='';}catch(error){note=error.message;}render();});
},error=>{busy=false;job=null;note=error+'。点“继续计算”重试。';render();});
const solver=createBrowserProblemSolver(answer=>{
  const pending=pendingProof;pendingProof=null;busy=false;job=null;if(!pending)return;
  if(pending.type==='move'){
    practiceFeedback=answer.status==='solved'?'已落子；代码已证明限步目标仍可完成。':answer.status==='refuted'?'已落子；计算发现对方有反击，继续推演观察。':'已落子；本次尚未证明限步将杀，可继续推演。';
    render();schedulePuzzleReply();return;
  }
  if(answer.status!=='solved'){note=answer.status==='refuted'?'计算发现当前局面不能完成本题目标，可继续推演或重新尝试。':`本次计算在 ${answer.elapsedMs} 毫秒内尚未证明解法，可继续推演。`;practiceFeedback=note;selected=-1;hint=null;render();return;}
  if(pending.type==='hint'){hint=answer.move;note=`代码计算建议 ${getGame(kind).describe(hint)}。已核对限定步数内的所有合法防守。`;practiceFeedback=note;render();}
},error=>{pendingProof=null;busy=false;job=null;note=error;practiceFeedback=error;render();if(mode==='puzzle'&&puzzle.state.turn!==puzzle.player)schedulePuzzleReply();});
function maybeAI(){
  if(screen!=='play'||replay>=0||busy)return;
  if(mode==='puzzle'){schedulePuzzleReply();return;}
  const session=controller().snapshot;
  if(session.state.result||session.state.phase==='scoring'||session.state.turn===session.player)return;
  busy=true;job='move';pacer.begin();render();ai.request(kind,session.state,{difficulty:session.difficulty});
}
function switchGame(id){if(!games[id])return;closeDialogs();stop();screen='play';notifiedPhase='';kind=id;mode='play';resetView();flipped=controller().snapshot.player===-1;const url=new URL(location.href);url.searchParams.set('game',kind);url.searchParams.delete('puzzle');history.replaceState(null,'',url);render();window.scrollTo(0,0);maybeAI();}
function startPuzzle(index){if(!problems().length)return;closeDialogs();stop();screen='play';notifiedPhase='';mode='puzzle';puzzleIndex=(index+problems().length)%problems().length;puzzle=createPracticeSession(kind,currentProblem());practiceFeedback='观察局面后落子，遇到困难可以查看提示。';resetView();flipped=false;render();window.scrollTo(0,0);}
function acceptPuzzleMove(move){
  const before=puzzle.state,remaining=puzzle.remaining;
  applyPracticeMove(move,false);
  if(puzzle.state.result)return;
  busy=true;job='prove';pendingProof={type:'move'};practiceFeedback='已落子，正在核查后续；这不是电脑应手。';render();solver.request(kind,before,currentProblem().goal,{maxPlies:remaining,rootMove:move,timeMs:1500});
}
function applyPracticeMove(move,respond=true){
  puzzle=playPracticeMove(kind,puzzle,currentProblem(),move);const state=puzzle.state;resetView();
  if(state.result?.winner===puzzle.player){
    if(!puzzle.withinGoal){note=`已完成目标，但超过题目参考步数，未计入限步完成。${state.result.reason}。`;practiceFeedback=note;render();return;}
    const id=currentProblem().id;if(!completed.includes(id))completed.push(id);
    try{localStorage.setItem('xiaoqi.board-lab.v1.puzzles',JSON.stringify(completed));note=`解开了！${state.result.reason}。`;}catch{note='解开了！练习进度未能保存，请勿关闭页面。';}
    practiceFeedback=note;
    render();return;
  }
  if(state.result){practiceFeedback=`${state.result.winner===0?'和棋':sideName(state.result.winner)+'获胜'} · ${state.result.reason}。可以重新尝试。`;note=practiceFeedback;}
  render();if(respond)schedulePuzzleReply();
}
function schedulePuzzleReply(){
  if(screen!=='play'||mode!=='puzzle'||busy||puzzle.state.turn===puzzle.player||puzzle.state.result)return;
  busy=true;job='defence';pacer.begin();render();ai.request(kind,puzzle.state,{difficulty:'normal'});
}
function commit(move){stop();resetView();if(mode==='puzzle')acceptPuzzleMove(move);else{try{controller().move(move);}catch(error){note=error.message;}render();maybeAI();}}
async function onSquare(at){
  const session=live(),state=session.state,game=getGame(kind);
  if(busy||replay>=0||state.result)return;
  if(kind==='go9'&&state.phase==='scoring'){controller().updateGo('dead',at);render();return;}
  if(state.turn!==session.player)return;
  const moves=game.legalMoves(state);
  if(kind==='gomoku'||kind==='go9'){
    const move=moves.find(m=>m.to===at);if(move)commit(move);else{note=kind==='go9'?'这里不能落子：可能已占位、自杀或重复了之前的盘面。':'这里已经有棋子了。';render();}return;
  }
  const options=moves.filter(m=>m.from===selected&&m.to===at);
  if(options.length){
    let move=options[0];
    if(options.length>1){$('promotion-dialog').returnValue='cancel';$('promotion-dialog').showModal();const value=await new Promise(resolve=>$('promotion-dialog').addEventListener('close',()=>resolve($('promotion-dialog').returnValue),{once:true}));move=options.find(m=>m.promotion===value);if(!move)return;}
    commit(move);return;
  }
  selected=sideOf(state.board[at])===session.player?(selected===at?-1:at):-1;hint=null;note='';render();
}
function statusText(session,state){
  if(replay>=0)return`正在回看第 ${replay} 步。点击“回到对局”继续下棋。`;
  if(state.result){const phase=phasePresentation({...session,state},{mode});return`${phase.title} ${state.result.winner!==0?sideName(state.result.winner)+'获胜 · ':''}${phase.copy} 电脑不会再落子。`;}
  if(kind==='go9'&&state.phase==='scoring'){const score=games.go9.score(state);return`点击死子整块标记，再确认数子。黑 ${score.black}，白 ${score.white} + 贴 ${score.komi}；暂计${score.winner===1?'黑':'白'}领先 ${Math.abs(score.margin)} 点。`;}
  if(note)return note;
  if(busy)return job==='prove'?'当前代码正在验证局面与防守分支……':job==='hint'?'正在为你寻找一个建议走法……':'电脑正在想下一步，你可以稍等或返回一步。';
  if(mode==='puzzle'){const goal=currentProblem().goal;return kind==='go9'?`黑先，${Math.ceil(goal.maxPlies/2)}手内${goal.type==='live'?'使目标黑棋连通并形成两只真眼':'提走目标白棋'}。合法步均可推演。`:`${sideName(puzzle.player)}先行，${Math.ceil(goal.maxPlies/2)}步内将杀。合法步均可推演。`;}
  if((kind==='chess'||kind==='xiangqi')&&getGame(kind).inCheck(state))return`${sideName(state.turn)}被将军，必须先解除将军。`;
  if(state.turn!==session.player)return'轮到电脑了。点击“继续计算”开始。';
  return kind==='go9'?'轮到你落子。没有需要继续下的地方时，可以停一手。':kind==='gomoku'?'轮到你了。点击一个空交叉点落子。':'轮到你了，选择一枚棋子查看走法。';
}
function render(){
  $('home-screen').hidden=screen!=='home';$('play-screen').hidden=screen!=='play';
  if(screen==='home'){renderHome();return;}
  const game=getGame(kind),guide=guides[kind],session=live(),state=displayState();
  document.querySelectorAll('[data-game]').forEach(button=>{const active=button.dataset.game===kind;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  $('game-name').textContent=mode==='puzzle'?`${kind==='go9'?'死活题':'残局'} ${puzzleIndex+1} / ${problems().length}`:game.name;$('game-subtitle').textContent=mode==='puzzle'?`${game.name} · ${currentProblem().topic}`:'人机对弈';
  $('practice-feedback').hidden=mode!=='puzzle';$('practice-feedback').textContent=mode==='puzzle'?practiceFeedback:'';
  $('mode-tabs').hidden=!problems().length;$('puzzle-mode').textContent=kind==='go9'?'死活题':'残局练习';$('play-mode').setAttribute('aria-pressed',String(mode==='play'));$('puzzle-mode').setAttribute('aria-pressed',String(mode==='puzzle'));
  $('opponent-name').textContent=mode==='puzzle'?'电脑 · 合法应对':`电脑 · ${session.difficulty==='easy'?'入门':'普通'}`;$('opponent-side').textContent=sideName(-session.player);$('player-name').textContent=`你 · ${sideName(session.player)}`;$('move-counter').textContent=`第 ${Math.floor(state.ply/2)+1} 回合`;$('thinking').hidden=!busy||!!session.state.result||session.state.phase==='scoring';$('turn-badge').hidden=busy||replay>=0;$('turn-badge').textContent=session.state.result?'已结束':session.state.phase==='scoring'?'核对数子':state.turn===session.player?'轮到你':'轮到电脑';$('thinking').textContent=job==='prove'?'核查中…':'思考中…';
  $('board-wrap').dataset.game=kind;
  const legal=selected<0?[]:game.legalMoves(state).filter(m=>m.from===selected).map(m=>m.to);
  renderBoard($('board'),game,state,{selected,legal,hint,flipped,onSquare,readOnly:busy||replay>=0||!!state.result||(state.turn!==session.player&&state.phase!=='scoring')});
  $('status').textContent=statusText(session,state);
  $('undo').disabled=session.snapshots.length===0;$('undo').textContent=mode==='puzzle'?'↶ 重试':'↶ 悔棋';
  $('hint').disabled=busy||replay>=0||!!state.result||state.turn!==session.player||state.phase==='scoring';
  $('new-game').textContent=mode==='puzzle'?(state.result?'下一题':'换一题'):replay<0&&!busy&&!state.result&&state.phase!=='scoring'&&state.turn!==session.player?'继续计算':'新一局';
  const scoring=kind==='go9'&&state.phase==='scoring';$('go-actions').hidden=kind!=='go9'||mode==='puzzle'||replay>=0||!!state.result;$('pass').hidden=scoring;$('pass').disabled=busy||state.turn!==session.player;$('resume').hidden=!scoring;$('finish-score').hidden=!scoring;
  const solvedHere=problems().filter(p=>completed.includes(p.id)).length;
  $('storage-status').textContent=mode==='play'?controller().error||'':note.includes('未能保存')?'练习进度未能保存，请勿关闭页面。':'';$('storage-status').hidden=!$('storage-status').textContent;
  $('history-title').textContent=mode==='puzzle'?'本题走法':'本局棋谱';$('history-count').textContent=`${session.moves.length} 步`;
  const history=$('history'),wasAtBottom=history.scrollHeight-history.clientHeight-history.scrollTop<25;history.replaceChildren();
  if(!session.moves.length){const empty=document.createElement('div');empty.className='history-empty';empty.textContent='棋盘已备好。\n你的第一步，会写在这里。';empty.style.whiteSpace='pre-line';history.append(empty);}
  session.moves.forEach((move,i)=>{const row=document.createElement('div');row.className='history-item'+(replay===i+1?' active':'');const number=document.createElement('span');number.textContent=String(i+1).padStart(2,'0');const text=document.createElement('span');text.textContent=move.action==='resume'?'继续落子':game.describe(move);const side=document.createElement('small');side.textContent=sideName(session.snapshots[i].turn);row.append(number,text,side);history.append(row);});
  if(wasAtBottom)history.scrollTop=history.scrollHeight;
  $('replay-bar').hidden=replay<0;
  const viewIndex=replay<0?session.moves.length:replay;$('replay-prev').disabled=busy||viewIndex===0;$('replay-next').disabled=busy||replay<0||viewIndex>=session.moves.length;$('replay-live').disabled=replay<0;$('replay-position').textContent=replay<0?'当前棋局':`第 ${replay} / ${session.moves.length} 步`;
  $('puzzle-card-title').textContent=kind==='chess'?'从一步将杀开始':kind==='xiangqi'?'试一局公开古谱':kind==='go9'?'找出做活的要点':'慢一点，也没关系';$('puzzle-card-copy').textContent=problems().length?`${problems().length} ${kind==='go9'?'种不同棋形；平移、旋转不另计题量':'道残局'}，已完成 ${solvedHere} 道。提示由代码实时求解。`:'先熟悉走法，再试试一次进攻和一次防守。';$('challenge-button').hidden=!problems().length;$('challenge-button').firstChild.textContent=kind==='go9'?'试一道死活题 ':'试一道残局 ';
  syncPhase(session);
}
function closeDialogs(){document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close('cancel'));}
function renderHome(){
  const saved=Object.keys(games).map(id=>({id,session:controller(id).snapshot})).filter(item=>item.session.moves.length).sort((a,b)=>b.session.updatedAt-a.session.updatedAt);
  resumeKind=saved[0]?.id||null;$('continue-game').hidden=!resumeKind;
  if(resumeKind){const {session}=saved[0];$('continue-label').textContent=`${getGame(resumeKind).name} · ${session.state.result?'本局已结束':session.state.phase==='scoring'?'待确认数子':session.moves.length+' 手'}`;}
}
function goHome(){closeDialogs();stop();screen='home';notifiedPhase='';const url=new URL(location.href);url.searchParams.delete('game');url.searchParams.delete('puzzle');history.replaceState(null,'',url);render();window.scrollTo(0,0);}
function showHistory(){closeDialogs();$('history-dialog').showModal();}
function startReview(){closeDialogs();stop();selected=-1;hint=null;note='';replay=Math.max(0,live().moves.length-1);render();}
function syncPhase(session){
  const phase=phasePresentation(session,{mode});
  $('phase-banner').hidden=!phase;
  if(!phase){notifiedPhase='';if($('result-dialog').open)$('result-dialog').close();return;}
  $('phase-banner').dataset.tone=phase.tone;$('phase-title').textContent=phase.title;$('phase-copy').textContent=phase.phase==='scoring'?phase.copy:`${phase.copy} ${phase.assurance}`;
  $('phase-detail').textContent=phase.phase==='scoring'?'数子说明 →':'查看结果 →';
  const key=`${kind}:${mode}:${session.moves.length}:${phase.phase}`;
  if(replay<0&&key!==notifiedPhase&&!document.querySelector('dialog[open]')){notifiedPhase=key;showPhase(phase);}
}
function showPhase(phase=phasePresentation(live(),{mode})){
  if(!phase)return;closeDialogs();$('result-dialog').dataset.tone=phase.tone;$('result-symbol').textContent=phase.phase==='scoring'?'◎':phase.tone==='win'?'✧':phase.tone==='draw'?'＝':'◇';
  $('result-eyebrow').textContent=phase.eyebrow;$('result-title').textContent=phase.title;$('result-copy').textContent=phase.copy;$('result-assurance').textContent=phase.assurance;$('result-primary').textContent=phase.primary;$('result-secondary').textContent=phase.secondary;$('result-dialog').showModal();
}
$('continue-game').onclick=()=>{if(resumeKind)switchGame(resumeKind);};
$('back-home').onclick=goHome;$('menu-home').onclick=goHome;$('result-home').onclick=goHome;
$('menu-button').onclick=()=>{closeDialogs();$('menu-dialog').showModal();};
$('history-button').onclick=showHistory;$('menu-history').onclick=showHistory;$('review-start').onclick=startReview;
$('phase-detail').onclick=()=>showPhase();
$('result-primary').onclick=()=>{const phase=phasePresentation(live(),{mode});$('result-dialog').close();if(phase.phase!=='scoring')$('new-game').click();};
$('result-secondary').onclick=event=>{if(live().state.phase==='scoring'){event.preventDefault();$('result-dialog').close();$('resume').click();}};
// Defer an end result while a player is reading a dialog; show it after that dialog closes.
for(const dialog of document.querySelectorAll('dialog:not(#result-dialog)'))dialog.addEventListener('close',()=>queueMicrotask(()=>{if(screen==='play')syncPhase(live());}));
document.querySelectorAll('[data-game]').forEach(button=>button.onclick=()=>switchGame(button.dataset.game));
$('flip').onclick=()=>{closeDialogs();flipped=!flipped;render();};
$('undo').onclick=()=>{stop();resetView();if(mode==='puzzle')startPuzzle(puzzleIndex);else{controller().undo();render();maybeAI();}};
$('hint').onclick=()=>{
  if(mode==='puzzle'){busy=true;job='prove';pendingProof={type:'hint'};render();solver.request(kind,puzzle.state,currentProblem().goal,{maxPlies:puzzle.remaining,timeMs:1500});return;}
  busy=true;job='hint';render();ai.request(kind,controller().snapshot.state,{difficulty:'normal',timeMs:800});
};
$('new-game').onclick=()=>{
  if(mode==='puzzle'){startPuzzle(puzzleIndex+1);return;}
  const session=controller().snapshot;
  if(replay<0&&!busy&&!session.state.result&&session.state.phase!=='scoring'&&session.state.turn!==session.player){note='';maybeAI();return;}
  closeDialogs();$('side-select').replaceChildren(...getGame(kind).sides.map((name,i)=>{const option=document.createElement('option');option.value=i===0?'1':'-1';option.textContent=name+(i===0?' · 先行':' · 后行');return option;}));$('side-select').value=String(session.player);$('difficulty-select').value=session.difficulty;$('start-dialog').returnValue='cancel';$('start-dialog').showModal();
};
$('start-dialog').addEventListener('close',()=>{if($('start-dialog').returnValue!=='start')return;stop();notifiedPhase='';resetView();const player=Number($('side-select').value);controller().restart({player,difficulty:$('difficulty-select').value});flipped=player===-1;render();maybeAI();});
$('rules-button').onclick=()=>{closeDialogs();$('rules-title').textContent=getGame(kind).name+' · 玩法';$('rules-copy').replaceChildren(...[...guides[kind].rules,...(mode==='puzzle'?[`本题：${currentProblem().title}。题源：${currentProblem().source}。提示由当前代码计算；计算超时会明确提示尚未证明。`]:[])].map(text=>{const p=document.createElement('p');p.textContent=text;return p;}));$('rules-dialog').showModal();};
$('puzzle-mode').onclick=()=>startPuzzle(0);$('challenge-button').onclick=()=>startPuzzle(0);
$('play-mode').onclick=()=>{closeDialogs();stop();notifiedPhase='';mode='play';resetView();flipped=controller().snapshot.player===-1;render();maybeAI();};
$('pass').onclick=()=>commit({pass:true});$('resume').onclick=()=>{stop();resetView();controller().updateGo('resume');render();maybeAI();};$('finish-score').onclick=()=>{stop();note='';controller().updateGo('finish');render();};
$('replay-prev').onclick=()=>{stop();selected=-1;hint=null;note='';replay=Math.max(0,(replay<0?live().moves.length:replay)-1);render();};
$('replay-next').onclick=()=>{selected=-1;hint=null;note='';replay=Math.min(live().moves.length,replay+1);render();};
$('replay-live').onclick=()=>{resetView();render();maybeAI();};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else{render();maybeAI();}});
// Same-origin hosts import core/session.js directly. No cross-origin postMessage handler.
window.XiaoqiBoardLab=Object.freeze({version:1,openGame:id=>switchGame(id),exportCurrent:()=>controller().export()});
const puzzleParam=new URL(location.href).searchParams.get('puzzle');
if(problems().some(p=>p.id===puzzleParam))startPuzzle(problems().findIndex(p=>p.id===puzzleParam));
else{flipped=controller().snapshot.player===-1;render();maybeAI();}
