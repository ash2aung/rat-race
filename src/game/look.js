// What a rat wears, as six small numbers: fur, hat, hat colour, shirt pattern, shirt colour, pants.
// src/ui/rats.js names and draws them, in this order.
export const PARTS = ['fur', 'hat', 'hatColour', 'pattern', 'shirt', 'pants'];
export const SIZES = [8, 9, 12, 7, 12, 12];

// Null for anything that isn't a look: these arrive from other people's browsers.
export const cleanLook = (look) =>
  Array.isArray(look) && look.length === SIZES.length && look.every((n, i) => Number.isInteger(n) && n >= 0 && n < SIZES[i]) ? [...look] : null;

export const shuffleLook = (random = Math.random) => {
  const look = SIZES.map((size) => Math.floor(random() * size));
  // Pants the colour of the shirt make one shapeless block.
  if (look[5] === look[4]) look[5] = (look[5] + 1 + Math.floor(random() * (SIZES[5] - 1))) % SIZES[5];
  return look;
};

// The original game's four rats. Bots still wear these.
const CAP = 1;
const BLACK = 11;
export const classicLook = (id) => [0, CAP, [3, 2, 7, 5][id], 0, BLACK, [4, 2, 7, 6][id]];
