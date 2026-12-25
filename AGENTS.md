# Working on Tijdperkoorlog

How code in this repository is written and checked. See [README.md](README.md) for what the game does and how to run it.

## Layout

| Package | Contents |
|---|---|
| `packages/sim` | The rules of the game: plain data and functions, no DOM, no network |
| `packages/server` | Online matches (Colyseus), presets and the monitor page |
| `packages/client` | React menus and the canvas that draws a match |

The sim must stay deterministic: use `game.random` through `random.ts`, never `Math.random`, and advance time in ticks. Changing the order of random draws changes every match that follows.

## Readable code

Code is read top to bottom, like text.

### Lines

- At most 100 columns. The formatter (Biome) wraps longer lines.
- Give a long condition, coordinate or argument a name instead of nesting it in a call.
- A body on its own line gets braces. Only a short `if (...) return;` stays on one line.

### Paragraphs

- Put a blank line between the steps of a function: look things up, check, change, return.
- Keep a value and the check on it together, then a blank line.
- Functions of up to three short lines need no blank lines.

```ts
function buySlot(player: Player): CommandResult {
	const price = nextSlotPrice(player.base.slots);
	if (price === Number.POSITIVE_INFINITY) return reject("maxReached");
	if (player.gold < price) return reject("notEnoughGold");

	player.gold -= price;
	player.base.slots[player.base.slots.indexOf(-1)] = 0;

	return OK;
}
```

### Functions

- One function does one thing at one level of detail. `tickUnit` says what happens; `die` and `rewardKill` say how.
- Aim for 30 lines or fewer. Data tables, flat `switch` statements and JSX may be longer.
- Return early instead of nesting.
- Split where a step has a clear name. Do not split only to make the number of lines smaller.
- Give a React component its own function when a part of the page has its own purpose. Put state with effects in a hook, such as `usePresets`.

### Names

- Write words in full: `unit`, `projectile`, `player`. Single letters are only for coordinates (`x`, `y`), a loop index `i`, translations (`t`) and `sort((a, b) => ...)`.
- Booleans start with `is`, `has` or `can`.
- Functions start with a verb, or are named after what they return (`spawnPoint`).
- Name a number when its meaning is not clear from the line, such as `BOMB_INTERVAL`.
- Ages have names: `Age.Medieval`, not `2`. `Age` is an `as const` object, because `erasableSyntaxOnly` forbids `enum`.
- Keep the spelling of `medival` and `miltary` in keys and file names. The artwork uses it.

### Switches and tables

- Behavior that differs per kind and has several parts goes in a typed table: `SPECIALS` per age, `BEHAVIORS` per projectile.
- A `switch` is fine for a flat dispatch or a state machine. End it with `satisfies never`, so a missing case fails the typecheck.
- No classes for game state. It is plain data that is copied to the network.

### Comments

Explain why, not what. One line is usually enough. Try a better name or a smaller function first.

## Checks

```sh
npm run format      # formats and applies safe lint fixes
npm run lint
npm run typecheck
npm test
```

The golden tests replay 24 recorded matches and take minutes. To run one:

```sh
cd packages/sim
node --test --test-name-pattern="plays tech-net-a exactly" test/golden.test.ts
```

- A refactor must pass them unchanged. A difference means that behavior changed.
- Record them again with `node test/record-golden.ts` only when you change the rules on purpose, and say so in the commit.
- The menus and the canvas have few tests. Look at the result in a browser after changing them.

## Commits

`<type>(<scope>): <description>`, for example `feat(client): show turret prices`. Types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`. Keep formatting apart from changes in behavior.
