// Turns presses into steps. One press is one square, however long the finger takes to lift. Holding
// on starts a walk, at a pace you can stop on the square you meant.
export const HOLD_MS = 300; // held this long, a press becomes a walk
const EARLY_MS = 450; // a turn pressed this early is still taken at the corner
const QUEUE = 2; // presses waiting while the rat finishes a square

export class Steering {
  constructor() {
    this.clear();
  }

  clear() {
    this.taps = []; // presses not yet walked, oldest first
    this.held = []; // directions still held, newest first
  }

  press(dir, now) {
    this.held = [{ dir, at: now, went: false }, ...this.held.filter((h) => h.dir !== dir)];
    this.taps = [...this.taps, { dir, at: now }].slice(-QUEUE);
  }

  release(dir) {
    this.held = this.held.filter((h) => h.dir !== dir);
  }

  // Takes at most one step. tryStep(dir, turn) says if the rat could go; turn is whether it should
  // at least face that way when it can't.
  next(now, tryStep) {
    this.taps = this.taps.filter((tap) => now - tap.at < EARLY_MS);
    for (const tap of [...this.taps]) {
      const carried = this.held.some((h) => h.dir !== tap.dir);
      if (tryStep(tap.dir, !carried)) {
        this.taps.splice(0, this.taps.indexOf(tap) + 1);
        for (const h of this.held) if (h.dir === tap.dir) h.went = true;
        return true;
      }
      // With another key held, the press waits for the corner. Otherwise it was into a wall.
      if (!carried) this.taps.splice(this.taps.indexOf(tap), 1);
    }
    for (const h of this.held) {
      if (this.taps.some((tap) => tap.dir === h.dir)) continue;
      if (now - h.at < HOLD_MS) return false;
      if (tryStep(h.dir, false)) return (h.went = true);
      if (h.went) return false; // an older key only carries you to the corner, never on from it
    }
    return false;
  }
}
