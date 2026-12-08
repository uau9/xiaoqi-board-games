export const COMPUTER_PAUSE_MS=800;
// Timer and clock injection permit deterministic cancellation tests.
export function createMovePacer({now=()=>performance.now(),setTimer=setTimeout,clearTimer=clearTimeout}={}){
  let readyAt=0,timer=null,generation=0;
  return{
    begin(){generation++;if(timer!==null)clearTimer(timer);timer=null;readyAt=now()+COMPUTER_PAUSE_MS;},
    deliver(callback){const ticket=generation;const remaining=Math.max(0,readyAt-now());if(timer!==null)clearTimer(timer);timer=setTimer(()=>{timer=null;if(ticket===generation)callback();},remaining);},
    cancel(){generation++;if(timer!==null)clearTimer(timer);timer=null;}
  };
}
