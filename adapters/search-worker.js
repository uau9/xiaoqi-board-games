import {chooseMove} from '../core/search.js?v=0.4.0';
self.onmessage=({data})=>{try{self.postMessage({result:chooseMove(data.kind,data.state,data.options)});}catch(error){self.postMessage({error:error.message});}};
