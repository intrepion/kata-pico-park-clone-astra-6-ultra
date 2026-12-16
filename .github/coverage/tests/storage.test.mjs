import test from "node:test";
import assert from "node:assert/strict";
import { readProgress, saveProgress } from "../../../src/storage.ts";
test("only valid level/time/star scores restore; storage failure preserves playable defaults", () => {
  let stored;
  globalThis.localStorage = {
    getItem: () => stored,
    setItem: (key, value) => {
      assert.equal(key, "pocket-pals:v1");
      stored = value;
    },
  };
  const defaults = { mode: "coop", muted: false, scores: {} };
  assert.deepEqual(readProgress(), defaults);
  stored = "true";
  assert.deepEqual(readProgress(), defaults);
  stored = JSON.stringify({ mode: "coop", muted: true, scores: "removed" });
  assert.deepEqual(readProgress(), { mode: "coop", muted: true, scores: {} });
  stored = JSON.stringify({
    mode: "solo",
    muted: true,
    scores: {
      0: { seconds: 3.1, stars: 3 },
      1: null,
      2: { seconds: "fast", stars: 2 },
      3: { seconds: -1, stars: 3 },
      4: { seconds: 2, stars: 1.2 },
      5: { seconds: 2, stars: 4 },
      6: { seconds: 1, stars: 3 },
    },
  });
  const expected = {
    mode: "solo",
    muted: true,
    scores: { 0: { seconds: 3.1, stars: 3 } },
  };
  assert.deepEqual(readProgress(), expected);
  stored = "{";
  assert.deepEqual(readProgress(), defaults);
  saveProgress(expected);
  assert.deepEqual(readProgress(), expected);
  globalThis.localStorage = {
    getItem() {
      throw Error("blocked");
    },
    setItem() {
      throw Error("blocked");
    },
  };
  assert.deepEqual(readProgress(), defaults);
  assert.doesNotThrow(() => saveProgress(expected));
});
