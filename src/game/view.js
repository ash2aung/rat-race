// One race, as a player sees it. Your own steps show at once; the host's answers settle them.
import { CORNERS, SIDE, at } from './maze.js';
import { decode, encodeMove } from './protocol.js';

const LOST_MS = 2000; // a step unanswered this long never arrived

export class RaceView {
  constructor(you, racers, send) {
    this.you = you;
    this.racers = racers;
    this.send = send;
    this.ready = false;
  }

  // Takes one packet from the host. Returns it decoded, or null if it wasn't for this race.
  receive(bytes) {
    const p = decode(bytes);
    if (!p) return null;
    if (p.type === 'start') {
      this.race = p.race;
      this.floor = p.floor;
      this.cheese = p.cheese;
      this.seen = new Uint8Array(SIDE * SIDE);
      this.pending = [];
      this.winner = null;
      this.rats = this.racers.map((racer, id) => {
        if (!racer) return null;
        const [row, col] = CORNERS[id];
        return { id, row, col, score: 0, facing: row === 1 ? 'down' : 'up', shown: { row, col } };
      });
      this.rats.forEach((rat) => rat && this.look(rat.row, rat.col));
      this.ready = true;
      return p;
    }
    const rat = this.ready && p.race === this.race ? this.rats[p.id] : null;
    if (!rat) return null;
    this.put(rat, p.row, p.col);
    if (p.type !== 'move') rat.score += 1;
    if (p.type === 'cheese') this.cheese = p.cheese;
    if (p.type === 'win') this.winner = p.id;

    // The host answers every one of your steps, in order, with where that left you: a yes names the
    // step's own square, a no names another. Whatever is still unanswered goes back on top.
    if (p.id === this.you) {
      const yes = this.pending.findIndex((step) => step.row === p.row && step.col === p.col);
      this.pending.splice(0, Math.max(yes, 0) + 1);
      this.pending = this.pending.filter((step) => performance.now() - step.at < LOST_MS);
      for (const step of this.pending) if (this.canEnter(rat, step.row, step.col)) this.put(rat, step.row, step.col);
    }
    return p;
  }

  put(rat, row, col) {
    if (row !== rat.row) rat.facing = row > rat.row ? 'down' : 'up';
    else if (col !== rat.col) rat.facing = col > rat.col ? 'right' : 'left';
    rat.row = row;
    rat.col = col;
    this.look(row, col);
  }

  look(row, col) {
    for (let r = row - 1; r <= row + 1; r++) for (let c = col - 1; c <= col + 1; c++) this.seen[at(r, c)] = 1;
  }

  leave(id) {
    if (this.rats) this.rats[id] = null;
  }

  canEnter(rat, row, col) {
    return (
      Math.abs(rat.row - row) + Math.abs(rat.col - col) === 1 &&
      !!this.floor[at(row, col)] &&
      !this.rats.some((r) => r && r !== rat && r.row === row && r.col === col)
    );
  }

  // True if you moved. Walking into something only turns you to face it.
  step([dr, dc]) {
    const rat = this.rats[this.you];
    if (!rat || this.winner !== null) return false;
    const [row, col] = [rat.row + dr, rat.col + dc];
    if (!this.canEnter(rat, row, col)) return false;
    this.put(rat, row, col);
    this.pending.push({ row, col, at: performance.now() });
    this.send(encodeMove(this.you, row, col, this.race));
    return true;
  }
}
