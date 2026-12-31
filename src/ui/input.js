// Which way the player wants to go: WASD, arrows, or a thumb on the pad.
import { DIRS } from '../game/maze.js';

const KEYS = {
  KeyW: 'up', KeyA: 'left', KeyS: 'down', KeyD: 'right',
  ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right',
};

export class Input {
  constructor(pad, active) {
    this.held = []; // newest first
    this.tapped = null; // a quick press still gets its one step
    this.pad = pad;

    addEventListener('keydown', (e) => {
      const dir = KEYS[e.code];
      if (!dir || !active() || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) this.press(dir);
    });
    addEventListener('keyup', (e) => KEYS[e.code] && this.release(KEYS[e.code]));
    addEventListener('blur', () => this.clear());

    const aim = (e) => {
      const box = pad.getBoundingClientRect();
      const x = e.clientX - box.left - box.width / 2;
      const y = e.clientY - box.top - box.height / 2;
      if (Math.hypot(x, y) < box.width * 0.09) return;
      const dir = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
      if (this.held[0] === dir) return;
      this.held = [];
      this.press(dir);
      pad.dataset.dir = dir;
    };
    const lift = () => {
      this.held = [];
      delete pad.dataset.dir;
    };
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pad.setPointerCapture(e.pointerId);
      aim(e);
    });
    pad.addEventListener('pointermove', (e) => pad.hasPointerCapture(e.pointerId) && aim(e));
    pad.addEventListener('pointerup', lift);
    pad.addEventListener('pointercancel', lift);
    pad.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  press(dir) {
    this.held = [dir, ...this.held.filter((d) => d !== dir)];
    this.tapped = dir;
  }

  release(dir) {
    this.held = this.held.filter((d) => d !== dir);
  }

  clear() {
    this.held = [];
    this.tapped = null;
    delete this.pad.dataset.dir;
  }

  // The newest direction first. With two held, the older one carries you to the next turning.
  step(tryStep) {
    const wanted = [...new Set([this.tapped, ...this.held].filter(Boolean))];
    this.tapped = null;
    return wanted.some((dir) => tryStep(DIRS[dir]));
  }
}
