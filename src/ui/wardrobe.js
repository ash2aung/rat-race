// The screen where you dress your rat. What you choose is kept in this browser for next time.
import { cleanLook, shuffleLook } from '../game/look.js';
import { portrait } from './board.js';
import { COLOUR_CHOICES, FUR_CHOICES, HAT_NAMES, PATTERNS } from './rats.js';

const KEPT = 'rat-race:look';
const [HAT, HAT_COLOUR] = [1, 2];
// What there is to choose, in the order a look lists it. A rail of colours, or of pictures of the rat.
const RAILS = [
  { title: 'Fur', colours: FUR_CHOICES },
  { title: 'Hat', pictures: HAT_NAMES },
  { title: 'Hat colour', colours: COLOUR_CHOICES },
  { title: 'Shirt', pictures: PATTERNS },
  { title: 'Shirt colour', colours: COLOUR_CHOICES },
  { title: 'Pants', colours: COLOUR_CHOICES },
];
// It walks on the spot, turning round so you see all of it: towards you, left, away, right.
const TURNS = [{ frames: [0, 1, 2, 1] }, { frames: [6, 7, 8, 7] }, { frames: [3, 4, 5, 4] }, { frames: [6, 7, 8, 7], flip: true }];
const PACE_MS = 150;
const STEPS = 12; // before it turns

const $ = (id) => document.getElementById(id);

export class Wardrobe {
  constructor(onChange) {
    this.onChange = onChange;
    try {
      this.look = cleanLook(JSON.parse(localStorage.getItem(KEPT)));
    } catch {
      // Not something this game wrote.
    }
    this.look ??= shuffleLook();
    this.step = 0;
  }

  // Once the art is in.
  start() {
    $('rails').replaceChildren(...RAILS.map((rail, part) => this.rail(rail, part)));
    this.show();
    this.save();
  }

  rail({ title, colours, pictures }, part) {
    const set = document.createElement('fieldset');
    set.className = pictures ? 'rail rail--pictures' : 'rail';
    const legend = document.createElement('legend');
    const chosen = document.createElement('span');
    legend.append(`${title}: `, chosen);
    set.append(legend);
    (colours ?? pictures).forEach((choice, i) => {
      const label = document.createElement('label');
      const input = Object.assign(document.createElement('input'), { type: 'radio', name: `rail-${part}`, value: i });
      input.setAttribute('aria-label', choice.name ?? choice);
      input.addEventListener('change', () => this.wear(part, i));
      label.title = choice.name ?? choice;
      label.append(input, document.createElement(pictures ? 'canvas' : 'i'));
      if (colours) label.style.setProperty('--swatch', choice.colour);
      set.append(label);
    });
    return set;
  }

  wear(part, choice) {
    this.look = this.look.with(part, choice);
    this.show();
    this.save();
  }

  shuffle() {
    this.look = shuffleLook();
    this.show();
    this.save();
  }

  save() {
    localStorage.setItem(KEPT, JSON.stringify(this.look));
    this.onChange(this.look);
  }

  show() {
    [...$('rails').children].forEach((set, part) => {
      const { colours, pictures } = RAILS[part];
      const chosen = (colours ?? pictures)[this.look[part]];
      set.querySelector('legend span').textContent = chosen.name ?? chosen;
      set.querySelectorAll('input').forEach((input, i) => (input.checked = i === this.look[part]));
      set.querySelectorAll('canvas').forEach((canvas, i) => portrait(canvas, this.look.with(part, i), 1, false, true));
      set.disabled = part === HAT_COLOUR && this.look[HAT] === 0;
    });
    this.draw();
  }

  draw() {
    const { frames, flip } = TURNS[Math.floor(this.step / STEPS) % TURNS.length];
    portrait($('mirror'), this.look, this.still ? 1 : frames[this.step % frames.length], !this.still && flip);
  }

  open(on) {
    clearInterval(this.walking);
    this.step = 0;
    if (!on) return;
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.draw();
    if (this.still) return;
    this.walking = setInterval(() => {
      this.step += 1;
      this.draw();
    }, PACE_MS);
  }
}
