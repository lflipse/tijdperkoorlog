# Tijdperkoorlog

A browser game in the style of Age of War. Play against the computer, or 1v1 online with a four-letter code. The balance of a match is configurable when you start it.

## Run it

With Docker:

```sh
docker compose up --build -d
```

Without Docker you need [Node.js 26](https://nodejs.org) or newer (`nvm install` in this folder works too):

```sh
npm ci
npm start
```

Then open <http://localhost:8000>. Someone on the same network uses the IP address of your computer instead of `localhost`.

## Settings

Copy `.env.example` to `.env` and adjust it, or set environment variables. Docker Compose only passes on `PORT` and `ADMIN_PASSWORD`.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8000` | Port of the game |
| `ADMIN_PASSWORD` | none | Switches on the monitor page; at least 8 characters |
| `DATA_DIR` | `data/` (`/data` in Docker) | Folder with the saved balance presets |
| `MAX_ROOMS` | `50` | Maximum number of online matches at the same time |

## Playing

- **Camera:** drag the field, use the arrow keys or `A`/`D`, or scroll. In the settings or the `Esc` menu you can switch from dragging to moving the pointer to the screen edge.
- **`Esc`** or **`Space`** opens and closes the menu, **`M`** switches the sound on or off.
- **Hotkeys:** `1`, `2` and `3` train melee, range and tank units, `4` the Super Soldier in the last age. `Q` fires the special, `E` evolves. The buttons show the same keys.
- **Damage:** every hit shows a number: white when you deal it, red when you take it. A hit by the class that beats the target gets a larger, brighter number.
- **Evolving:** your XP turns green and the evolve button pulses when you have enough for the next age.
- **Online:** the host picks the rules and shares the code. The guest sees the rules and what was changed, then starts the match.
- **Lost connection:** the match pauses for up to 30 seconds. After that the other player wins.
- **Menu music:** optional. Put your own file at `packages/client/public/assets/audio/music/theme.mp3` and build again.

## Rules and balance

| Rules | In short |
|---|---|
| Original | The numbers of the original Flash game, see [Original rules](#original-rules) |
| 1v1 balance | Tuned with thousands of simulated matches. Melee beats range, range beats tank, tank beats melee (1.5× damage). Attacking pays more than defending, units arrive sooner and walk faster, specials recharge half as fast. Turrets cost 2.75× the original price and do 30% less damage |
| 1v1 + school | 1v1 balance plus the additions below. Melee units do 14% less damage, ranged units 8% more and tanks 4% less. Turrets cost 2.25× the original price, and attacking pays a little more |

Trained units leave the base even when the row outside is full. They overlap at the door until there is room, up to 40 units per player. In the 1v1 rules only the first one of such a pile attacks.

**1v1 + school** adds:

- **School:** takes 35 seconds to build and pauses while enemies are close to your base. It gives XP and unlocks research. Each of the 4 levels allows one more research per age.
- **Research:** attack or defense per unit type, 3 levels each. Paid with XP. Researched units cost 10% more gold per level.
- **Workshop:** from school level 3. Each of its 2 levels trains units faster and makes the queue 2 longer.
- **Barbarians:** if you have no units on the field for 15 seconds, two of them attack your base. The countdown does not run in the first 30 seconds of a match. Both times are settings.
- **Militia:** if you cannot afford any unit when your field becomes empty, you get two free units after 7 seconds instead.

The setup screen has a game speed from 0.5× to 3×. Everything runs faster or slower, including build times and countdowns, so the balance stays the same. Online it applies to both players.

You can also change every number there: global settings such as start gold and walking speed, and the cost, health and damage per unit and turret. Save the result as a preset to use it again.

Presets are JSON files in `DATA_DIR`. **Anyone who can open the game can overwrite or delete them**, so keep a copy of the ones you like:

```sh
docker compose cp game:/data ./presets-backup
```

### Original rules

The numbers were read from the script of the Flash game as it is served on [ageofwargame.io](https://ageofwargame.io): prices, training times, health, damage, attack speed, reach, turrets, specials and the schedule of the computer. The game ran at 40 frames per second on a field that is 2.24 times narrower than this one, so distances and speeds are scaled by that factor.

- **Close and far:** a ranged unit has separate damage for shots and for blows at close range. The settings change both together.
- **Difficulty:** *Harder* gives the units of the computer 1.3× the health and damage, *Impossible* 2×. In the 1v1 rules the computer plays better, so there it only gets 1.25× and 1.5× the health.
- **Computer:** it evolves every 200 seconds, builds fixed turrets at fixed moments and never has more than six units.
- **Ion Cannon:** it only aims at units, but shots that fly past them can hit the enemy base. That happens from the lowest turret spot.
- **Later version:** the range of the Ion Cannon, the damage of the Double Turret (60) and the healing time (15 seconds) come from a later version of the Flash game.

Differences that remain:

- At most 40 units per player are on the field. The Flash game had no limit.
- A laser of the last special hits every unit at its spot, where the Flash game probably hits one.
- Everything stops during a pause. In the version on that site, training and specials went on.
- Units appear a little further back, inside the door of the base.

## Monitor

With `ADMIN_PASSWORD` set, `/monitor` lists the live online matches. You can inspect a match, kick a player or close it. Log in as `admin`. Matches against the computer run in the browser and are not listed.

## Putting it on the internet

Use HTTPS. Without it, the monitor password travels unencrypted. A reverse proxy such as [Caddy](https://caddyserver.com) arranges the certificate and passes WebSockets on:

```
game.example.com {
	reverse_proxy localhost:8000
}
```

Things to know first:

- There is no login. Anyone with the address can play and edit presets.
- The art and music come from the original game (see [Credits](#credits)) and become publicly downloadable.
- Docker opens the port on all network interfaces. To allow only the proxy, use `"127.0.0.1:8000:8000"` in `docker-compose.yml`.

### Capacity

Everything runs in one Node process. Restarting it ends the matches that are being played; presets stay.

Measured on a development laptop with about 20 units per match: 25 matches use 13% of one CPU core, and a player receives about 1.3 kB per second.

## Development

```sh
npm ci
npm run dev:server   # port 8000, restarts after a change
npm run dev:client   # in a second terminal, port 5173
```

| Command | Does |
|---|---|
| `npm run typecheck` | Checks the types of all packages |
| `npm run lint` | Checks style with Biome; `npm run format` fixes it |
| `npm test` | Runs all tests |
| `npm run lab` | Simulates matches to study the balance, see [Balance lab](#balance-lab) |

### Layout

| Folder | Contents |
|---|---|
| `packages/sim` | The rules of the game. Pure TypeScript, no browser or network |
| `packages/server` | Online matches (Colyseus), presets, monitor, and the built client |
| `packages/client` | The game on a canvas, with React for the menus |

- **Both modes share the sim.** A match against the computer runs it in the browser, an online match runs it on the server at 60 steps per second.
- **Golden tests** replay recorded matches, so a refactor cannot change the game unnoticed. After an intended rule change, record them again with `node packages/sim/test/record-golden.ts`.
- **`medival` and `miltary` are misspelled on purpose.** The sprite files use those names.
- **Texts** are in `packages/client/src/i18n`. A missing translation is a type error.

### Balance lab

The lab lets bots play complete matches on the real rules and reports what happened.

| Command | Answers |
|---|---|
| `npm run lab -- metric` | Which number predicts the winner best? |
| `npm run lab -- beat-computer` | Which strategy beats the computer most often? |
| `npm run lab -- versus` | Is 1v1 fair, and is there more than one good strategy? |

Add `--rules school` or `--rules original` for the other rules, and `--matches 4000` for more certainty. A report with the default 1000 matches takes about 40 seconds on a laptop with eight cores.

To test a balance change, compare it with the current rules. `--try` takes the same JSON as a preset and can be repeated:

```sh
npm run lab -- versus --try '{"knobs":{"attackReward":2}}' --try '{"units":{"cave_tank":{"cost":90}}}'
```

In the `versus` report, **spread** is how far the win rates of the strategies are from 50%, and **variety** is how many strategies are worth playing. Fair rules have a low spread and a high variety.

The bots are not people: they do not learn, and they know only the strategies in `packages/sim/lab/strategies.ts`. Treat a result as a hint for what to play-test.

## Credits

Art and sounds come from the remake [apiotrowski255/age-of-war](https://github.com/apiotrowski255/age-of-war), which extracted them from the original Flash game. The music is *Glorious Morning* by Waterflame.
