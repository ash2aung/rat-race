// Which way the player wants to go: WASD, arrows, or a thumb on the pad.
import { DIRS } from '../game/maze.js';
import { Steering } from './steering.js';

const KEYS = {
  KeyW: 'up', KeyA: 'left', KeyS: 'down', KeyD: 'right',
  ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right',
};

export class Input {
  constructor(pad, active) {
    this.steering = new Steering();
    this.aimed = null; // where the thumb on the pad is pointing
    this.pad = pad;
    this.finger = null; // the last one down is the one that counts

    addEventListener('keydown', (e) => {
      const dir = KEYS[e.code];
      if (!dir || !active() || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) this.steering.press(dir, performance.now());
    });
    addEventListener('keyup', (e) => KEYS[e.code] && this.steering.release(KEYS[e.code]));
    addEventListener('blur', () => this.clear());

    const aim = (e) => {
      const box = pad.getBoundingClientRect();
      const x = e.clientX - box.left - box.width / 2;
      const y = e.clientY - box.top - box.height / 2;
      if (Math.hypot(x, y) < box.width * 0.09) return;
      const dir = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
      if (this.aimed === dir) return;
      this.steering.release(this.aimed);
      this.steering.press(dir, performance.now());
      this.aimed = dir;
      pad.dataset.dir = dir;
    };
    const lift = (e) => {
      if (e.pointerId !== this.finger) return;
      this.steering.release(this.aimed);
      this.aimed = null;
      delete pad.dataset.dir;
    };
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pad.setPointerCapture(e.pointerId);
      this.finger = e.pointerId;
      aim(e);
    });
    pad.addEventListener('pointermove', (e) => e.pointerId === this.finger && pad.hasPointerCapture(e.pointerId) && aim(e));
    pad.addEventListener('pointerup', lift);
    pad.addEventListener('pointercancel', lift);
    pad.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  clear() {
    this.steering.clear();
    this.aimed = null;
    delete this.pad.dataset.dir;
  }

  step(now, tryStep) {
    return this.steering.next(now, (dir, turn) => tryStep(DIRS[dir], turn));
  }
}
