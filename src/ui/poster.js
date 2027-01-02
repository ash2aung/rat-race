// The welcome picture: your rat, dressed as you have it, after the cheese with the cat behind,
// through all the places there are to race.
import { art, dress, drawSprite } from './board.js';
import { CELL } from './rats.js';
import { BLOCK, FACE, FRONTS, PROPS, SETTINGS, SQ, TOPS } from './scene.js';

const LEAST = [88, 98]; // what has to fit, in the art's own pixels
const PACE = 26; // pixels a second
const STRETCH = 18; // squares of each place
const STRIDE = [6, 7, 8, 7]; // the frames that walk sideways
const STEP_MS = 120;

// The same number for the same square, however often it's drawn.
const roll = (n, salt) => {
  let t = Math.imul(n ^ Math.imul(salt, 0x9e3779b1), 0x85ebca6b);
  t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
};

export class Poster {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.name = '';
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.from = Math.floor(Math.random() * SETTINGS.length) * STRETCH * SQ; // a different place first each visit
    this.gone = 0;
  }

  wear(look) {
    this.rat = dress(look, STRIDE);
  }

  // One pixel of the art is a whole number of the screen's, so they all come out the same size.
  fit() {
    const { width, height } = this.canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    this.k = Math.max(1, Math.floor(Math.min(w / LEAST[0], h / LEAST[1])));
  }

  draw(time, dt) {
    const { ctx, canvas, k } = this;
    if (!k || !this.rat) return;
    const moving = !this.still.matches;
    if (moving) this.gone += (dt / 1000) * PACE;
    const [w, h] = [canvas.width / k, canvas.height / k];
    const ground = Math.floor(h) - 27; // where the wall meets the floor
    const feet = ground + 15;
    const middle = Math.round(w / 2);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    // Everything that goes past lines up on the screen's pixels.
    const past = Math.round((this.from + this.gone) * k);
    const first = Math.floor(past / k / SQ);
    const piece = (x, y, sx, sy, sw, sh) => ctx.drawImage(art.maps, sx, sy, sw, sh, x, y * k, sw * k, sh * k);
    const columns = Array.from({ length: Math.ceil(w / SQ) + 1 }, (_, i) => first + i);
    for (const n of columns) {
      const x = n * SQ * k - past;
      const setting = Math.floor(n / STRETCH) % SETTINGS.length;
      const top = setting * BLOCK;
      for (let y = ground - FACE - SQ, row = 1; y > -SQ; y -= SQ, row++) {
        piece(x, y, (TOPS[0] + Math.floor(roll(n, row) * TOPS[1])) * SQ, top, SQ, SQ);
      }
      for (let y = ground, row = 0; y < h; y += SQ, row++) {
        piece(x, y, SETTINGS[setting].chequer ? ((n + row) % 2) * SQ : Math.floor(roll(n, row + 90) * 4) * SQ, top, SQ, SQ);
      }
    }
    // The wall is in the dark, so that the name isn't.
    ctx.fillStyle = 'rgb(23 12 22 / 0.5)';
    ctx.fillRect(0, 0, canvas.width, (ground - FACE) * k);
    for (const n of columns) {
      piece(n * SQ * k - past, ground - FACE, (FRONTS[0] + Math.floor(roll(n, 50) * FRONTS[1])) * SQ, (Math.floor(n / STRETCH) % SETTINGS.length) * BLOCK, SQ, FACE);
    }
    ctx.fillStyle = '#120c10';
    ctx.fillRect(0, (ground - FACE - 1) * k, canvas.width, k);
    ctx.fillRect(0, (ground - 1) * k, canvas.width, k);
    ctx.globalAlpha = 0.28;
    ctx.fillRect(0, ground * k, canvas.width, 4 * k);
    ctx.globalAlpha = 1;
    // Things against the wall, one every few squares.
    for (const n of [first - 1, ...columns]) {
      if (n % 4) continue;
      const setting = Math.floor(n / STRETCH) % SETTINGS.length;
      piece(n * SQ * k - past, ground - 17, Math.floor(roll(n, 7) * PROPS) * SQ, setting * BLOCK + SQ, SQ, 24);
    }

    // The name of the game, in what's left above them.
    const title = art.title;
    ctx.drawImage(title, Math.round((w - title.width) / 2) * k, Math.max(3, Math.round((feet - 30 - title.height) * 0.42)) * k, title.width * k, title.height * k);

    // The chase. The cat gains a little, then loses it again.
    const beat = moving ? time : 0;
    const spread = Math.min(40, (w - 26) / 2);
    const frame = Math.floor(beat / STEP_MS) % STRIDE.length;
    const gain = Math.sin(beat / 1700) * 4;
    const hop = frame % 2 ? 0 : 1;
    const put = (sheet, cell, x, down = 0) => drawSprite(ctx, sheet, cell, true, Math.round(x * k), (feet - down) * k, CELL * k);
    const shade = (x, r) => {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(x * k, feet * k, r * k, r * 0.3 * k, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    };
    const [cat, rat, cheese] = [middle - spread + 2 + gain, middle - 1, middle + spread];
    shade(cat, 12);
    shade(rat, 9);
    shade(cheese, 7);
    put(art.cat, STRIDE[(frame + 1) % STRIDE.length], cat);
    put(this.rat, frame, rat, hop);
    const float = Math.sin(beat / 260) * 1.5;
    const [cx, cy] = [cheese * k, (feet - 13 + float) * k];
    const glow = ctx.createRadialGradient(cx, cy, 3 * k, cx, cy, 20 * k);
    glow.addColorStop(0, 'rgba(255, 236, 150, 0.7)');
    glow.addColorStop(1, 'rgba(255, 226, 109, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 20 * k, cy - 20 * k, 40 * k, 40 * k);
    ctx.drawImage(art.cheese, cx - 11 * k, cy - 11 * k, 22 * k, 22 * k);
    if (this.name) this.tag(rat * k, (feet + 2) * k);
  }

  // Your name, as it will look over your rat in a race.
  tag(x, y) {
    const { ctx, k } = this;
    ctx.font = `${7 * k}px 'Jersey 15'`;
    ctx.textAlign = 'center';
    const w = ctx.measureText(this.name).width + 5 * k;
    ctx.fillStyle = '#17100f';
    ctx.fillRect(x - w / 2 - k, y - k, w + 2 * k, 9 * k);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - w / 2, y, w, 7 * k);
    ctx.fillStyle = '#17100f';
    ctx.fillText(this.name, x, y + 5.8 * k);
  }
}
