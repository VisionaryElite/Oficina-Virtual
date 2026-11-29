import assert from "node:assert/strict";
import test from "node:test";
import {
  MAP_H,
  MAP_W,
  ROOM_IDS,
  buildRoute,
  durationFromPoints,
  pointAlong,
  routeDoors,
  standPosition,
  travelMs,
  type RoomId,
} from "./office-layout";

test("el mapa cabe y cada sala caminable tiene puesto", () => {
  assert.ok(MAP_W > MAP_H);
  for (const roomId of ROOM_IDS) {
    const point = standPosition(roomId, 0, 1);
    assert.ok(point.x > 0 && point.x < MAP_W);
    assert.ok(point.y > 0 && point.y < MAP_H);
  }
});

test("hay camino entre cualquier par de salas", () => {
  for (const from of ROOM_IDS) {
    for (const to of ROOM_IDS) {
      const doors = routeDoors(from, to as RoomId);
      assert.ok(doors.length >= 1);
      const ms = travelMs(from, to as RoomId);
      assert.ok(ms >= 900 && ms <= 9000);
      const route = buildRoute(from, to as RoomId, standPosition(from, 0, 1), standPosition(to, 0, 1));
      const start = pointAlong(route, 0);
      const end = pointAlong(route, 1);
      assert.equal(start.x, route[0].x);
      assert.equal(end.x, route[route.length - 1].x);
      assert.ok(durationFromPoints(route) > 0);
    }
  }
});

test("contrataciones y la sala se unen casi en horizontal", () => {
  const points = routeDoors("contrataciones", "sala");
  const ys = points.map((point) => point.y);
  assert.ok(Math.max(...ys) - Math.min(...ys) < 40);
});
