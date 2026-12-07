import {chess} from './chess.js';
import {xiangqi} from './xiangqi.js';
import {gomoku} from './gomoku.js';
import {go9} from './go.js';
export const games=Object.freeze({chess,xiangqi,gomoku,go9});
export const planned=Object.freeze([{id:'go13',name:'十三路围棋',status:'planned',available:false}]);
export function getGame(id){if(!games[id])throw new Error('尚未开放的棋种');return games[id];}
