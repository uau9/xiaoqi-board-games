import {chess} from './chess.js?v=0.4.0';
import {xiangqi} from './xiangqi.js?v=0.4.0';
import {gomoku} from './gomoku.js?v=0.4.0';
import {go9} from './go.js?v=0.4.0';
export const games=Object.freeze({chess,xiangqi,gomoku,go9});
export const planned=Object.freeze([{id:'go13',name:'十三路围棋',status:'planned',available:false}]);
export function getGame(id){if(!games[id])throw new Error('尚未开放的棋种');return games[id];}
