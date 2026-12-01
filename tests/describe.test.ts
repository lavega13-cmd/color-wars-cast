// @vitest-environment node
// Step 2: describeUpdate() on all 45 real games, walked the way the live
// commentator walks them: the pre-game, the start, an update every stretch of
// turns, the final and the wrap-up. Every update must follow spec section 1.
import { describe, expect, it } from "vitest";
import { describeUpdate, MAX_WORDS } from "@/lib/cast/describe";
import {
  ENERGY_TAGS,
  postgameUpdate,
  pregameUpdate,
  stateAt,
  summarizeSince,
  type LiveUpdate,
} from "@/lib/cast/events";
import { listGames, loadGame } from "@/lib/cast/game";
import type { Game } from "@/lib/cast/types";
import { fakeGame } from "./helpers/game";

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const opening = (s: string) =>
  s
    .replace(/^\[[^\]]*\]\s*/, "")
    .split(/\s+/)
    .slice(0, 3)
    .join(" ");
/** "Bot 1" must not match inside "Bot 10". */
const names = (text: string, name: string) =>
  new RegExp(`(^|[^\\w])${name.replace(/ /g, "\\s")}(?![\\w])`).test(text);

/** Every update the commentator would get, with a line every `step` turns. */
function broadcast(game: Game, step: number) {
  const last = game.turns.length - 1;
  const out: { update: LiveUpdate; index: number; text: string }[] = [];
  const add = (update: LiveUpdate, index: number) =>
    out.push({
      update,
      index,
      text: describeUpdate(update, stateAt(game, index)),
    });
  add(pregameUpdate(game), 0);
  let line = 2;
  let from = 0;
  add(summarizeSince(game, 0, 0, line++), 0);
  for (let to = step; to < last; to += step) {
    add(summarizeSince(game, from, to, line++), to);
    from = to;
  }
  add(summarizeSince(game, from, last, line++), last);
  add(postgameUpdate(game, line), last);
  return out;
}

describe("describeUpdate on the real games", () => {
  it("follows every rule of spec section 1 in all 45 games, at two paces", async () => {
    const games = listGames();
    expect(games).toHaveLength(45);
    let checked = 0;
    for (const summary of games) {
      const game = await loadGame(summary.id);
      for (const step of [70, 113]) {
        const lines = broadcast(game, step);
        lines.forEach(({ update, index, text }, k) => {
          const label = `${game.id} step ${step} line ${update.line} (${update.kind})`;
          const state = stateAt(game, index);
          expect(text.startsWith(ENERGY_TAGS[update.energy] + " "), label).toBe(
            true,
          );
          expect(words(text), label).toBeLessThanOrEqual(MAX_WORDS);
          expect(text.replace(/^\[[^\]]*\]/, ""), label).not.toMatch(/[{}[\]]/);
          expect(names(text, game.red), `${label}: red ${text}`).toBe(true);
          expect(names(text, game.blue), `${label}: blue ${text}`).toBe(true);
          if (update.showScore) {
            expect(text, label).toContain(String(state.score.red));
            expect(text, label).toContain(String(state.score.blue));
          }
          if (update.swing)
            expect(text, label).toContain(String(update.swing.amount));
          if (update.kind !== "final" && update.kind !== "postgame")
            expect(text, `${label}: spoiler in ${text}`).not.toMatch(
              /\bwins?\b|\bwon\b|\bfinal\b|\bbeats?\b|\bover\b/i,
            );
          if (k > 0)
            expect(
              opening(text),
              `${label}: same opening as the line before`,
            ).not.toBe(opening(lines[k - 1].text));
          checked++;
        });
      }
    }
    expect(checked).toBeGreaterThan(45 * 20);
  }, 60_000);

  it("gives both records before the game, and the winner only at the end", async () => {
    const game = await loadGame(listGames()[0].id);
    const pregame = describeUpdate(pregameUpdate(game), stateAt(game, 0));
    const { red, blue } = game.stakes!;
    expect(pregame).toContain(`${red!.w}-${red!.d}-${red!.l}`);
    expect(pregame).toContain(`${blue!.w}-${blue!.d}-${blue!.l}`);
    const last = game.turns.length - 1;
    const final = describeUpdate(
      summarizeSince(game, last - 50, last, 20),
      stateAt(game, last),
    );
    expect(final).toMatch(/\bover\b/);
    if (game.result.winner === "red" || game.result.winner === "blue")
      expect(final).toContain(
        `${game.result.winner === "red" ? game.red : game.blue} wins`,
      );
  });

  it("tells a story from the running stats when nothing new happened", () => {
    const game = fakeGame(
      Array.from({ length: 200 }, (_, i): [number, number] => [20 + i, 20]),
    );
    const update = summarizeSince(game, 150, 150, 7);
    const text = describeUpdate(update, stateAt(game, 150));
    expect(update.energy).toBe("CALM");
    expect(text).toMatch(/turns|momentum|lead|swing/);
  });

  it("handles a player with no record and a draw", () => {
    const game = fakeGame(
      Array.from({ length: 30 }, (): [number, number] => [10, 10]),
    );
    game.stakes = { red: null, blue: null };
    game.result = { winner: "draw", reason: null, territory: null };
    expect(describeUpdate(pregameUpdate(game), stateAt(game, 0))).toContain(
      "no record yet",
    );
    const end = describeUpdate(postgameUpdate(game, 5), stateAt(game, 29));
    expect(end).toContain("draw");
  });
});
