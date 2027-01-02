// The whole maze in a small square, for phones, where the board shows only the part around you.
import { SIDE } from '../game/maze.js';
import { COLOURS } from './board.js';
import { SETTINGS } from './scene.js';

const S = 8; // pixels to a square
const WALL = '#17100f';

export function drawMini(canvas, view, board, time) {
  if (canvas.width !== S * SIDE) canvas.width = canvas.height = S * SIDE;
  const ctx = canvas.getContext('2d');
  const { fog, page } = SETTINGS[view.setting % SETTINGS.length];
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < view.seen.length; i++) {
    if (!view.seen[i]) continue;
    ctx.fillStyle = view.floor[i] ? page : WALL;
    ctx.fillRect((i % SIDE) * S, Math.floor(i / SIDE) * S, S, S);
  }
  const dot = ({ row, col }, colour, r, edge = WALL) => {
    ctx.beginPath();
    ctx.arc((col + 0.5) * S, (row + 0.5) * S, r, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = edge;
    ctx.stroke();
  };
  for (const cheese of [view.cheese, ...view.drops]) dot(cheese, '#fbb600', 8 + Math.sin(time / 260));
  if (view.cat) dot(view.cat.shown, view.cat.mode === 'nap' ? '#8a8790' : '#e5392b', 7);
  for (const rat of view.rats) if (rat && rat.id !== view.you) dot(rat.shown, COLOURS[rat.id], 5.5);
  dot(view.rats[view.you].shown, COLOURS[view.you], 7, '#fff');
  // What the board is showing.
  const { width, height } = board.canvas;
  if (!board.at || width >= board.square * SIDE && height >= board.square * SIDE) return;
  const k = S / board.square;
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#fff';
  ctx.strokeRect(board.at[0] * k + 1, board.at[1] * k + 1, width * k - 2, height * k - 2);
}
