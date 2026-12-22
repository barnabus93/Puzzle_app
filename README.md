# Brain Arcade

Free browser games for phones, tablets and computers. No ads, no accounts, no
downloads. Open the page and play.

Everything is plain HTML, CSS and JavaScript: no framework, no build step, no
dependencies, and no requests to other sites.

## The games

**Puzzle**

| Game | What you do |
| --- | --- |
| Sliding Blocks | Slide blocks out of the way to free the red one |
| Arrow Escape | Tap arrow pieces off the board so the red one can leave |
| One Fill Line | Draw one line through every empty square |
| Pipe Flow | Turn pipes to connect the tap to the barrel |
| Pip's Coin Hop | Run, jump and collect coins through 5 levels |

**Action**

| Game | What you do |
| --- | --- |
| Hen Crossing | Get the hen across the road and the river |
| Bubble Blast | Aim, shoot and match 3 or more bubbles |
| Space Ranger | Steer an auto-firing ship through the solar system |
| Turbo Dash | Race 3 vehicles on 4 tracks, dodging obstacles |
| Sir Blob & The Medieval Monsters | Win battles by solving math problems (grades 1-3) |
| Pip's Quest | Explore 6 areas with a sword and beat the Beetle King |

**Versus**

| Game | What you do |
| --- | --- |
| Robot Arena | Fight the computer as a robot or a spaceship |
| Tank Duel | Trade shots with the computer or a friend on the same device |

Soccer Challenge is also in the code but hidden from the menu. To bring it
back, uncomment its tile in `index.html`.

## Run it locally

```sh
# From the repo root
python3 -m http.server 8000
# Then open http://localhost:8000
```

You can also open `index.html` straight from the filesystem.

## Host it for free

The repo works as-is on any static host. For **GitHub Pages**:

1. In the repo settings, open **Pages**.
2. Set the source to the branch containing these files, folder `/ (root)`.
3. GitHub publishes it at `https://<your-user>.github.io/<repo>/`.

## What's in the repo

| File | What it holds |
| --- | --- |
| `index.html` | The menu, plus a screen for each built-in game |
| `app.js` | Menu, navigation, saving, and the built-in games |
| `racer.js` | Turbo Dash rules and tracks, with no drawing code |
| `styles.css` | Shared styles for the menu, the built-in games and Sir Blob |
| `sir-blob.html`, `pips-coin-hop.html`, `pips-quest.html` | Games that are their own page |
| `puzzles.js`, `arrow-puzzles.js`, `onefill-puzzles.js` | Generated puzzles (don't edit by hand) |
| `fonts/` | The Press Start 2P pixel font, served from here |
| `tools/` | Puzzle generators and test bots (Node.js, not needed to play) |

### Adding a game

Prefer a separate page, like `pips-quest.html`, so a change to one game can't
break the others. Give it a link back to `index.html`, then add a tile to the
menu in `index.html`:

```html
<a class="game-tile" href="my-game.html" data-category="action">
  <svg class="tile-icon" viewBox="0 0 64 64" aria-hidden="true">...</svg>
  <span class="tile-label">MY GAME</span>
</a>
```

`data-category` is the menu tab: `puzzle`, `action` or `versus`.

## Puzzles and difficulty

Sliding Blocks, Arrow Escape and One Fill Line each ship with 90 pre-made
puzzles, 30 per difficulty. Pipe Flow builds a new board each time.

Sliding Blocks difficulty is the true minimum number of slides needed, found by
an exhaustive search:

| Setting | Fewest slides to solve |
| --- | --- |
| Simple | 5-8 |
| Moderate | 9-12 |
| Difficult | 14-24 |

To make a new set (each command overwrites its puzzle file):

```sh
node tools/generate-puzzles.js --budget 60000        # puzzles.js
node tools/generate-arrow-puzzles.js --budget 60000  # arrow-puzzles.js
node tools/generate-onefill-puzzles.js               # onefill-puzzles.js
```

## Tests

Two bots check that levels can be finished, using the games' own code:

```sh
node tools/turbo-dash-bot.js          # every track with every vehicle
node tools/pips-coin-hop-bot.js 1     # one level (1-5)
node tools/pips-coin-hop-bot.js all   # every level; can take over 9 minutes
```

The other games have no automated tests.

## What's stored on the device

Progress and settings (difficulty, completed counts, unlocked levels, best
results) are kept in the browser's `localStorage`. Nothing is sent anywhere.
Clearing the browser's site data erases them, and they don't follow you to
another device.
