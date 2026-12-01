// @vitest-environment node
// Step 4: traceLine() sends each commentator line to a FAKE Langfuse. No keys,
// no network: the fake records what would have been sent.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TracedLine } from "@/lib/live/report";

type Sent = {
  name: string;
  attributes: Record<string, unknown>;
  options: Record<string, unknown> & {
    parentSpanContext?: { traceId: string };
  };
  trace: Record<string, unknown>;
  endedAt?: Date;
};
const sent: Sent[] = [];
let attributes: Record<string, unknown> = {};

vi.mock("@langfuse/tracing", async () => {
  const { createHash } = await import("node:crypto");
  return {
    createTraceId: async (seed: string) =>
      createHash("sha256").update(seed).digest("hex").slice(0, 32),
    propagateAttributes: <T>(
      params: Record<string, unknown>,
      fn: () => T,
    ): T => {
      const before = attributes;
      attributes = { ...before, ...params };
      try {
        return fn();
      } finally {
        attributes = before;
      }
    },
    startObservation: (
      name: string,
      attrs: Record<string, unknown>,
      options: Sent["options"],
    ) => {
      const record: Sent = {
        name,
        attributes: attrs,
        options,
        trace: { ...attributes },
      };
      sent.push(record);
      return { end: (at: Date) => void (record.endedAt = at) };
    },
  };
});

const { traceLine } = await import("@/lib/cast/trace");

function line(
  broadcastId: string,
  n: number,
  firstAudioAt: string | null = "2026-12-01T10:00:00.900Z",
): TracedLine {
  return {
    broadcastId,
    gameId: "r01-s01",
    line: n,
    kind: "play",
    energy: "HUGE",
    update: "[HUGE MOMENT, go wild] Bot 1 and Bot 2.",
    transcript: "What a swing!",
    usage: {},
    sentAt: "2026-12-01T10:00:00.000Z",
    firstAudioAt,
    endedAt: "2026-12-01T10:00:05.000Z",
    latencyMs: firstAudioAt ? 900 : null,
    audioSeconds: 4.5,
    model: "gemini-3.8-live",
    voice: "Puck",
    persona: "Dash",
    tokens: {
      input: 600,
      output: 160,
      total: 760,
      input_text: 400,
      input_audio: 200,
      output_text: 10,
      output_audio: 150,
      thoughts: 0,
    },
    cost: { input: 0.001, output: 0.002, total: 0.003 },
  };
}

beforeEach(() => {
  sent.length = 0;
  vi.stubEnv("LANGFUSE_PUBLIC_KEY", "pk-lf-test");
  vi.stubEnv("LANGFUSE_SECRET_KEY", "sk-lf-test");
});
afterEach(() => vi.unstubAllEnvs());

describe("traceLine", () => {
  it("sends nothing without keys", async () => {
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "");
    vi.stubEnv("LANGFUSE_SECRET_KEY", "");
    await traceLine(line("b-1", 2));
    expect(sent).toHaveLength(0);
  });

  it("sends one commentary-line generation with every field the spec lists", async () => {
    await traceLine(line("b-1", 2));
    expect(sent).toHaveLength(1);
    const g = sent[0];
    expect(g.name).toBe("commentary-line");
    expect(g.options.asType).toBe("generation");
    expect(g.options.startTime).toEqual(new Date("2026-12-01T10:00:00.000Z"));
    expect(g.attributes).toMatchObject({
      model: "gemini-3.8-live",
      input: "[HUGE MOMENT, go wild] Bot 1 and Bot 2.",
      output: "What a swing!",
      completionStartTime: new Date("2026-12-01T10:00:00.900Z"),
      usageDetails: { input: 600, output: 160, total: 760 },
      costDetails: { total: 0.003 },
      metadata: {
        gameId: "r01-s01",
        line: 2,
        energy: "HUGE",
        persona: "Dash",
        voice: "Puck",
        latencyMs: 900,
        audioSeconds: 4.5,
      },
    });
    expect(g.trace).toEqual({ sessionId: "b-1", traceName: "broadcast" });
    expect(g.endedAt).toEqual(new Date("2026-12-01T10:00:05.000Z"));
  });

  it("puts the lines of one broadcast in one trace, and a new broadcast in a new one", async () => {
    await traceLine(line("b-1", 1));
    await traceLine(line("b-1", 2));
    await traceLine(line("b-2", 1));
    const ids = sent.map((s) => s.options.parentSpanContext?.traceId);
    expect(ids[0]).toBeTruthy();
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
  });

  it("leaves out the first-audio time when no audio came", async () => {
    await traceLine(line("b-3", 4, null));
    expect(sent[0].attributes).not.toHaveProperty("completionStartTime");
  });
});
