import test from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../../../src/game.ts";
import { renderGame } from "../../../src/render.ts";
test("Canvas command stream preserves puzzle state, presents inactive and active mechanisms, and respects reduced motion", () => {
  const draw = (state, opts = { activePlayer: 0, reducedMotion: false }) => {
    const commands = [];
    const ctx = new Proxy(
      {},
      {
        get: (o, k) =>
          o[k] ?? ((...a) => commands.push([k, o.fillStyle, ...a])),
        set(o, k, v) {
          o[k] = v;
          return true;
        },
      },
    );
    renderGame(ctx, state, opts);
    return commands;
  };
  let gates = 0,
    bridges = 0,
    hazards = 0;
  for (let level = 0; level < 6; level++) {
    const state = createGame(level);
    state.time = Math.PI / 3.4;
    state.players[0].y -= 30;
    state.players[0].grounded = false;
    state.players[1].vx = 50;
    state.players[1].grounded = true;
    const original = structuredClone(state),
      initial = draw(state);
    assert.deepEqual(state, original);
    assert.deepEqual(
      initial
        .filter((c) => c[0] === "fillText")
        .map((c) => c[2])
        .filter((t) => /^P[12]$/.test(t)),
      ["P2", "P1"],
    );
    const inactive = initial.filter((c) => c[0] === "setLineDash");
    if (state.level.bridges.length) {
      bridges += state.level.bridges.length;
      assert.ok(inactive.some((c) => String(c[2]) === "7,7"));
    }
    if (state.level.hazards.length) {
      hazards += state.level.hazards.length;
      assert.ok(initial.some((c) => c[0] === "fillRect" && c[1] === "#c59d94"));
    }
    state.plates.fill(true);
    state.gateOpen.fill(true);
    state.stars.fill(true);
    state.hasKey = true;
    const active = draw(state);
    if (state.level.bridges.length)
      assert.ok(active.some((c) => c[0] === "fillRect" && c[1] === "#af975e"));
    if (state.level.gates.length) {
      gates += state.level.gates.length;
      assert.ok(
        active.some((c) => c[0] === "setLineDash" && String(c[2]) === "4,7"),
      );
    }
    assert.notDeepEqual(active, initial);
    const still = draw(state, { activePlayer: 1, reducedMotion: true });
    state.time += 3;
    assert.deepEqual(
      draw(state, { activePlayer: 1, reducedMotion: true }),
      still,
    );
    assert.notDeepEqual(draw(state), active);
  }
  const tall = createGame();
  tall.level = { ...tall.level, platforms: [{ x: 0, y: 280, w: 200, h: 120 }] };
  assert.ok(
    draw(tall).some(
      (command) =>
        command[0] === "fillRect" &&
        command[1] === "#91ac88" &&
        command[3] === 357,
    ),
  );
  assert.ok(gates > 0 && bridges > 0 && hazards > 0);
});
