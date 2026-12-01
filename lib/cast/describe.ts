// Module 6, Step 2: what the live commentator is told. Each time it finishes
// a line, the app sums up what happened since (lib/cast/events.ts) and sends
// this text to the commentator, who answers it out loud.
//
// The rules are in specs/module-6/spec.md, section 1. In short: start with
// the energy tag, name both players, at most 60 words, the score only when
// update.showScore is true, rotate the openings with update.line, and only
// the "final" and "postgame" updates may say who won.
import {
  ENERGY_TAGS,
  type LiveState,
  type LiveUpdate,
} from "@/lib/cast/events";
import type { Side, Standing } from "@/lib/cast/types";

/** The most words one update may have, tag included. */
export const MAX_WORDS = 60;

const wordCount = (text: string) =>
  text.trim().split(/\s+/).filter(Boolean).length;

/** Picks one item by the line number, so lines in a row differ. */
const pick = <T>(items: readonly T[], line: number): T =>
  items[((line % items.length) + items.length) % items.length];

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${Math.abs(n) === 1 ? one : many}`;

/** "Seed 1 Ada (14-0-1, 42 points)", or "Ada (no record yet)". */
function introduce(name: string, standing: Standing | null): string {
  if (!standing) return `${name} (no record yet)`;
  const { rank, w, d, l, points } = standing;
  return `Seed ${rank} ${name} (${w}-${d}-${l}, ${plural(points, "point")})`;
}

/** The name of a side, and of the side it plays against. */
function sides(state: LiveState) {
  const who = (side: Side) => (side === "red" ? state.red : state.blue);
  const other = (side: Side) => who(side === "red" ? "blue" : "red");
  return { who, other };
}

/** The score now, in one of three shapes. Used only when showScore is true. */
function scoreSentence(state: LiveState, line: number): string {
  const { red, blue } = state.score;
  const leader = red === blue ? null : red > blue ? state.red : state.blue;
  return pick(
    [
      `Score: ${state.red} ${red}, ${state.blue} ${blue}.`,
      `${state.red} has ${red} squares, ${state.blue} has ${blue}.`,
      leader
        ? `It stands ${red} to ${blue}, ${leader} in front.`
        : `It stands level, ${red} to ${blue}.`,
    ],
    line,
  );
}

/** What happened since the last update, best first. Empty when nothing is new. */
function newsSince(update: LiveUpdate, state: LiveState): string[] {
  const { who, other } = sides(state);
  const news: string[] = [];
  const line = update.line;

  if (update.comeback) {
    const { side, behind } = update.comeback;
    news.push(
      pick(
        [
          `${who(side)} was ${behind} squares behind ${other(side)} and now leads!`,
          `What a comeback: ${who(side)} trailed ${other(side)} by ${behind} and is in front now!`,
        ],
        line,
      ),
    );
  }
  // The swing goes first: its number must be in every update that has one.
  if (update.swing) {
    const { side, amount } = update.swing;
    news.unshift(
      pick(
        [
          `${who(side)} moved the gap ${amount} squares in a few turns against ${other(side)}.`,
          `A ${amount}-square swing for ${who(side)} in a few turns, and ${other(side)} feels it.`,
        ],
        line,
      ),
    );
  }
  const changes = update.leadChanges;
  if (changes.length > 0 && !update.comeback) {
    const now = changes[changes.length - 1].side;
    news.push(
      changes.length === 1
        ? `${who(now)} takes the lead from ${other(now)}.`
        : `The lead changed hands ${changes.length} times, and ${who(now)} leads ${other(now)} now.`,
    );
  }
  if (update.flipped > 0 || update.bombs > 0) {
    const parts = [
      update.flipped > 0
        ? `${plural(update.flipped, "square")} changed color`
        : "",
      update.bombs > 0 ? `${plural(update.bombs, "bomb")} went off` : "",
    ].filter(Boolean);
    news.push(`${parts.join(" and ")} between ${state.red} and ${state.blue}.`);
  }
  return news;
}

/** Squares each side gained, and the gap then against now. */
function gainedSentence(update: LiveUpdate, state: LiveState): string {
  const { red, blue } = update.gained;
  const gapNow = state.score.red - state.score.blue;
  const add = (name: string, n: number) =>
    n >= 0 ? `${name} adds ${n}` : `${name} loses ${-n}`;
  const gapWords = (g: number) =>
    g === 0 ? "level" : `${Math.abs(g)} to ${g > 0 ? state.red : state.blue}`;
  return gapNow === update.gapThen
    ? `${add(state.red, red)}, ${add(state.blue, blue)}, and the gap holds.`
    : `${add(state.red, red)}, ${add(state.blue, blue)}. The gap was ${gapWords(update.gapThen)}, now ${gapWords(gapNow)}.`;
}

/** A story from the running stats, for a stretch with nothing new. */
function storySentence(state: LiveState, line: number): string {
  const { who, other } = sides(state);
  const stories: string[] = [];
  if (state.stalled)
    stories.push(
      `${who(state.stalled.side)} has not added a square in ${state.stalled.turns} turns while ${other(state.stalled.side)} keeps working.`,
    );
  const { red, blue } = state.momentum;
  if (red !== blue) {
    const hot = red > blue ? "red" : "blue";
    stories.push(
      `${who(hot)} has the momentum lately, ${Math.max(red, blue)} squares to ${Math.min(red, blue)} for ${other(hot)}.`,
    );
  }
  if (state.longestLead)
    stories.push(
      `${who(state.longestLead.side)} has held the longest lead so far, ${state.longestLead.turns} turns, and ${other(state.longestLead.side)} is still hunting.`,
    );
  if (state.biggestSwing)
    stories.push(
      `The biggest swing so far is ${state.biggestSwing.amount} squares, by ${who(state.biggestSwing.side)} against ${other(state.biggestSwing.side)}.`,
    );
  stories.push(
    `${plural(state.leadChanges, "lead change")} so far between ${state.red} and ${state.blue}, with ${state.painted}% of the board painted and ${state.lastTurn - state.turn} turns to go.`,
  );
  return pick(stories, line);
}

/** How a play update opens. Each starts with a different word, so lines differ. */
function opener(update: LiveUpdate, state: LiveState): string {
  return pick(
    [
      `Turn ${state.turn}.`,
      `Here at turn ${state.turn},`,
      `On the board now,`,
      `With ${state.lastTurn - state.turn} turns to go,`,
    ],
    update.line,
  );
}

/** Joins the parts, dropping optional ones from the end until it fits. */
function fit(tag: string, must: string[], optional: string[] = []): string {
  const extra = [...optional];
  let text = [tag, ...must, ...extra].join(" ");
  while (wordCount(text) > MAX_WORDS && extra.length > 0) {
    extra.pop();
    text = [tag, ...must, ...extra].join(" ");
  }
  return text;
}

/** The winner and the result, for the final and the wrap-up only. */
function resultSentence(state: LiveState): string {
  const result = state.result;
  if (!result || result.winner === null)
    return `The game is over between ${state.red} and ${state.blue}.`;
  const territory = result.territory
    ? `, ${result.territory.red} to ${result.territory.blue} in territory`
    : "";
  if (result.winner === "draw")
    return `It is over, and ${state.red} and ${state.blue} finish in a draw${territory}.`;
  const { who, other } = sides(state);
  const how = result.reason ? ` on ${result.reason}` : "";
  return `It is over: ${who(result.winner)} wins${how} against ${other(result.winner)}${territory}.`;
}

/**
 * One short update about `update`, in plain English, starting with its
 * energy tag. Uses only `update` and `state` (what has happened so far).
 */
export function describeUpdate(update: LiveUpdate, state: LiveState): string {
  const tag = ENERGY_TAGS[update.energy];
  const score = update.showScore ? [scoreSentence(state, update.line)] : [];
  const { who, other } = sides(state);

  switch (update.kind) {
    case "pregame":
      return fit(
        tag,
        [
          `${introduce(state.red, state.stakes.red)} takes red.`,
          `${introduce(state.blue, state.stakes.blue)} takes blue.`,
        ],
        [`${plural(state.lastTurn, "turn")} ahead, and the board is empty.`],
      );

    case "start":
      return fit(tag, [
        pick(
          [
            `The game is on, ${state.red} on red against ${state.blue} on blue!`,
            `We are under way: ${state.red} paints red, ${state.blue} paints blue!`,
          ],
          update.line,
        ),
        // The swing number must stay in, so the first two facts are kept.
        ...newsSince(update, state).slice(0, 2),
        ...score,
      ]);

    case "final": {
      const news = newsSince(update, state);
      return fit(
        tag,
        [resultSentence(state), ...news.slice(0, 1), ...score],
        news.slice(1, 2),
      );
    }

    case "postgame": {
      const fact = state.biggestSwing
        ? `The biggest swing was ${state.biggestSwing.amount} squares, by ${who(state.biggestSwing.side)} over ${other(state.biggestSwing.side)}.`
        : `The lead changed ${plural(state.leadChanges, "time")}.`;
      return fit(tag, [`Wrap-up. ${resultSentence(state)}`, ...score], [fact]);
    }

    case "play": {
      const news = newsSince(update, state);
      // The swing number must stay in, so the first two facts are kept.
      const facts =
        news.length > 0
          ? news.slice(0, 2)
          : [gainedSentence(update, state), storySentence(state, update.line)];
      return fit(tag, [opener(update, state), ...facts, ...score]);
    }
  }
}
