const shapes={
  p:'M24 23a8 8 0 1 1 12 0c-1 4-4 5-4 8 0 5 4 9 8 11H20c4-2 8-6 8-11 0-3-3-4-4-8Z M18 43h24v5H18Z M15 49h30v5H15Z',
  r:'M17 9h7v7h5V9h7v7h5V9h7v15l-6 6 2 14H18l2-14-6-6V9Z M16 45h28v5H16Z M13 51h34v4H13Z',
  n:'M18 43c0-10 5-14 15-21l-10 3-6 5-5-5 9-15 5-2 1-6 7 7c12 2 17 13 13 34H18Z M16 45h30v5H16Z M13 51h36v4H13Z',
  b:'M30 7c-2 5-12 10-12 19 0 5 5 8 10 9l-4 7h12l-4-7c5-1 10-4 10-9 0-9-10-14-12-19Z M18 44h24v5H18Z M14 50h32v5H14Z',
  q:'M13 19l7 7 10-12 10 12 7-7-5 23H18Z M17 44h26v5H17Z M13 50h34v5H13Z',
  k:'M27 4h6v6h6v6h-6v7h-6v-7h-6v-6h6Z M20 22c-13-5-15 12-3 17l5 4h16l5-4c12-5 10-22-3-17l-10 8Z M19 44h22v5H19Z M14 50h32v5H14Z'
};
export function pieceSVG(piece){
  const white=piece===piece.toUpperCase(),type=piece.toLowerCase(),fill=white?'#fffdf6':'#171b1f',stroke=white?'#202427':'#eee8db';
  const details=type==='n'?`<circle cx="29" cy="16" r="2" fill="${stroke}"/>`:type==='b'?`<path d="m32 17-6 10" stroke="${stroke}" stroke-width="2.4"/>`:type==='q'?`<g fill="${fill}" stroke="${stroke}" stroke-width="1.7"><circle cx="12" cy="16" r="3"/><circle cx="30" cy="10" r="3"/><circle cx="48" cy="16" r="3"/></g>`:'';
  return `<svg class="piece-svg" viewBox="0 0 60 60" aria-hidden="true"><path d="${shapes[type]}" fill="${fill}" stroke="${stroke}" stroke-width="1.7" stroke-linejoin="round"/>${details}</svg>`;
}
export const chessNames={k:'王',q:'后',r:'车',b:'象',n:'马',p:'兵'};
export const xiangqiNames={K:'帅',k:'将',A:'仕',a:'士',B:'相',b:'象',N:'马',n:'马',R:'车',r:'车',C:'炮',c:'炮',P:'兵',p:'卒'};
