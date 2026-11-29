import assert from "node:assert/strict";
import test from "node:test";
import { buildFloor, buildZones, pointAlong3, routeWalk } from "./layout3d";

test("la sala crece hasta cincuenta escritorios sin encimar las columnas", () => {
  const small = buildFloor(2);
  const full = buildFloor(50);
  assert.ok(small.seats.length >= 8);
  assert.ok(full.seats.length >= 50);
  assert.ok(full.cols >= 8);
  const seen = new Set(full.seats.map((seat) => `${seat.desk.x.toFixed(2)}:${seat.desk.z.toFixed(2)}`));
  assert.equal(seen.size, full.seats.length);
});

test("el camino sale de la sala y llega a una zona", () => {
  const floor = buildFloor(30);
  const zones = buildZones(floor);
  const uni = zones.find((zone) => zone.id === "universidad");
  assert.ok(uni);
  const from = floor.seats[0].chair;
  const path = routeWalk(from, uni!.stand, floor);
  assert.ok(path.length >= 2);
  const end = pointAlong3(path, 1, { x: 0, y: 0, z: 0 });
  assert.ok(Math.hypot(end.x - uni!.stand.x, end.z - uni!.stand.z) < 0.3);
  const mid = pointAlong3(path, 0.4, { x: 0, y: 0, z: 0 });
  assert.ok(Number.isFinite(mid.x) && Number.isFinite(mid.z));
});
