// End-of-game feedback always outranks transient hints and thinking messages.
export function phasePresentation(session,{mode='play'}={}) {
  const {state,player}=session;
  if(state.result){
    const won=state.result.winner===player,draw=state.result.winner===0,practice=mode==='puzzle';
    const withinGoal=session.withinGoal!==false;
    return{phase:'finished',tone:draw?'draw':won?'win':'loss',
      eyebrow:practice?'本题已结束':'本局已结束',
      title:draw?'和棋':won?(practice?(withinGoal?'解开了！':'目标已完成'):'你赢了！'):'电脑获胜',
      copy:`${state.result.reason}。${practice&&won&&!withinGoal?'超过参考步数，未计入限步完成。':''}`,
      assurance:'对局已经结束，电脑不会再落子。',
      primary:practice?'下一题':'再来一局',secondary:'查看棋盘'};
  }
  if(state.phase==='scoring'&&mode==='play')return{phase:'scoring',tone:'scoring',eyebrow:'双方已停一手',title:'该数子了',
    copy:'对方已停止落子。请点击棋盘标记死子，核对后确认数子。',
    assurance:'尚未判定胜负；对死活有疑问，可以继续落子。',primary:'核对盘面',secondary:'继续落子'};
  return null;
}
