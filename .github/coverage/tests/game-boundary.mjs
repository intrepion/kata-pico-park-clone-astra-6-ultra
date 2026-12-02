export * from "../../../src/game.ts";
import { createGame as create } from "../../../src/game.ts";
export let current;
export function createGame(index) {
  current = create(index);
  return current;
}
