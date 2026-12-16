import assert from "node:assert/strict";
import test from "node:test";
import { GameAudio } from "../../../src/audio.ts";
import { icon } from "../../../src/icons.ts";

test("a requested sound before the first interaction needs no audio context", () => {
  const sound = new GameAudio();
  assert.doesNotThrow(() => sound.play("win"));
  sound.muted = true;
  assert.doesNotThrow(() => sound.unlock());
  assert.doesNotThrow(() => sound.play("death"));
});

test("unknown icons retain their class and use the fallback drawing", () => {
  const sample = icon("obsolete-symbol", "badge");
  assert.match(sample, /^<svg class="icon badge"/);
  assert.match(sample, /aria-hidden="true"/);
  assert.notEqual(sample, icon("play", "badge"));
  assert.equal(sample, icon("another-obsolete-symbol", "badge"));
});
