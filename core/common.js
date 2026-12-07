export const VERSION = 1;
export const other = side => -side;
export const inside = (r, c, rows, cols = rows) => r >= 0 && c >= 0 && r < rows && c < cols;
export const sideOf = piece => piece ? (piece === piece.toUpperCase() ? 1 : -1) : 0;
export const sameMove = (a, b) => a.from === b.from && a.to === b.to && (a.promotion || '') === (b.promotion || '') && !!a.pass === !!b.pass;
export const result = (winner, reason) => ({ winner, reason });
export const clone = value => JSON.parse(JSON.stringify(value));
export function base(kind, board, extra = {}) {
  return { schemaVersion: VERSION, kind, board, turn: 1, ply: 0, lastMove: null, result: null, ...extra };
}
export function step(state, board, move, extra = {}) {
  return { ...state, board, turn: -state.turn, ply: state.ply + 1, lastMove: { ...move, side: state.turn }, result: null, ...extra };
}
