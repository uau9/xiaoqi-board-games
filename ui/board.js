import {pieceSVG,chessNames,xiangqiNames} from './pieces.js?v=0.2.0';
import {sideOf} from '../core/common.js?v=0.2.0';
import {chess} from '../core/chess.js?v=0.2.0';
import {bindRelease} from './input.js?v=0.2.0';
const point=(i,rows,cols)=>({x:5+(i%cols)*90/(cols-1),y:5+Math.floor(i/cols)*90/(rows-1)});
export function renderBoard(container,game,state,{selected=-1,legal=[],hint=null,flipped=false,onSquare,readOnly=false}={}) {
  const chessBoard=game.id==='chess',{rows,cols}=game;
  container.className=`board ${chessBoard?'chess':'intersections '+game.id}`;
  container.style.aspectRatio=chessBoard?'1':`${cols}/${rows}`;
  container.replaceChildren();
  if(!chessBoard) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('grid-svg');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
    let lines='';
    for(let r=0;r<rows;r++){const y=5+r*90/(rows-1);lines+=`<path d="M5 ${y}H95"/>`;}
    for(let c=0;c<cols;c++){const x=5+c*90/(cols-1);lines+=game.id==='xiangqi'&&c>0&&c<cols-1?`<path d="M${x} 5V45 M${x} 55V95"/>`:`<path d="M${x} 5V95"/>`;}
    if(game.id==='xiangqi')lines+='<path d="M38.75 5 61.25 25 M61.25 5 38.75 25 M38.75 75 61.25 95 M61.25 75 38.75 95"/>';
    svg.innerHTML=`<g stroke="#92754c" stroke-width=".22" fill="none">${lines}</g>`;
    if(game.id==='xiangqi')svg.innerHTML+='<g fill="#997b50" font-size="4" font-family="serif" text-anchor="middle"><text x="27" y="51.5">楚 河</text><text x="73" y="51.5">汉 界</text></g>';
    if(game.id==='go9'||game.id==='gomoku')for(const at of game.id==='go9'?[20,24,40,56,60]:[48,56,112,168,176]){const p=point(at,rows,cols);svg.innerHTML+=`<circle cx="${p.x}" cy="${p.y}" r=".6" fill="#80633c"/>`;}
    container.append(svg);
  }
  const checkAt=(game.id==='chess'||game.id==='xiangqi')&&game.inCheck(state)?state.board.indexOf(state.turn===1?'K':'k'):-1;
  for(let display=0;display<rows*cols;display++) {
    const at=flipped?rows*cols-1-display:display,piece=state.board[at],r=Math.floor(display/cols),c=display%cols;
    const button=document.createElement('button');button.type='button';button.className='square';button.dataset.index=at;
    if(chessBoard)button.classList.add((r+c)%2?'dark':'light');
    else{const p=point(display,rows,cols);button.style.left=p.x+'%';button.style.top=p.y+'%';button.style.width=88/cols+'%';button.style.height=88/rows+'%';}
    if(piece)button.classList.add('occupied');if(at===selected)button.classList.add('selected');if(legal.includes(at))button.classList.add('legal');
    if(at===state.lastMove?.to||at===state.lastMove?.from)button.classList.add('last');if(at===checkAt)button.classList.add('check');if(at===hint?.to||at===hint?.from)button.classList.add('hint');if(state.dead?.includes(at))button.classList.add('dead');
    let label='';
    if(chessBoard){label=chess.describe({from:at,to:at}).split(' → ')[0]+(piece?` ${sideOf(piece)===1?'白':'黑'}${chessNames[piece.toLowerCase()]}`:' 空格');if(piece)button.innerHTML=pieceSVG(piece);if(c===0)button.innerHTML+=`<span class="coordinate rank">${8-Math.floor(at/8)}</span>`;if(r===7)button.innerHTML+=`<span class="coordinate file">${'abcdefgh'[at%8]}</span>`;}
    else if(game.id==='xiangqi'){label=`${Math.floor(at/9)+1}行${at%9+1}路 ${piece?xiangqiNames[piece]:'空位'}`;if(piece)button.innerHTML=`<span class="xq-piece ${sideOf(piece)===1?'red':'black'}">${xiangqiNames[piece]}</span>`;}
    else{label=game.describe({to:at})+(piece?(piece===1?' 黑子':' 白子'):' 空位');if(piece)button.innerHTML=`<span class="stone ${piece===1?'black':'white'}"></span>`;}
    button.setAttribute('aria-label',label);button.setAttribute('aria-disabled',readOnly?'true':'false');
    bindRelease(button,()=>{if(!readOnly)onSquare(at);});
    button.onkeydown=event=>{const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols}[event.key];if(delta===undefined)return;event.preventDefault();const next=display+delta;if(next>=0&&next<rows*cols&&!(Math.abs(delta)===1&&Math.floor(next/cols)!==r)){const target=flipped?rows*cols-1-next:next;container.querySelector(`[data-index="${target}"]`)?.focus();}};
    container.append(button);
  }
}
