// One race, as the referee sees it. The room's host runs this, and it alone decides what happened.
import { CORNERS, SIDE, at, buildMaze, placeCheese } from './maze.js';

export const CHEESE_TO_WIN = 3;
export const STEP_MS = 130; // how long a rat takes over one square

// A rat may take a few steps early, because the network delivers them in clumps, but not go faster
// than STEP_MS over any distance. The slack covers two clocks not running quite alike.
const CLUMP = 4;
const SLACK = 0.93;

export class Match {
  constructor(seats, { random = Math.random, floor = buildMaze(random) } = {}) {
    this.random = random;
    this.floor = floor;
    this.seen = new Uint8Array(SIDE * SIDE);
    this.rats = seats.map((playing, id) =>
      playing ? { id, row: CORNERS[id][0], col: CORNERS[id][1], score: 0, steps: CLUMP, at: 0 } : null,
    );
    this.running.forEach((rat) => this.look(rat));
    this.cheese = placeCheese(floor, this.running, random);
    this.winner = null;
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

  // 'no' leaves the rat where it was; otherwise 'move', 'cheese' or 'win'.
  move(id, row, col, now) {
    const rat = this.rats[id];
    if (!rat || this.winner !== null) return 'no';
    if (Math.abs(rat.row - row) + Math.abs(rat.col - col) !== 1 || !this.floor[at(row, col)]) return 'no';
    if (this.running.some((r) => r.row === row && r.col === col)) return 'no';

    const steps = Math.min(CLUMP, rat.steps + (now - rat.at) / (STEP_MS * SLACK));
    if (steps < 1) return 'no';
    rat.steps = steps - 1;
    rat.at = now;
    rat.row = row;
    rat.col = col;
    this.look(rat);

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
