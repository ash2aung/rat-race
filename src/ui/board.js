// Draws the maze with the original game's art.
import { SIDE, at } from '../game/maze.js';
import { STEP_MS } from '../game/match.js';
import { classicLook } from '../game/look.js';
import { CELL, FRAMES, pixels } from './rats.js';
import { SETTINGS, drawFog, drawOutside, drawScene, landmarksOf } from './scene.js';

const UP = 4; // the art is held at 4x, so it stays crisp at whatever size the board comes out
const RAT = 1.6; // a rat's box, in squares
const CAT = 2.1;
const ASLEEP = 9;
const CAT_STEP_MS = 330;
const FEET = 27 / 32; // where its feet are in that box
const WALK = { down: [0, 1, 2, 1], up: [3, 4, 5, 4], left: [6, 7, 8, 7], right: [6, 7, 8, 7] };
const STAND = { down: 1, up: 4, left: 6, right: 6 };

export const COLOURS = ['#7fc46a', '#e8cd5a', '#b98af0', '#7cc3f2'];
export const COLOUR_NAMES = ['Green', 'Yellow', 'Purple', 'Blue'];

async function load(name, up) {
  const img = new Image();
  img.src = `${import.meta.env.BASE_URL}art/${name}.png`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.width * up;
  canvas.height = img.height * up;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function sheet(width, height) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  return { canvas, ctx: canvas.getContext('2d') };
}

export let art;
export const loadArt = async () => {
  const [maps, title, cheese, cat] = await Promise.all([load('maps', 1), load('title', 1), load('cheese', UP), load('cat', UP)]);
  art = { maps, title, cheese, cat };
};

// Somebody's look, or for a bot the original rat of that colour.
export const lookOf = (racer, id) => racer?.look ?? classicLook(id);

// These frames of a rat dressed like this, side by side.
export function dress(look, frames) {
  const small = sheet(CELL * frames.length, CELL);
  frames.forEach((frame, i) => small.ctx.putImageData(new ImageData(pixels(look, frame), CELL), i * CELL, 0));
  const big = sheet(small.canvas.width * UP, CELL * UP);
  big.ctx.imageSmoothingEnabled = false;
  big.ctx.drawImage(small.canvas, 0, 0, big.canvas.width, big.canvas.height);
  return big.canvas;
}
const ALL = [...Array(FRAMES).keys()];

export function drawSprite(ctx, sheet, frame, flip, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  const cell = CELL * UP;
  ctx.drawImage(sheet, frame * cell, 0, cell, cell, -size / 2, -size * FEET, size, size);
  ctx.restore();
}

// A rat on its own small canvas, for the lobby, the scores, the winner and the wardrobe.
export function portrait(canvas, look, frame = 1, flip = false, close = false) {
  canvas.width = canvas.height = CELL * UP;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawSprite(ctx, dress(look, [frame]), 0, flip, canvas.width / 2, canvas.height * (close ? 0.97 : FEET), canvas.width * (close ? 1.16 : 1));
}

export class Board {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.square = 0;
    this.at = null; // the top left of what's showing, in canvas pixels
  }

  show(view) {
    this.view = view;
    this.rats = view.racers.map((racer, id) => racer && dress(lookOf(racer, id), ALL));
    const setting = view.setting % SETTINGS.length;
    this.scene = drawScene(art.maps, view.floor, setting, COLOURS);
    this.fog = drawFog(setting);
    this.outside = drawOutside(art.maps, view.floor, setting, COLOURS);
    this.landmarks = landmarksOf(view.floor);
    this.sized = this.at = null;
    // The outer wall is never hidden, as in the original.
    this.lit = Float32Array.from(view.floor, (_, i) => {
      const [r, c] = [Math.floor(i / SIDE), i % SIDE];
      return view.seen[i] || r === 0 || c === 0 || r === SIDE - 1 || c === SIDE - 1 ? 1 : 0;
    });
    this.cheeseAt = 0;
  }

  // The map and the fog at the size they're shown. Scaled up whole, then smoothly down to fit, so
  // every pixel of the art comes out the same size to the eye.
  prepare() {
    const size = this.square * SIDE;
    this.sized = [this.scene, this.fog, this.outside].map((from) => {
      const up = Math.ceil(size / from.width);
      const big = sheet(from.width * up, from.height * up);
      big.ctx.imageSmoothingEnabled = false;
      big.ctx.drawImage(from, 0, 0, big.canvas.width, big.canvas.height);
      const out = sheet(size, size);
      out.ctx.imageSmoothingQuality = 'high';
      out.ctx.drawImage(big.canvas, 0, 0, size, size);
      return out.canvas;
    });
  }

  // Fits the board into this many CSS pixels, on whole device pixels. With a size for the squares it
  // shows only the part of the maze around your rat; without one, all of it.
  fit(width, height, size = 0) {
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const whole = Math.max(8, Math.floor((Math.min(width, height) * ratio) / SIDE));
    const square = Math.max(whole, Math.round(size * ratio));
    const [w, h] = [width, height].map((side) => Math.min(square * SIDE, size ? Math.floor(side * ratio) : Infinity));
    if (square === this.square && ratio === this.ratio && w === this.canvas.width && h === this.canvas.height) return;
    if (square !== this.square) this.sized = null;
    this.at = null;
    this.square = square;
    this.ratio = ratio;
    this.canvas.width = w;
    this.canvas.height = h;
    this.canvas.style.width = `${w / ratio}px`;
    this.canvas.style.height = `${h / ratio}px`;
  }

  // Keeps your rat in the middle, without showing past the outer wall.
  follow(dt) {
    const { canvas, view, square: s } = this;
    const { row, col } = view.rats[view.you].shown;
    const to = [[col, canvas.width], [row, canvas.height]].map(([n, side]) => Math.min(Math.max((n + 0.5) * s - side / 2, 0), s * SIDE - side));
    const ease = 1 - Math.exp(-dt / 110);
    this.at = this.at ? this.at.map((from, i) => from + (to[i] - from) * ease) : to;
  }

  // Whether anything of a square is showing, or of what stands this much over its edges.
  shows(row, col, over = 0) {
    const { canvas, at: [left, top], square: s } = this;
    const [far, near] = [(1 + over) * s, over * s];
    return col * s + far > left && col * s - near < left + canvas.width && row * s + far > top && row * s - near < top + canvas.height;
  }

  draw(time, dt) {
    const { ctx, view, square: s } = this;
    if (!view || !s) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (!this.sized) this.prepare();
    const [scene, fog, outside] = this.sized;
    // Seeing any of a landmark shows all of it: nobody could get near its middle.
    for (const block of this.landmarks) {
      if (block.some((i) => view.seen[i])) for (const i of block) this.lit[i] = Math.min(1, this.lit[i] + dt / 160);
    }
    this.follow(dt);
    const [left, top] = this.at.map(Math.round);
    ctx.setTransform(1, 0, 0, 1, -left, -top);
    const { width, height } = this.canvas;
    ctx.drawImage(scene, left, top, width, height, left, top, width, height);
    for (let i = 0; i < this.lit.length; i++) {
      const [x, y] = [(i % SIDE) * s, Math.floor(i / SIDE) * s];
      if (view.seen[i] && this.lit[i] < 1) this.lit[i] = Math.min(1, this.lit[i] + dt / 160);
      if (this.lit[i] === 1 || !this.shows(Math.floor(i / SIDE), i % SIDE)) continue;
      ctx.globalAlpha = 1 - this.lit[i];
      ctx.drawImage(fog, x, y, s, s, x, y, s, s);
      // The outer wall beside it keeps to itself what joins on here.
      const [r, c] = [Math.floor(i / SIDE), i % SIDE];
      for (const [a, b] of [r === 1 && [0, c], r === SIDE - 2 && [SIDE - 1, c], c === 1 && [r, 0], c === SIDE - 2 && [r, SIDE - 1]].filter(Boolean)) {
        ctx.drawImage(outside, b * s, a * s, s, s, b * s, a * s, s, s);
      }
      ctx.globalAlpha = 1;
    }

    const bob = Math.sin(time / 260) * s * 0.05;
    const under = view.drops.find((d) => d.row === view.cat?.row && d.col === view.cat.col);
    for (const cheese of [view.cheese, ...view.drops]) if (cheese !== under) this.drawCheese(cheese, 1.25, bob);

    const cast = [view.cat, ...view.rats].filter(Boolean).sort((a, z) => a.shown.row - z.shown.row);
    for (const one of cast) {
      if (one === view.cat) this.drawCat(one, time, dt);
      else this.drawRat(one, time, dt);
    }
    // One the cat is lying on pokes out in front of it.
    if (under) this.drawCheese(under, 0.9, s * 0.3 + bob);
    // Names go over everything, yours last.
    const named = view.rats.filter((rat) => rat && rat.outUntil <= performance.now()).sort((a, z) => (a.id === view.you) - (z.id === view.you));
    for (const rat of named) if (this.shows(rat.shown.row, rat.shown.col)) this.drawTag(rat, (rat.shown.col + 0.5) * s, (rat.shown.row + 0.94) * s);
    for (const cheese of [view.cheese, ...view.drops]) if (!this.shows(cheese.row, cheese.col)) this.point(cheese, '#fbb600', art.cheese);
    if (view.cat?.mode === 'chase' && !this.shows(view.cat.shown.row, view.cat.shown.col, 0.6)) this.point(view.cat, '#ff5a4a');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // A badge at the edge, pointing to something the board isn't showing.
  point({ row, col }, colour, picture) {
    const { ctx, canvas, at: [left, top], square: s } = this;
    const r = s * 0.62;
    const edge = r * 1.6;
    const [tx, ty] = [(col + 0.5) * s, (row + 0.5) * s];
    const x = Math.min(Math.max(tx, left + edge), left + canvas.width - edge);
    const y = Math.min(Math.max(ty, top + edge), top + canvas.height - edge);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(ty - y, tx - x));
    ctx.beginPath();
    ctx.arc(0, 0, r, 0.6, -0.6);
    ctx.lineTo(r * 1.5, 0);
    ctx.closePath();
    ctx.restore();
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.lineWidth = s * 0.11;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#17100f';
    ctx.stroke();
    if (picture) ctx.drawImage(picture, x - r * 0.75, y - r * 0.75, r * 1.5, r * 1.5);
    else this.mark('!', x, y + s * 0.33, s, '#fff');
  }

  drawCheese({ row, col }, size, down) {
    const { ctx, square: s } = this;
    const c = s * size;
    const [x, y] = [(col + 0.5) * s, (row + 0.5) * s];
    const glow = ctx.createRadialGradient(x, y, s * 0.2, x, y, s * 1.15);
    glow.addColorStop(0, 'rgba(255, 236, 150, 0.85)');
    glow.addColorStop(1, 'rgba(255, 226, 109, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - s * 1.2, y - s * 1.2, s * 2.4, s * 2.4);
    ctx.drawImage(art.cheese, col * s + (s - c) / 2, row * s + (s - c) / 2 + down, c, c);
  }

  // How something with these walking frames looks right now, and where its feet are.
  pose(thing, time, dt, stepMs) {
    const moving = this.glide(thing, dt, stepMs);
    const frames = WALK[thing.facing];
    return {
      frame: moving ? frames[Math.floor(time / 75) % frames.length] : STAND[thing.facing],
      x: (thing.shown.col + 0.5) * this.square,
      y: (thing.shown.row + 0.94) * this.square,
    };
  }

  drawRat(rat, time, dt) {
    const { ctx, square: s } = this;
    const { frame, x, y } = this.pose(rat, time, dt, STEP_MS);
    const out = rat.outUntil - performance.now();
    this.ring(x, y, COLOURS[rat.id]);
    if (out > 0) ctx.globalAlpha = 0.4;
    drawSprite(ctx, this.rats[rat.id], frame, rat.facing === 'right', x, y, s * RAT);
    ctx.globalAlpha = 1;
    if (out > 0) return this.mark(Math.ceil(out / 1000), x, y - s * 0.25, s * 1.2, '#fff');
  }

  // Rats can dress alike, so whose is whose is on the floor and over their heads.
  ring(x, y, colour) {
    const { ctx, square: s } = this;
    this.shadow(x, y, s * 0.5, colour, 0.35);
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.5, s * 0.2, 0, 0, Math.PI * 2);
    ctx.lineWidth = s * 0.17;
    ctx.strokeStyle = '#000';
    ctx.stroke();
    ctx.lineWidth = s * 0.09;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }

  drawTag(rat, x, y) {
    const { ctx, view, square: s } = this;
    const racer = view.racers[rat.id];
    const you = rat.id === view.you;
    const text = you ? 'You' : racer.bot ? COLOUR_NAMES[rat.id] : racer.name;
    const size = Math.max(s * 0.62, 10 * this.ratio);
    ctx.font = `${size}px 'Jersey 15'`;
    ctx.textAlign = 'center';
    const [w, h] = [ctx.measureText(text).width + size * 0.5, size * 0.9];
    // Over the hat, and never off the board.
    const [left, above] = this.at;
    const cx = Math.min(Math.max(x, left + w / 2 + 2), left + this.canvas.width - w / 2 - 2);
    const top = Math.max(above + 2, y - s * 1.62 - h);
    ctx.fillStyle = '#000';
    ctx.fillRect(cx - w / 2 - s * 0.06, top - s * 0.06, w + s * 0.12, h + s * 0.12);
    ctx.fillStyle = you ? '#fff' : COLOURS[rat.id];
    ctx.fillRect(cx - w / 2, top, w, h);
    ctx.fillStyle = '#17100f';
    ctx.fillText(text, cx, top + h * 0.8);
  }

  drawCat(cat, time, dt) {
    const { ctx, square: s } = this;
    const { frame, x, y } = this.pose(cat, time, dt, CAT_STEP_MS);
    const asleep = cat.mode === 'nap';
    this.shadow(x, y, s * 0.62, '#000', 0.4);
    drawSprite(ctx, art.cat, asleep ? ASLEEP : frame, !asleep && cat.facing === 'right', x, y, s * CAT);
    if (cat.mode === 'prowl') return;
    if (asleep) this.mark('z', x + s * 0.5, y - s * (1.1 + ((time / 900) % 1) * 0.4), s * 0.8, '#fff');
    else this.mark('!', x, y - s * 1.75, s * 1.3, '#ff5a4a');
  }

  mark(text, x, y, size, colour) {
    const { ctx } = this;
    ctx.font = `${size}px 'Jersey 15'`;
    ctx.textAlign = 'center';
    ctx.lineWidth = this.square * 0.2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#000';
    ctx.fillStyle = colour;
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  }

  shadow(x, y, r, colour, alpha) {
    const { ctx } = this;
    ctx.fillStyle = colour;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.39, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Slides something towards its square, faster if it has fallen behind.
  glide(rat, dt, stepMs) {
    const [dr, dc] = [rat.row - rat.shown.row, rat.col - rat.shown.col];
    const gap = Math.abs(dr) + Math.abs(dc);
    if (gap < 0.001) return false;
    const step = Math.min(1, ((dt / stepMs) * Math.max(1, gap)) / gap);
    rat.shown.row += dr * step;
    rat.shown.col += dc * step;
    return true;
  }
}
