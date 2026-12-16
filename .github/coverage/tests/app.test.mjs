import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { current } from "./game-boundary.mjs";
const nodes = new Map();
class El {
  listeners = {};
  attrs = {};
  dataset = {};
  style = {};
  classes = new Set();
  open = false;
  classList = {
    add: (k) => this.classes.add(k),
    remove: (k) => this.classes.delete(k),
    toggle: (k, on) => (on ? this.classes.add(k) : this.classes.delete(k)),
  };
  addEventListener(k, f) {
    this.listeners[k] = f;
  }
  emit(k, patch = {}) {
    return this.listeners[k]?.({ target: this, preventDefault() {}, ...patch });
  }
  setAttribute(k, v) {
    this.attrs[k] = v;
  }
  closest() {
    return this;
  }
  focus() {
    document.activeElement = this;
  }
  setPointerCapture(v) {
    this.pointer = v;
  }
  getBoundingClientRect() {
    return {
      left: 0,
      top: 0,
      right: 600,
      bottom: 450,
      width: 600,
      height: 450,
    };
  }
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
  }
  set innerHTML(s) {
    this.markup = s;
    for (const [, id] of s.matchAll(/id="([^"]+)"/g))
      if (!nodes.has("#" + id))
        nodes.set("#" + id, id.includes("button") ? new Button() : new El());
  }
  get innerHTML() {
    return this.markup;
  }
  querySelector() {
    return new El();
  }
}
class Button extends El {}
const render = [];
const ctx = new Proxy(
  {
    setTransform(...v) {
      render.push(["transform", ...v]);
    },
    fillRect(...v) {
      render.push(["rect", ...v]);
    },
    fillText(...v) {
      render.push(["text", ...v]);
    },
  },
  {
    get(o, k) {
      return o[k] ?? (() => {});
    },
  },
);
const app = new El();
nodes.set("#app", app);
const get = (s) => {
  assert.ok(nodes.has(s), s);
  return nodes.get(s);
};
const touch = ["left", "right", "jump"].map((key) =>
  Object.assign(new Button(), { dataset: { touch: key } }),
);
const doc = Object.assign(new El(), {
  querySelector: get,
  querySelectorAll: (s) => (s === "[data-touch]" ? touch : []),
});
const notes = [];
class Audio {
  state = "suspended";
  currentTime = 10;
  destination = {};
  resume() {
    this.state = "running";
    return Promise.resolve();
  }
  createOscillator() {
    const data = {};
    return {
      frequency: {
        setValueAtTime(freq, when) {
          Object.assign(data, { freq, when });
        },
      },
      connect() {},
      start(t) {
        data.start = t;
      },
      stop(t) {
        data.stop = t;
        notes.push(data);
      },
    };
  }
  createGain() {
    return {
      gain: {
        setValueAtTime() {},
        linearRampToValueAtTime() {},
        exponentialRampToValueAtTime() {},
      },
      connect() {},
    };
  }
}
const win = new El(),
  queue = [];
const stored = new Map();
let now = 0;
Object.assign(globalThis, {
  document: doc,
  window: win,
  AudioContext: Audio,
  HTMLButtonElement: Button,
  devicePixelRatio: 2.5,
  matchMedia: () => ({ matches: false }),
  localStorage: {
    getItem: (k) => stored.get(k) ?? null,
    setItem: (k, v) => stored.set(k, v),
  },
  requestAnimationFrame: (f) => queue.push(f),
});
Object.defineProperty(globalThis, "performance", {
  value: { now: () => now },
  configurable: true,
});
registerHooks({
  resolve(s, c, next) {
    if (s === "./style.css" && c.parentURL?.endsWith("/src/main.ts"))
      return next("data:text/javascript,export {}", c);
    if (s === "./game" && c.parentURL?.endsWith("/src/main.ts"))
      return next(new URL("./game-boundary.mjs", import.meta.url).href, c);
    return next(s, c);
  },
});
const old = Object.getOwnPropertyDescriptor(El.prototype, "innerHTML");
Object.defineProperty(El.prototype, "innerHTML", {
  ...old,
  set(s) {
    old.set.call(this, s);
    if (nodes.has("#game-canvas")) get("#game-canvas").getContext = () => ctx;
  },
});
const click = (id) => get("#" + id).emit("click");
const target = (o) => Object.assign(new El(), { dataset: o });
const key = (code, event = "keydown", patch = {}) =>
  win.emit(event, { code, ...patch });
const steps = (n) => {
  for (let i = 0; i < n; i++) queue.shift()((now += 100));
};
test("Pocket Pals real app starts, moves both pals, pauses and persists solo preference", async () => {
  await import("../../../src/main.ts");
  const stage = get("#game-stage"),
    overlay = get("#game-overlay");
  assert.equal(stage.dataset.status, "ready");
  assert.match(overlay.innerHTML, /Let’s play/);
  assert.equal(get("#game-canvas").width, 2000);
  assert.deepEqual(render[0], ["transform", 2, 0, 0, 2, 0, 0]);
  overlay.emit("click", { target: target({ action: "start" }) });
  assert.equal(stage.dataset.status, "playing");
  assert.equal(document.activeElement, stage);
  const a = Number(stage.dataset.player0X),
    b = Number(stage.dataset.player1X);
  key("KeyD");
  key("ArrowRight");
  steps(4);
  key("KeyD", "keyup");
  key("ArrowRight", "keyup");
  assert.ok(Number(stage.dataset.player0X) > a);
  assert.ok(Number(stage.dataset.player1X) > b);
  assert.ok(render.some((x) => x[0] === "rect"));
  click("hint-button");
  assert.notEqual(get("#game-toast").textContent, "");
  assert.equal(get("#game-toast").classes.has("visible"), true);
  click("solo-mode");
  assert.equal([...stored.values()].map(JSON.parse).at(-1).mode, "solo");
  key("KeyQ");
  assert.match(get("#game-toast").textContent, /Mint/);
  const p1 = stage.dataset.player0X,
    p2 = Number(stage.dataset.player1X);
  touch[1].emit("pointerdown", { pointerId: 5 });
  assert.equal(touch[1].pointer, 5);
  steps(3);
  touch[1].emit("pointercancel");
  assert.notEqual(Number(stage.dataset.player1X), p2);
  assert.ok(Math.abs(Number(stage.dataset.player0X) - Number(p1)) < 10);
  win.emit("blur");
  assert.equal(stage.dataset.status, "paused");
  const paused = stage.dataset.player1X;
  steps(3);
  assert.equal(stage.dataset.player1X, paused);
  overlay.emit("click", { target: target({ action: "resume" }) });
  assert.equal(stage.dataset.status, "playing");
  click("help-button");
  assert.equal(get("#help-dialog").open, true);
  assert.equal(stage.dataset.status, "paused");
  click("help-done");
  assert.equal(stage.dataset.status, "playing");
  key("KeyR");
  assert.equal(stage.dataset.status, "playing");
  assert.equal(get("#timer").textContent, "00:00");
  get("#level-list").emit("click", { target: target({ level: "1" }) });
  assert.equal(stage.dataset.status, "ready");
  assert.equal(get("#level-number").textContent, "02");
  globalThis.devicePixelRatio = 1;
  win.emit("resize");
  assert.equal(get("#game-canvas").width, 1000);
  // Position the real simulation near puzzle checkpoints; production overlap,
  // step, win transition, persistence, renderer and audio handlers remain intact.
  get("#level-list").emit("click", { target: target({ level: "0" }) });
  overlay.emit("click", { target: target({ action: "start" }) });
  Object.assign(current.players[0], {
    x: current.level.key.x + 1,
    y: current.level.key.y + 1,
    vx: 0,
    vy: 0,
  });
  steps(1);
  assert.equal(current.hasKey, true);
  assert.match(get("#objective").innerHTML, /Key collected/);
  assert.deepEqual(
    notes.slice(-3).map((n) => n.freq),
    [660, 880, 1100],
  );
  const door = current.level.exit;
  for (const [i, p] of current.players.entries())
    Object.assign(p, { x: door.x + 4 + i * 27, y: door.y + 30, vx: 0, vy: 0 });
  steps(1);
  assert.equal(stage.dataset.status, "won");
  assert.match(overlay.innerHTML, /Both pals made it/);
  assert.ok(JSON.parse(stored.get("pocket-pals:v1")).scores[0].seconds > 0);
  assert.deepEqual(
    notes.slice(-4).map((n) => n.freq),
    [523, 659, 784, 1047],
  );
  assert.ok(notes.every((n) => n.start === n.when && n.stop > n.start));
  overlay.emit("click", { target: target({ action: "replay" }) });
  assert.equal(stage.dataset.status, "playing");
  click("sound-button");
  assert.equal(JSON.parse(stored.get("pocket-pals:v1")).muted, true);
  const audioBefore = notes.length;
  click("sound-button");
  assert.equal(notes.length, audioBefore + 2);
  click("touch-switch");
  doc.hidden = true;
  doc.emit("visibilitychange");
  assert.equal(stage.dataset.status, "paused");
  get("#arena").requestFullscreen = async () => {
    doc.fullscreenElement = get("#arena");
    doc.emit("fullscreenchange");
  };
  doc.exitFullscreen = async () => {
    doc.fullscreenElement = null;
    doc.emit("fullscreenchange");
  };
  await click("fullscreen-button");
  assert.equal(
    get("#fullscreen-button").attrs["aria-label"],
    "Exit fullscreen",
  );
  await click("fullscreen-button");
  assert.equal(
    get("#fullscreen-button").attrs["aria-label"],
    "Enter fullscreen",
  );
  get("#arena").requestFullscreen = async () => {
    throw Error("denied");
  };
  await click("fullscreen-button");
  assert.match(get("#game-toast").textContent, /isn’t available/);
});

test("Help preserves an existing pause; keyboard activation and repeats do not move either pal", async () => {
  await import("../../../src/main.ts");
  const stage = get("#game-stage"),
    overlay = get("#game-overlay"),
    dialog = get("#help-dialog");
  get("#level-list").emit("click", { target: target({ level: "0" }) });
  overlay.emit("click", { target: target({ action: "start" }) });
  win.emit("blur");
  doc.hidden = false;
  doc.emit("visibilitychange");
  assert.equal(stage.dataset.status, "paused");
  click("help-button");
  assert.equal(dialog.open, true);
  dialog.emit("click", { clientX: 300, clientY: 200 });
  assert.equal(dialog.open, true);
  key("Escape");
  assert.equal(dialog.open, true);
  dialog.emit("click", { clientX: 601, clientY: 200 });
  assert.equal(dialog.open, false);
  assert.equal(stage.dataset.status, "paused");
  key("KeyP", "keydown", { repeat: true });
  assert.equal(stage.dataset.status, "paused");
  key("KeyP");
  assert.equal(stage.dataset.status, "playing");
  key("Escape", "keydown", { metaKey: true });
  assert.equal(stage.dataset.status, "playing");

  click("coop-mode");
  assert.match(get("#game-toast").textContent, /Peach: A/);
  const peachStartY = current.players[0].y;
  key("Space", "keydown", { target: get("#hint-button") });
  steps(1);
  key("Space", "keyup");
  assert.equal(current.players[0].y, peachStartY);
  click("touch-switch");
  assert.equal(JSON.parse(stored.get("pocket-pals:v1")).mode, "solo");
  assert.match(get("#game-toast").textContent, /Mint/);
  key("KeyQ", "keydown", { repeat: true });
  assert.match(get("#game-toast").textContent, /Mint/);
  key("KeyQ");
  assert.match(get("#game-toast").textContent, /Peach/);
  steps(19);
  assert.equal(get("#game-toast").classes.has("visible"), false);
  win.emit("blur");
  win.emit("blur");
  assert.equal(stage.dataset.status, "paused");
  overlay.emit("click", { target: target({ action: "resume" }) });
  assert.equal(stage.dataset.status, "playing");
});

test("Final meadow win shows collected stars and its next action returns to the first puzzle", async () => {
  await import("../../../src/main.ts");
  const stage = get("#game-stage"),
    overlay = get("#game-overlay");
  get("#level-list").emit("click", { target: target({ level: "5" }) });
  assert.equal(get("#level-number").textContent, "06");
  overlay.emit("click", { target: target({ action: "start" }) });
  // Restore a reached puzzle checkpoint; exercise real win detection and UI.
  current.hasKey = true;
  current.stars[0] = true;
  current.deaths = 1;
  const door = current.level.exit;
  for (const [i, p] of current.players.entries())
    Object.assign(p, { x: door.x + 4 + i * 27, y: door.y + 30, vx: 0, vy: 0 });
  steps(1);
  assert.equal(stage.dataset.status, "won");
  assert.match(overlay.innerHTML, /THE MEADOW, MASTERED/);
  assert.match(overlay.innerHTML, /class="[^"]*collected/);
  assert.match(overlay.innerHTML, /1 retry</);
  assert.match(overlay.innerHTML, /Back to the meadow/);
  overlay.emit("click", { target: target({ action: "next" }) });
  assert.equal(stage.dataset.status, "ready");
  assert.equal(get("#level-number").textContent, "01");
});

test("startup, a fall, and a short frame keep controller feedback in sync", async () => {
  await import("../../../src/main.ts");
  const stage = get("#game-stage");
  const overlay = get("#game-overlay");
  get("#level-list").emit("click", { target: target({ level: "0" }) });
  const initial = current;
  get("#level-list").emit("click", { target: { closest: () => null } });
  key("Escape");
  key("KeyA");
  assert.equal(current, initial);
  assert.equal(stage.dataset.status, "ready");
  click("coop-mode");
  const dialog = get("#help-dialog");
  click("help-button");
  dialog.emit("click", { target: target({}), clientX: 700, clientY: 500 });
  assert.equal(dialog.open, true);
  click("help-done");
  assert.equal(stage.dataset.status, "ready");
  devicePixelRatio = 0;
  win.emit("resize");
  assert.deepEqual(
    render.filter(([command]) => command === "transform").at(-1),
    ["transform", 1, 0, 0, 1, 0, 0],
  );
  overlay.emit("click", { target: target({ action: "start" }) });
  key("KeyR", "keydown", { repeat: true });
  assert.equal(current, initial);
  const { GameAudio } = await import("../../../src/audio.ts");
  const audio = new GameAudio();
  audio.unlock();
  const before = notes.length;
  audio.play("retired-event");
  assert.equal(notes.length, before);
  current.players[0].y = 700;
  steps(1);
  assert.equal(current.deaths, 1);
  assert.match(get("#game-toast").textContent, /No pal left behind/);
  const elapsed = current.elapsed;
  queue.shift()((now += 8));
  assert.ok(current.elapsed < elapsed + 0.02);
  assert.equal(stage.dataset.status, "playing");
  click("help-button");
  let canceled = false;
  dialog.emit("cancel", {
    preventDefault() {
      canceled = true;
    },
  });
  assert.equal(canceled, true);
  assert.equal(dialog.open, false);
  assert.equal(stage.dataset.status, "playing");
  const attempts = current;
  click("restart-button");
  assert.notEqual(current, attempts);
  assert.equal(current.deaths, 0);
  devicePixelRatio = 2.5;
});
