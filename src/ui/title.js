// The rat on the welcome picture: yours, running for the cheese.
import { CELL, pixels } from './rats.js';

const RUNNING = 6; // the frame, facing left as drawn
const AT = [0, 43]; // where its 32x32 box goes in the picture, which is 64x72

export function drawTitle(canvas, look) {
  const small = Object.assign(document.createElement('canvas'), { width: CELL, height: CELL });
  small.getContext('2d').putImageData(new ImageData(pixels(look, RUNNING), CELL), 0, 0);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(AT[0] + CELL, AT[1]);
  ctx.scale(-1, 1);
  ctx.drawImage(small, 0, 0);
  ctx.restore();
}
