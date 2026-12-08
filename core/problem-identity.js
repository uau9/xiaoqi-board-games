// Translation, reflection and rotation do not create a new local Go problem.
// This deliberately under-counts geometric variants rather than inflating a set.
export function goProblemIdentity(problem){
  const occupied=problem.board.flatMap((side,i)=>side?[{r:Math.floor(i/9),c:i%9,side,target:problem.goal.target.includes(i)?1:0}]:[]);
  const variants=[];
  for(let t=0;t<8;t++){
    const cells=occupied.map(p=>{let r=p.r,c=p.c;if(t>=4)c=-c;for(let n=0;n<t%4;n++)[r,c]=[c,-r];return{...p,r,c};});
    const top=Math.min(...cells.map(p=>p.r)),left=Math.min(...cells.map(p=>p.c));
    variants.push(cells.map(p=>`${p.r-top},${p.c-left},${p.side},${p.target}`).sort().join(';'));
  }
  return problem.goal.type+':'+problem.goal.side+':'+variants.sort()[0];
}
