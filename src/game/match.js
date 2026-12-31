// One race, as the referee sees it. The room's host runs this, and it alone decides what happened.
import { catTurn, newCat, sleep } from './cat.js';
import { CORNERS, SIDE, at, buildMaze, distances, placeCheese } from './maze.js';

export const CHEESE_TO_WIN = 3;
export const STEP_MS = 200; // how long a rat takes over one square
export const STUN_MS = 1000; // how long a caught rat sees stars, back in its corner
const SAFE_MS = 3000; // and how long before the cat will look at it again

// A rat may take a few steps early, because the network delivers them in clumps, but not go faster
// than STEP_MS over any distance. The slack covers two clocks not running quite alike.
const CLUMP = 4;
const SLACK = 0.93;

export class Match {
  constructor(seats, { random = Math.random, floor = buildMaze(random), cat = false } = {}) {
    this.random = random;
    this.floor = floor;
    this.seen = new Uint8Array(SIDE * SIDE);
    this.rats = seats.map((playing, id) =>
      playing ? { id, row: CORNERS[id][0], col: CORNERS[id][1], score: 0, steps: CLUMP, at: 0, stunnedUntil: 0, safeUntil: 0 } : null,
    );
    this.running.forEach((rat) => this.look(rat));
    this.cheese = placeCheese(floor, this.running, random);
    this.winner = null;
    this.cat = cat ? newCat(random) : null;
  }

  get running() {
    return this.rats.filter(Boolean);
  }

  look({ row, col }) {
    for (let r = row - 1; r <= row + 1; r++) for (let c = col - 1; c <= col + 1; c++) this.seen[at(r, c)] = 1;
  }

  leave(id) {
    this.rats[id] = null;
  }

  // The cat's turn. Returns who it caught, if anyone, and how long until its next.
  catTurn(now) {
    const wait = catTurn(this, now, this.random);
    const prey = this.running.find((r) => r.row === this.cat.row && r.col === this.cat.col && now >= r.safeUntil);
    if (prey) this.caught(prey, now);
    return { wait, caught: prey?.id ?? null };
  }

  // Back to its corner, or the nearest free square to it, but never onto the cheese: that has to be
  // walked to. It keeps its cheeses.
  caught(rat, now) {
    sleep(this.cat);
    const [row, col] = CORNERS[rat.id];
    const away = distances(this.floor, row, col);
    const cheese = at(this.cheese.row, this.cheese.col);
    const free = [...away.keys()]
      .filter((i) => away[i] >= 0 && i !== cheese && !this.running.some((r) => r !== rat && at(r.row, r.col) === i))
      .reduce((best, i) => (away[i] < away[best] ? i : best));
    rat.row = Math.floor(free / SIDE);
    rat.col = free % SIDE;
    rat.stunnedUntil = now + STUN_MS;
    rat.safeUntil = now + SAFE_MS;
    this.look(rat);
  }

  // 'no' leaves the rat where it was; otherwise 'move', 'cheese', 'win', or 'caught' by the cat.
  move(id, row, col, now) {
    const rat = this.rats[id];
    if (!rat || this.winner !== null || now < rat.stunnedUntil) return 'no';
    if (Math.abs(rat.row - row) + Math.abs(rat.col - col) !== 1 || !this.floor[at(row, col)]) return 'no';
    if (this.running.some((r) => r.row === row && r.col === col)) return 'no';

    const steps = Math.min(CLUMP, rat.steps + (now - rat.at) / (STEP_MS * SLACK));
    if (steps < 1) return 'no';
    rat.steps = steps - 1;
    rat.at = now;
    rat.row = row;
    rat.col = col;
    this.look(rat);

    // A sleeping cat can be stepped over. Otherwise one asleep in a narrow way would shut it for good.
    if (this.cat && this.cat.mode !== 'nap' && row === this.cat.row && col === this.cat.col && now >= rat.safeUntil) {
      this.caught(rat, now);
      return 'caught';
    }
    if (row !== this.cheese.row || col !== this.cheese.col) return 'move';
    rat.score += 1;
    if (rat.score === CHEESE_TO_WIN) {
      this.winner = id;
      return 'win';
    }
    this.cheese = placeCheese(this.floor, this.running, this.random);
    return 'cheese';
  }
}
