export const browserStorage={get:key=>localStorage.getItem(key),set:(key,value)=>localStorage.setItem(key,value)};
export function createBrowserAI(onResult,onError) {
  let worker=null,sequence=0;
  return{
    cancel(){sequence++;worker?.terminate();worker=null;},
    request(kind,state,options={}){
      this.cancel();const requestId=sequence;
      try{
        worker=new Worker(new URL('./search-worker.js?v=0.4.0',import.meta.url),{type:'module'});
        worker.onmessage=event=>{if(requestId!==sequence)return;worker?.terminate();worker=null;if(event.data.error)onError(event.data.error);else onResult(event.data.result);};
        worker.onerror=()=>{if(requestId!==sequence)return;worker?.terminate();worker=null;onError('电脑计算暂时失败，可重试或返回一步');};
        worker.postMessage({kind,state,options});
      }catch{onError('当前环境不支持后台计算，请用本地 HTTP 地址打开试玩版');}
    }
  };
}
export function createBrowserProblemSolver(onResult,onError){
  let worker=null,sequence=0;
  return{
    cancel(){sequence++;worker?.terminate();worker=null;},
    request(kind,state,goal,options={}){
      this.cancel();const requestId=sequence;
      try{
        worker=new Worker(new URL('./problem-worker.js?v=0.4.0',import.meta.url),{type:'module'});
        worker.onmessage=event=>{if(requestId!==sequence)return;worker?.terminate();worker=null;if(event.data.error)onError(event.data.error);else onResult(event.data.result);};
        worker.onerror=()=>{if(requestId!==sequence)return;worker?.terminate();worker=null;onError('解题计算失败，请重试');};
        worker.postMessage({kind,state,goal,options});
      }catch{onError('当前浏览器无法启动解题计算');}
    }
  };
}
