import {chooseMove} from '../core/search.js';
self.onmessage=({data})=>{try{self.postMessage({result:chooseMove(data.kind,data.state,data.options)});}catch(error){self.postMessage({error:error.message});}};
