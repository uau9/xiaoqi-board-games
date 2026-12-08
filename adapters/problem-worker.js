import {solveProblem} from '../core/problem-solver.js?v=0.3.0';
self.onmessage=({data})=>{try{self.postMessage({result:solveProblem(data.kind,data.state,data.goal,data.options)});}catch(error){self.postMessage({error:error.message});}};
