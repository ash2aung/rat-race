// Game codes: four letters, with no vowels, so no code spells anything.
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
export const CODE_LENGTH = 4;
export const CODE = new RegExp(`^[${LETTERS}]{${CODE_LENGTH}}$`);

export const cleanCode = (text) =>
  [...String(text ?? '').toUpperCase()].filter((c) => LETTERS.includes(c)).join('').slice(0, CODE_LENGTH);

export const newCode = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(CODE_LENGTH)), (n) => LETTERS[n % LETTERS.length]).join('');
