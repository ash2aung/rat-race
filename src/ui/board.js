// Draws the maze with the original game's art.
import { SIDE, at, wallShape } from '../game/maze.js';
import { STEP_MS } from '../game/match.js';

const CELL = 32;
const UP = 4; // the art is held at 4x, so it stays crisp at whatever size the board comes out
const FLOOR_TILE = 16;
const RAT = 1.6; // a rat's box, in squares
const FEET = 27 / 32; // where its feet are in that box
const WALK = { down: [0, 1, 2, 1], up: [3, 4, 5, 4], left: [6, 7, 8, 7], right: [6, 7, 8, 7] };
const STAND = { down: 1, up: 4, left: 6, right: 6 };
const FOG = '#3c3c3c';

export const COLOURS = ['#7fc46a', '#e8cd5a', '#b98af0', '#7cc3f2'];
export const COLOUR_NAMES = ['Green', 'Yellow', 'Purple', 'Blue'];

async function load(name) {
  const img = new Image();
  img.src = `${import.meta.env.BASE_URL}art/${name}.png`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.width * UP;
  canvas.height = img.height * UP;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

let art;
export const loadArt = async () => {
  const [rats, tiles, cheese] = await Promise.all(['rats', 'tiles', 'cheese'].map(load));
  art = { rats, tiles, cheese };
};

function drawRat(ctx, id, frame, flip, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  const cell = CELL * UP;
  ctx.drawImage(art.rats, frame * cell, id * cell, cell, cell, -size / 2, -size * FEET, size, size);
  ctx.restore();
}

// A rat on its own small canvas, for the lobby, the scores and the winner.
export function portrait(canvas, id, frame = 1) {
  canvas.width = canvas.height = CELL * UP;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawRat(ctx, id, frame, false, canvas.width / 2, canvas.height * FEET, canvas.width);
}

export class Board {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.square = 0;
  }

  show(view) {
    this.view = view;
    this.shapes = Uint8Array.from(view.floor, (open, i) =>
      open ? FLOOR_TILE : wallShape(view.floor, Math.floor(i / SIDE), i % SIDE),
    );
    // The outer wall is never hidden, as in the original.
    this.lit = Float32Array.from(view.floor, (_, i) => {
      const [r, c] = [Math.floor(i / SIDE), i % SIDE];
      return view.seen[i] || r === 0 || c === 0 || r === SIDE - 1 || c === SIDE - 1 ? 1 : 0;
    });
    this.cheeseAt = 0;
  }

  // Fits the board into this many CSS pixels, on whole device pixels.
  fit(size) {
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const square = Math.max(8, Math.floor((size * ratio) / SIDE));
    if (square === this.square && ratio === this.ratio) return;
    this.square = square;
    this.ratio = ratio;
    this.canvas.width = this.canvas.height = square * SIDE;
    this.canvas.style.width = this.canvas.style.height = `${(square * SIDE) / ratio}px`;
  }

  draw(time, dt) {
    const { ctx, view, square: s } = this;
    if (!view || !s) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const cell = CELL * UP;

    for (let i = 0; i < this.shapes.length; i++) {
      const [x, y] = [(i % SIDE) * s, Math.floor(i / SIDE) * s];
      if (view.seen[i] && this.lit[i] < 1) this.lit[i] = Math.min(1, this.lit[i] + dt / 160);
      if (this.lit[i] < 1) {
        ctx.fillStyle = FOG;
        ctx.fillRect(x, y, s, s);
      }
      if (this.lit[i] > 0) {
        ctx.globalAlpha = this.lit[i];
        ctx.drawImage(art.tiles, this.shapes[i] * cell, 0, cell, cell, x, y, s, s);
        ctx.globalAlpha = 1;
      }
    }

    const { cheese } = view;
    const bob = Math.sin(time / 260) * s * 0.05;
    const c = s * 1.25;
    ctx.fillStyle = 'rgba(251, 182, 0, 0.22)';
    ctx.fillRect(cheese.col * s, cheese.row * s, s, s);
    ctx.drawImage(art.cheese, cheese.col * s + (s - c) / 2, cheese.row * s + (s - c) / 2 + bob, c, c);

    for (const rat of view.rats.filter(Boolean).sort((a, b) => a.shown.row - b.shown.row)) {
      const moving = this.glide(rat, dt);
      const frames = WALK[rat.facing];
      const frame = moving ? frames[Math.floor(time / 75) % frames.length] : STAND[rat.facing];
      const x = (rat.shown.col + 0.5) * s;
      const y = (rat.shown.row + 0.94) * s;
      ctx.fillStyle = COLOURS[rat.id];
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(x, y, s * 0.44, s * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      drawRat(ctx, rat.id, frame, rat.facing === 'right', x, y, s * RAT);
      if (rat.id === view.you) this.pointer(x, y - s * RAT * 0.72 + bob, s * 0.2);
    }
  }

  // Slides a rat towards its square, faster if it has fallen behind.
  glide(rat, dt) {
    const [dr, dc] = [rat.row - rat.shown.row, rat.col - rat.shown.col];
    const gap = Math.abs(dr) + Math.abs(dc);
    if (gap < 0.001) return false;
    const step = Math.min(1, ((dt / STEP_MS) * Math.max(1, gap)) / gap);
    rat.shown.row += dr * step;
    rat.shown.col += dc * step;
    return true;
  }

  pointer(x, y, r) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r * 1.3);
    ctx.lineTo(x + r, y - r * 1.3);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.lineWidth = Math.max(2, r * 0.55);
    ctx.strokeStyle = '#000';
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
}
