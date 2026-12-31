// Four separate browsers make, join and finish a race over the real network.
//
//   npm run build && npm run test:online [-- --url https://ash2aung.me/rat-race/]
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { chromium, devices } from 'playwright';

const args = process.argv.slice(2);
let url = args.includes('--url') ? args[args.indexOf('--url') + 1] : null;
let server;
if (!url) {
  server = await preview({ preview: { port: 4391, strictPort: true } });
  url = 'http://localhost:4391/rat-race/';
}
mkdirSync('shots', { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
const player = async (name, options = { viewport: { width: 1280, height: 800 } }, to = url) => {
  const page = await (await browser.newContext(options)).newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.goto(to);
  await page.fill('#name', name);
  return page;
};
const seats = (page) => page.locator('#seats b').allTextContents();

try {
  const host = await player('Ash');
  await host.screenshot({ path: 'shots/menu.png' });
  await host.click('#make');
  await host.waitForSelector('.lobby:not([hidden])', { timeout: 12000 });
  const code = await host.textContent('#lobby-code');
  console.log('code', code);

  const phone = { ...devices['iPhone 13'], defaultBrowserType: undefined };
  const guests = [
    await player('Brandon'),
    await player('Khanh', undefined, `${url}?game=${code}`),
    await player('Kyaw', phone, `${url}?game=${code}`),
  ];
  for (const [i, guest] of guests.entries()) {
    if (i === 0) await guest.fill('#code', code.toLowerCase());
    const began = Date.now();
    await guest.click('#join-form button');
    await guest.waitForSelector('.lobby:not([hidden])', { timeout: 12000 });
    console.log(`guest ${i + 1} in after ${Date.now() - began} ms`);
  }
  await host.waitForFunction(() => document.querySelectorAll('.seat:not(.is-empty)').length === 4);
  console.log('seats', await seats(host));
  await host.screenshot({ path: 'shots/lobby.png' });

  const fifth = await player('Fifth', undefined, `${url}?game=${code}`);
  await fifth.click('#join-form button');
  await fifth.waitForFunction(() => /four players/.test(document.querySelector('#menu-status').textContent), null, { timeout: 12000 });
  console.log('a fifth player is turned away');

  await host.click('#start');
  const all = [host, ...guests];
  await Promise.all(all.map((p) => p.waitForSelector('.race:not([hidden])')));
  await host.screenshot({ path: 'shots/count.png' });
  await host.waitForTimeout(3300);

  // Everyone mashes keys at random until someone has won.
  const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
  const done = () => host.locator('#result').isVisible();
  const play = async (page) => {
    const until = Date.now() + 8000;
    while (Date.now() < until && !(await done())) {
      const key = keys[Math.floor(Math.random() * 4)];
      await page.keyboard.down(key);
      await page.waitForTimeout(250 + Math.random() * 400);
      await page.keyboard.up(key);
    }
  };
  await Promise.all(all.map(play));
  await host.waitForTimeout(1200);
  const boards = await Promise.all(all.map((p) => p.evaluate(() => {
    const v = window.__ratRace();
    return JSON.stringify([v.rats.map((r) => [r.row, r.col, r.score]), v.cheese]);
  })));
  if (new Set(boards).size !== 1) throw new Error(`the four screens disagree\n${boards.join('\n')}`);
  console.log('all four screens agree', boards[0].slice(0, 70));
  await host.screenshot({ path: 'shots/race.png' });
  await guests[2].screenshot({ path: 'shots/race-phone.png' });

  await guests[0].close({ runBeforeUnload: false });
  await host.waitForFunction(() => /bot/.test(document.querySelector('#scores').textContent), null, { timeout: 12000 });
  console.log('a player who leaves is replaced by a bot');
  await host.waitForSelector('#result:not([hidden])', { timeout: 60000 });
  await guests[1].waitForSelector('#result:not([hidden])', { timeout: 5000 });
  await host.waitForTimeout(300);
  await host.screenshot({ path: 'shots/result.png' });
  await guests[2].screenshot({ path: 'shots/result-phone.png' });
  console.log('finished:', await host.textContent('#result-title'));

  await host.click('#again');
  await guests[1].waitForSelector('#result', { state: 'hidden' });
  console.log('a second race starts for everyone');
  await host.click('.race .leave');
  await guests[1].waitForSelector('.menu:not([hidden])', { timeout: 12000 });
  console.log('guests hear that the host left:', await guests[1].textContent('#menu-status'));

  if (errors.length) throw new Error(errors.join('\n'));
  console.log('OK');
} finally {
  await browser.close();
  await server?.close();
}
process.exit(0);
