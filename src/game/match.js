// One race, as the referee sees it. The room's host runs this, and it alone decides what happened.
import { catTurn, newCat, sleep } from './cat.js';
import { CORNERS, SIDE, at, buildMaze, distances, placeCheese } from './maze.js';

export const CHEESE_TO_WIN = 3;
export const STEP_MS = 200; // how long a rat takes over one square
export const OUT_MS = 3000; // how long a caught rat sits out, back in its corner
export const OUT_EMPTY_MS = 5000; // and one that had no cheese to lose
const SAFE_MS = 2000; // how long after that before the cat will look at it again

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
      playing ? { id, row: CORNERS[id][0], col: CORNERS[id][1], score: 0, steps: CLUMP, at: 0, outUntil: 0, safeUntil: 0 } : null,
    );
    this.running.forEach((rat) => this.look(rat));
    this.cheese = placeCheese(floor, this.running, random);
    this.drops = []; // cheeses that caught rats let go of
    this.dropped = null; // and the latest of them, if the last rat caught had one
    this.winner = null;
    this.cat = cat ? newCat(random, floor) : null;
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

  // The rat drops a cheese where it was caught, for anyone to take, and sits out in its corner. With
  // none to drop, it sits out longer. `dropped` is where the cheese fell, or null.
  caught(rat, now) {
    sleep(this.cat);
    const drop = rat.score > 0 ? this.nearest(rat, rat) : null;
    if (drop) {
      this.drops.push(drop);
      rat.score -= 1;
    }
    const [row, col] = CORNERS[rat.id];
    Object.assign(rat, this.nearest({ row, col }, rat));
    rat.outUntil = now + (drop ? OUT_MS : OUT_EMPTY_MS);
    rat.safeUntil = rat.outUntil + SAFE_MS;
    this.look(rat);
    this.dropped = drop;
  }

  // The nearest square to a place with no cheese on it and nobody there but this rat.
  nearest({ row, col }, rat) {
    const away = distances(this.floor, row, col);
    const taken = new Set([this.cheese, ...this.drops, ...this.running.filter((r) => r !== rat)].map((t) => at(t.row, t.col)));
    const i = [...away.keys()].filter((n) => away[n] >= 0 && !taken.has(n)).reduce((best, n) => (away[n] < away[best] ? n : best));
    return { row: Math.floor(i / SIDE), col: i % SIDE };
  }

  // 'no' leaves the rat where it was; otherwise 'move', 'cheese', 'win', or 'caught' by the cat.
  move(id, row, col, now) {
    const rat = this.rats[id];
    if (!rat || this.winner !== null || now < rat.outUntil) return 'no';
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
    const drop = this.drops.findIndex((d) => d.row === row && d.col === col);
    const main = row === this.cheese.row && col === this.cheese.col;
    if (drop === -1 && !main) return 'move';
    rat.score += 1;
    if (rat.score === CHEESE_TO_WIN) {
      this.winner = id;
      return 'win';
    }
    if (main) this.cheese = placeCheese(this.floor, this.running, this.random, this.drops);
    else this.drops.splice(drop, 1);
    return 'cheese';
  }
}
