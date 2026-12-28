import assert from "node:assert/strict";
import { test } from "node:test";
import { ROOM_TYPES, roomBackdrop, roomTypeOf } from "../src/shared/room-scene.js";

test("every room has its wall and its furniture, by day and by night; the neutral one a wall alone", () => {
  assert.equal(ROOM_TYPES.length, 27);
  const seen = new Set();
  for (const type of ROOM_TYPES)
    for (const night of [false, true]) {
      const svg = roomBackdrop(type, night, [376, 44, 60, 46]);
      assert.doesNotMatch(svg, /undefined|NaN|\{#/, type);
      assert.equal(svg.includes("room-furniture"), type !== "none", type);
      const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
      assert.equal(new Set(ids).size, ids.length, `${type}: an id used twice`);
      for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(id), `${type}: ${id}`);
      assert.equal(roomBackdrop(type, night, [376, 44, 60, 46]), svg, "drawn once");
      seen.add(svg);
    }
  assert.equal(seen.size, 54);
});

test("a room that does not exist, or none asked for, keeps the usual picture", () => {
  for (const room_type of [undefined, null, "", "default", "Kitchen", "toString", 3]) assert.equal(roomTypeOf({ room_type }), null);
  assert.equal(roomTypeOf(undefined), null);
  assert.equal(roomTypeOf({ room_type: "kitchen" }), "kitchen");
});
