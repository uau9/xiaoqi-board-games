// Activate only after release on the same cell. A swipe cancels the tap.
// Keep click-only activation for keyboard and assistive technologies.
let suppressPointerClicksUntil=0;
export function bindRelease(button,activate){
  let press=null;
  button.addEventListener('pointerdown',event=>{
    if(event.isPrimary===false||event.button>0)return;
    press={id:event.pointerId,x:event.clientX,y:event.clientY,cancelled:false};
  });
  button.addEventListener('pointermove',event=>{
    if(press?.id===event.pointerId&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>10)press.cancelled=true;
  });
  button.addEventListener('pointercancel',()=>{press=null;suppressPointerClicksUntil=Date.now()+700;});
  button.addEventListener('pointerleave',()=>{if(press)press.cancelled=true;});
  button.addEventListener('pointerup',event=>{
    const released=press;press=null;suppressPointerClicksUntil=Date.now()+700;
    if(released?.id!==event.pointerId||released.cancelled)return;
    if(Math.hypot(event.clientX-released.x,event.clientY-released.y)>10)return;
    activate();
  });
  button.addEventListener('click',event=>{
    if(event.detail===0||Date.now()>suppressPointerClicksUntil)activate();
  });
}
