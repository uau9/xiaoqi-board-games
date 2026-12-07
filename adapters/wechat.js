// Adapter factory only: no wx global, app ID, upload or runtime side effects.
// wx.createWorker uses a different loader; supply a tested executor at integration.
export function createWechatStorage(wx){return{get:key=>wx.getStorageSync(key),set:(key,value)=>wx.setStorageSync(key,value)};}
export function createWechatBridge({wx,runAI,onEvent=()=>{}}) {
  if(typeof runAI!=='function')throw new Error('接入时需提供可取消的微信 Worker 执行器');
  return{storage:createWechatStorage(wx),runAI,onEvent};
}
