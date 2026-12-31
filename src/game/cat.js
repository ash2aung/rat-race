// The cat. It naps, prowls the maze, and runs down any rat it gets close to. It's quicker than a
// strolling rat and slower than a running one, and it tires. It won't go into the corners.
import { CORNERS, SIDE, at, distances } from './maze.js';

export const MODES = ['nap', 'prowl', 'chase'];
const PROWL_MS = 460;
const CHASE_MS = 270;
const SIGHT = 7; // steps, along the paths
const WIND = 16; // steps it can chase before it needs a rest
const FULL = 20; // steps it wanders off after a catch before it hunts again
const TIRED = 6; // and after a chase that came to nothing
const FIRST_NAP_MS = 5000;
const NAP_MS = 4000;

const corners = new Set(CORNERS.map(([r, c]) => at(r, c)));
const middle = Math.floor(SIDE / 2);

export function newCat(random, floor) {
  // Near the middle, unless there's something standing there.
  const from = distances(floor, 1, 1);
  const far = (i) => Math.abs(Math.floor(i / SIDE) - middle) + Math.abs((i % SIDE) - middle);
  const free = [...from.keys()].filter((i) => from[i] >= 0).sort((a, b) => far(a) - far(b)).slice(0, 4);
  const spot = free[Math.floor(random() * free.length)];
  return { row: Math.floor(spot / SIDE), col: spot % SIDE, mode: 'nap', nap: FIRST_NAP_MS, wind: WIND, full: 0, goal: null };
}

// One turn: changes the cat, and returns how long until the next.
export function catTurn(match, now, random = Math.random) {
  const { cat, floor } = match;
  if (cat.nap) {
    const rest = cat.nap;
    cat.nap = 0;
    cat.mode = 'nap';
    return rest;
  }
  const away = distances(floor, cat.row, cat.col);
  const prey = match.running
    .filter((rat) => now >= rat.safeUntil && !corners.has(at(rat.row, rat.col)))
    .map((rat) => ({ i: at(rat.row, rat.col), far: away[at(rat.row, rat.col)] }))
    .sort((a, b) => a.far - b.far)[0];

  if (cat.full) cat.full--;
  if (prey && !cat.full && prey.far <= (cat.mode === 'chase' ? SIGHT + 4 : SIGHT)) {
    if (cat.mode !== 'chase') cat.wind = WIND;
    cat.mode = 'chase';
    cat.goal = prey.i;
    if (cat.wind-- <= 0) {
      sleep(cat, TIRED);
      return 0;
    }
  } else {
    const here = at(cat.row, cat.col);
    if (cat.mode !== 'prowl' || cat.goal === null || cat.goal === here) {
      const spots = [...away.keys()].filter((i) => away[i] > 6 && !corners.has(i));
      cat.goal = spots[Math.floor(random() * spots.length)];
    }
    cat.mode = 'prowl';
  }

  const back = distances(floor, Math.floor(cat.goal / SIDE), cat.goal % SIDE);
  const here = at(cat.row, cat.col);
  const next = [-SIDE, 1, SIDE, -1].map((d) => here + d).find((i) => back[i] >= 0 && back[i] < back[here] && !corners.has(i));
  if (next === undefined) cat.goal = null;
  else [cat.row, cat.col] = [Math.floor(next / SIDE), next % SIDE];
  return cat.mode === 'chase' ? CHASE_MS : PROWL_MS;
}

export function sleep(cat, full = FULL) {
  Object.assign(cat, { mode: 'nap', nap: NAP_MS, full, goal: null });
}
