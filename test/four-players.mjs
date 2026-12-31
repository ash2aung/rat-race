// Four separate browsers make, join and finish a race through the real server.
//
//   npm run test:online                                             (this computer, server included)
//   npm run test:online -- --url https://ash2aung.me/rat-race/      (the live game)
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { build, preview } from 'vite';
import { chromium, devices } from 'playwright';

const args = process.argv.slice(2);
let url = args.includes('--url') ? args[args.indexOf('--url') + 1] : null;
let server;
let rooms;
if (!url) {
  process.env.VITE_SERVER = 'ws://localhost:8791';
  await build({ logLevel: 'error', build: { outDir: 'shots/dist' } });
  rooms = spawn('npx', ['wrangler', 'dev', '--port', '8791', '--var', 'ORIGINS:http://localhost:4395'], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  rooms.stderr.on('data', (d) => /error/i.test(d) && process.stderr.write(d));
  for (let i = 0; i < 60 && !(await fetch('http://localhost:8791/').catch(() => null)); i++) await new Promise((r) => setTimeout(r, 250));
  server = await preview({ build: { outDir: 'shots/dist' }, preview: { port: 4395, strictPort: true } });
  url = 'http://localhost:4395/rat-race/';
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

  // The host may remove bots, never people, and a guest may do neither.
  if (await host.locator('#seats button').count()) throw new Error('a person was offered for removal');
  if (await guests[0].locator('#seats button').count()) throw new Error('a guest was offered the bot buttons');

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
  const looks = await Promise.all(all.map((p) => p.evaluate(() => JSON.stringify([window.__ratRace().racers.map((r) => r.look), JSON.parse(localStorage.getItem('rat-race:look')), window.__ratRace().you]))));
  const worn = looks.map((text) => JSON.parse(text));
  for (const [seen, own, you] of worn) {
    if (JSON.stringify(seen) !== JSON.stringify(worn[0][0]) || JSON.stringify(seen[you]) !== JSON.stringify(own)) throw new Error('the four screens disagree about who wears what');
  }
  console.log('everyone sees everyone dressed as they chose');
  if (new Set(boards).size !== 1) throw new Error(`the four screens disagree\n${boards.join('\n')}`);
  console.log('all four screens agree', boards[0].slice(0, 70));
  await host.screenshot({ path: 'shots/race.png' });
  await guests[2].screenshot({ path: 'shots/race-phone.png' });

  // One drops off the network and comes back to the same seat.
  await guests[1].context().setOffline(true);
  await guests[1].evaluate(() => window.__ratRaceDrop());
  await guests[1].waitForSelector('#gap:not([hidden])', { timeout: 5000 });
  await host.waitForTimeout(1500);
  await guests[1].context().setOffline(false);
  await guests[1].waitForSelector('#gap', { state: 'hidden', timeout: 8000 });
  await guests[1].waitForTimeout(500);
  const [mine, theirs] = await Promise.all([host, guests[1]].map((p) => p.evaluate(() => JSON.stringify(window.__ratRace().rats.map((r) => r && [r.row, r.col, r.score])))));
  if (mine !== theirs) throw new Error(`came back to a different race\n${mine}\n${theirs}`);
  console.log('a dropped player gets back into the same race');

  await guests[0].close();
  await host.waitForFunction(() => document.querySelectorAll('.score').length === 3, null, { timeout: 8000 });
  console.log('the race goes on without a player who leaves');
  await host.click('.race .leave');
  await guests[1].waitForTimeout(500);
  await guests[2].click('.race .leave');
  await guests[1].waitForSelector('.lobby:not([hidden])', { timeout: 8000 });
  console.log('the last one is told:', await guests[1].textContent('#lobby-note'));

  // They lead the room now, and can race a bot.
  await guests[1].click(`#seats [data-seat='0']`);
  await guests[1].screenshot({ path: 'shots/lobby-bot.png' });
  await guests[1].click('#start');
  await guests[1].waitForSelector('#result:not([hidden])', { timeout: 150000 });
  await guests[1].waitForTimeout(300);
  await guests[1].screenshot({ path: 'shots/result.png' });
  console.log('then races a bot:', await guests[1].textContent('#result-title'));

  if (errors.length) throw new Error(errors.join('\n'));
  console.log('OK');
} finally {
  await browser.close();
  if (rooms) process.kill(-rooms.pid);
}
process.exit(0);
