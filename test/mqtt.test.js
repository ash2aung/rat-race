import { expect, test } from 'vitest';
import { packet, split } from '../src/net/mqtt.js';

test('packets survive arriving in pieces or glued together', () => {
  const sizes = [0, 5, 127, 128, 300, 20000];
  const all = Uint8Array.from(sizes.flatMap((n) => [...packet(0x30, new Uint8Array(n).fill(7))]));
  for (const chunk of [1, 3, 1000, all.length]) {
    const got = [];
    let rest = new Uint8Array(0);
    for (let i = 0; i < all.length; i += chunk) {
      const out = split(Uint8Array.from([...rest, ...all.slice(i, i + chunk)]));
      rest = out.rest;
      got.push(...out.packets.map((p) => p.body.length));
      if (chunk === 1 && i > 600) break;
    }
    if (chunk > 1) expect(got).toEqual(sizes);
    else expect(got).toEqual([0, 5, 127, 128, 300]);
  }
});
