# Rat Race

A maze race for up to four players in the browser, written in plain JavaScript with a canvas, WebSockets and a small Cloudflare Worker. The live game is at **[ash2aung.me/rat-race](https://ash2aung.me/rat-race/)**.

![The same race on a computer and a phone](docs/now-web.webp)

## Run it

You need [Node.js](https://nodejs.org) 22.19 or newer. You don't need a Cloudflare account to run it on your computer.

```bash
git clone https://github.com/ash2aung/rat-race.git
cd rat-race
npm ci
npm run play
```

Open <http://localhost:4391/rat-race/>. To try a race with more than one player, make a game there, then open the same address in a second window and join with the code. Ctrl+C stops everything.

`npm run play` is a shell script. On Windows, use WSL or the two commands below.

## Change it

`npm run play` builds the game once. While you're editing, run these in two terminals instead, and the page reloads when you save:

```bash
npm run server   # the game server, at ws://localhost:8787
npm run dev      # the page, at http://localhost:5173/rat-race/
```

If you're only working on the maze, the drawing, the bots or the cat, `npm run dev` is enough. Playing alone runs the whole game in the page.

| Command | What it does |
| --- | --- |
| `npm test` | Tests the rules, mazes, bots, cat, protocol, controls and game rooms. Takes a few seconds. |
| `npm run test:online` | Four real browsers play a race through a local server, including a dropped connection. Needs Google Chrome. |
| `npm run build` | Builds the page into `dist/`. |

## Find your way around

| Where | What's there |
| --- | --- |
| [`src/main.js`](src/main.js) | The page: menu, lobby, race and results |
| [`src/game/`](src/game) | The rules, with no drawing or networking: `maze`, `match`, `cat`, `bot`, `protocol`, and `view` (what one player's screen believes) |
| [`src/net/host.js`](src/net/host.js) | The referee: seats, countdown, and what counts as a move |
| [`src/net/online.js`](src/net/online.js) | The player's side of the connection, including getting back in after a drop |
| [`src/ui/`](src/ui) | The canvas, map art, controls and sound |
| [`server/worker.js`](server/worker.js) | The Cloudflare Worker that puts a referee behind a WebSocket |
| [`test/`](test) | The tests |
| [`tools/`](tools) | Scripts for running, publishing and packing the art |
| [`MazeGame/`](MazeGame) | The original Java version |

Good places to start changing things:

- **Speed and scoring:** the constants at the top of [`match.js`](src/game/match.js), such as `STEP_MS` and `CHEESE_TO_WIN`.
- **The cat:** the constants at the top of [`cat.js`](src/game/cat.js) set how fast it is, how far it sees and how long it naps.
- **The art:** [`draw-maps.py`](tools/draw-maps.py) draws the map pieces, and [`scene.js`](src/ui/scene.js) places them. Run it with `python3 tools/draw-maps.py` (needs Pillow). [`draw-title.py`](tools/draw-title.py) draws the title's lettering. `npm run art` packs the cheese from the Java game (needs Pillow and NumPy).
- **The rats:** [`rats.js`](src/ui/rats.js) holds their fur, hats, shirts and pants.

## How a race works

```mermaid
sequenceDiagram
    participant You as Your browser
    participant Room as Room (host.js)
    participant Them as Other players
    You->>You: draw the step straight away
    You->>Room: MOVE, 2 bytes
    Room->>Room: is that step allowed?
    Room->>You: what happened
    Room->>Them: what happened
    You->>You: correct the drawing if it differs
```

Each game code is one [Durable Object](https://developers.cloudflare.com/durable-objects/), a small room that every player holds a WebSocket to. The room runs `host.js` and has the final say. When you play alone, the same `host.js` runs inside the page.

Lobby messages are JSON. Race messages are binary ([`protocol.js`](src/game/protocol.js)), and a move looks like this:

```
0 1 0 p p r r r   r r c c c c c n

010     this is a move
pp      which rat, 0 to 3
rrrrr   row
ccccc   column
n       race number, odd or even, so a late move can't count in the next race
```

| Message | First 3 bits | Size |
| --- | --- | --- |
| Rat caught | `001` | 4 bytes |
| Move | `010` | 2 bytes |
| Cheese taken | `011` | 4 bytes |
| Win | `100` | 2 bytes |
| Start, with the whole maze at one bit a square | `101` | 59 bytes |
| Cat | `110` | 2 bytes |

## Put up your own copy

The page can go on any static host. The server needs a Cloudflare account, and the free plan is enough.

1. In [`wrangler.jsonc`](wrangler.jsonc), set `ORIGINS` to the address your page will be on, such as `https://example.com`. The server turns away every other site.
2. Run `npx wrangler deploy`. It prints the server's address.
3. In [`.env.production`](.env.production), set `VITE_SERVER` to that address, starting with `wss://`.
4. If your page won't be at `/rat-race/`, change `base` in [`vite.config.js`](vite.config.js).
5. Run `npm run build` and upload `dist/`. For GitHub Pages, `npm run deploy` tests, builds and pushes to the `gh-pages` branch.

## If something goes wrong

- **"Couldn't reach the game server" on your computer:** `npm run dev` doesn't start the server. Run `npm run server` in another terminal.
- **The same message on your own copy:** check that `ORIGINS` matches your page's address exactly, with `https://` and no slash at the end.
- **A port is already in use:** the game uses 4391 or 5173 for the page and 8787 for the server.

## The original Java game

You need JDK 21 or newer and Maven. The client is set to the address of our old course server, so first change `SERVER_IP` in [`Client.java`](MazeGame/src/main/java/game/Client.java) to `127.0.0.1`. Then:

```bash
cd MazeGame
mvn compile
java -cp target/classes server.Server   # leave this running
mvn javafx:run                          # in four more terminals, one for each player
```

A race starts once four players have joined. The rules are in [its own README](MazeGame/README.md).

## Credits

Rat Race began as *Race to the Cheese*, a CMPT 371 group project at Simon Fraser University, by Htet Wai Yan (Ash) Aung ([@ash2aung](https://github.com/ash2aung)), Kyaw Htet Aung, Khanh Doan and Brandon Chattha. The group's full commit history is in this repository.

[MIT](LICENSE)
