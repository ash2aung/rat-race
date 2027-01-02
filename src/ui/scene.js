// Puts a race's map together out of the pieces in art/maps.png (drawn by tools/draw-maps.py). The
// room picks the setting and the walls; which piece goes where comes from the walls themselves, so
// every player sees the same map without any of it being sent.
import { CORNERS, SIDE, at } from '../game/maze.js';

export const SQ = 20;
export const FACE = 9; // how much of a wall's front shows below its top
export const BLOCK = 108; // one setting's pieces
const TALL = 4; // how far props and landmarks rise above their own squares
const INK = '#120c10';

// In the order they're drawn in the sheet. chequer: two floors by turns, otherwise a mix of four.
export const SETTINGS = [
  { name: 'The Kitchen', page: '#d9c7a4', fog: '#2b2430', dots: '#352d3b', light: '#c89465', chequer: true },
  { name: 'The Cellar', page: '#b3a7b5', fog: '#241c2b', dots: '#2e2536', light: '#7b6985' },
  { name: 'The Sewer', page: '#a9b9a6', fog: '#182527', dots: '#203033', light: '#76968e' },
  { name: 'The Garden', page: '#c9cf9f', fog: '#1b2a22', dots: '#24362b', light: '#6fae68' },
  { name: 'The Toy Room', page: '#d6bfc0', fog: '#2a2238', dots: '#352b46', light: '#8393c6' },
  { name: 'The Back Street', page: '#b4b3b8', fog: '#1e1f2b', dots: '#282a38', light: '#8b6d79' },
];

// Where each kind of piece starts in a setting's top row, and how many there are.
const FLOORS = [0, 4];
const DETAILS = [4, 4];
export const TOPS = [8, 3];
export const FRONTS = [11, 2];
const ODD_FRONT = [13, 1]; // a window, a drain, some ivy
const TOPPERS = [14, 3];
export const PROPS = 6; // in the row below

const seedOf = (floor) => floor.reduce((n, open) => Math.imul(n ^ (open + 1), 16777619), 2166136261);

function dice(n) {
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The squares of each landmark: a wall where the maze would have had a path is the middle of one.
export function landmarksOf(floor) {
  const blocks = [];
  for (let r = 1; r < SIDE; r += 2) {
    for (let c = 1; c < SIDE; c += 2) {
      if (!floor[at(r, c)]) blocks.push([-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => at(r + i, c + j))));
    }
  }
  return blocks;
}

// The outer wall as it looks before anyone has seen what joins on to it.
export const drawOutside = (sheet, floor, setting, colours) => {
  const bare = floor.map((_, i) => (i % SIDE && i % SIDE < SIDE - 1 && i > SIDE && i < SIDE * (SIDE - 1) ? 1 : 0));
  return drawScene(sheet, bare, setting, colours, seedOf(floor));
};

// The whole map, 20 pixels a square.
export function drawScene(sheet, floor, setting, colours, seed = seedOf(floor)) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE * SQ;
  const ctx = canvas.getContext('2d');
  const { light, chequer } = SETTINGS[setting];
  let random = dice(seed);
  const chance = (p) => random() < p;
  const top = setting * BLOCK;
  const small = ([from, count], x, y, h = SQ) => {
    ctx.drawImage(sheet, (from + Math.floor(random() * count)) * SQ, top, SQ, h, x, y, SQ, h);
  };
  const rect = (colour, x, y, w, h) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w, h);
  };
  // Deals pieces out so that all are seen before any comes round again.
  const deal = (count) => {
    let hand = [];
    return () => {
      if (!hand.length) hand = Array.from({ length: count }, (_, i) => i);
      return hand.splice(Math.floor(random() * hand.length), 1)[0];
    };
  };
  const nextProp = deal(PROPS);
  const nextLandmark = deal(2);

  const open = (r, c) => r >= 0 && c >= 0 && r < SIDE && c < SIDE && !!floor[at(r, c)];
  const each = (visit) => {
    for (let r = 0; r < SIDE; r++) for (let c = 0; c < SIDE; c++) visit(r, c, c * SQ, r * SQ);
  };

  const landmarks = landmarksOf(floor);
  const covered = new Set(landmarks.flat());
  const near = (r, c) => [[-1, 0], [0, 1], [1, 0], [0, -1]].map(([a, b]) => open(r + a, c + b));
  const alone = (r, c) => r > 0 && c > 0 && r < SIDE - 1 && c < SIDE - 1 && near(r, c).every(Boolean);

  // The ground, then what lies on it, then the shade that things throw down and to the right.
  each((r, c, x, y) => {
    small(chequer ? [((r + c) % 2) + (chance(0.12) ? 2 : 0), 1] : FLOORS, x, y);
    if (open(r, c) && !CORNERS.some(([a, b]) => a === r && b === c) && chance(0.085)) small(DETAILS, x, y);
  });
  CORNERS.forEach(([r, c], id) => {
    const [x, y] = [c * SQ, r * SQ];
    rect(INK, x + 2, y + 5, 16, 12);
    rect(colours[id], x + 3, y + 6, 14, 10);
    ctx.globalAlpha = 0.35;
    rect('#ffffff', x + 5, y + 8, 10, 1);
    rect(INK, x + 5, y + 13, 10, 1);
    ctx.globalAlpha = 1;
  });
  ctx.globalAlpha = 0.28;
  each((r, c, x, y) => {
    if (!open(r, c)) return;
    const [up, , , left] = near(r, c);
    if (!up && !alone(r - 1, c)) rect(INK, x, y, SQ, 4);
    if (!left && !alone(r, c - 1)) rect(INK, x, y + (up ? 0 : 4), 3, SQ - (up ? 0 : 4));
  });
  each((r, c, x, y) => {
    if (open(r, c) || !alone(r, c) || covered.has(at(r, c))) return;
    ctx.beginPath();
    ctx.ellipse(x + 11, y + 16, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  each((r, c, x, y) => {
    if (open(r, c)) return;
    if (landmarks.some((block) => block[6] === at(r, c))) {
      // Drawn from its bottom row, so it stands in front of everything behind it.
      ctx.drawImage(sheet, nextLandmark() * 60, top + 44, 60, 64, x, y - 2 * SQ - TALL, 60, 64);
    }
    if (covered.has(at(r, c))) return;
    if (alone(r, c)) {
      ctx.drawImage(sheet, nextProp() * SQ, top + SQ, SQ, 24, x, y - TALL, SQ, 24);
      return;
    }
    const [up, right, down, left] = near(r, c);
    const face = down ? FACE : 0;
    random = dice(seed ^ Math.imul(at(r, c) + 1, 0x9e3779b1)); // the same pieces here, whatever is next to it
    small(TOPS, x, y, SQ - face);
    if (up) rect(light, x, y + 1, SQ, 1);
    if (left) rect(light, x + 1, y + (up ? 1 : 0), 1, SQ - face - (up ? 1 : 0));
    if (down) {
      small(chance(0.14) ? ODD_FRONT : FRONTS, x, y + SQ - FACE, FACE);
      rect(INK, x, y + SQ - FACE - 1, SQ, 1);
      rect(INK, x, y + SQ - 1, SQ, 1);
    }
    if (up) rect(INK, x, y, SQ, 1);
    if (left) rect(INK, x, y, 1, SQ);
    if (right) rect(INK, x + SQ - 1, y, 1, SQ);
    // Where two walls meet round a square of floor.
    if (!up && !left && open(r - 1, c - 1)) rect(INK, x, y, 1, 1);
    if (!up && !right && open(r - 1, c + 1)) rect(INK, x + SQ - 1, y, 1, 1);
    if (!down && !left && open(r + 1, c - 1)) rect(INK, x, y + SQ - FACE - 1, 1, FACE + 1);
    if (!down && !right && open(r + 1, c + 1)) rect(INK, x + SQ - 1, y + SQ - FACE - 1, 1, FACE + 1);
    if (r > 0 && down && chance(0.16)) small(TOPPERS, x, y - 8);
  });
  return canvas;
}

// What's over the squares nobody has been near.
export function drawFog(setting) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE * SQ;
  const ctx = canvas.getContext('2d');
  const { fog, dots } = SETTINGS[setting];
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = dots;
  // Paw prints, wandering off into the dark.
  for (let y = 0; y < SIDE; y += 2) {
    for (let x = (y / 2) % 2; x < SIDE; x += 2) {
      const [a, b] = [x * SQ + 6, y * SQ + 6];
      for (const [i, j, w, h] of [[2, 4, 4, 3], [0, 2, 2, 2], [3, 0, 2, 2], [6, 2, 2, 2]]) ctx.fillRect(a + i, b + j, w, h);
    }
  }
  return canvas;
}
