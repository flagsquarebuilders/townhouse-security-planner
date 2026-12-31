const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("../js/planner.js");
const qty = (r, id) => (r.items.find((i) => i.id === id) || { qty: 0 }).qty;

test("default two-floor house", () => {
  const r = P.plan({});
  assert.equal(qty(r, "lock"), 3);      // 2 doors + roof door
  assert.equal(qty(r, "contact"), 4);   // plus one glass door
  assert.equal(qty(r, "camera"), 3);
  assert.equal(qty(r, "smoke"), 5);     // 3 bedrooms + 2 levels
  assert.equal(qty(r, "co"), 2);
});

test("a middle floor home has no yard, roof or outdoor camera", () => {
  const r = P.plan({ home: "middle", floors: 3, frontSpace: true, rearSpace: true, roof: "private", externalDoors: 1 });
  assert.equal(r.home.floors, 1);
  assert.equal(qty(r, "camera"), 0);
  assert.equal(qty(r, "lock"), 1);
  assert.equal(qty(r, "viewer"), 1);
  assert.equal(r.storage.disk, 0);
  assert.equal(r.backup.watts, 10);
});

test("gas detector follows the fuel", () => {
  const where = (fuel) => (P.plan({ fuel }).items.find((i) => i.id === "gas") || {}).where;
  assert.match(where("lpg"), /low/);
  assert.match(where("piped"), /high/);
  assert.equal(where("none"), undefined);
  assert.equal(qty(P.plan({ fuel: "none" }), "co"), 0);
});

test("storage arithmetic", () => {
  const s = P.storage(3, 4, 14);
  assert.ok(Math.abs(s.tb - 1.8144) < 1e-9);
  assert.equal(s.disk, 4);              // 1.81 TB with headroom does not fit a 2 TB disk
  assert.equal(P.storage(3, 16, 90).disk, null);
});

test("backup arithmetic", () => {
  const b = P.backup(3, 4);
  assert.equal(b.watts, 43);
  assert.ok(Math.abs(b.wh - 202.35) < 0.01);
  assert.equal(b.leadAcidAh, 34);
  assert.equal(b.lithiumAh, 22);
  assert.equal(P.backup(3, 0).leadAcidAh, 0);
});

test("bad input is clamped", () => {
  const h = P.normalise({ floors: 99, bedrooms: "", glassDoors: -4, home: "castle", keyHolders: "abc" });
  assert.deepEqual([h.floors, h.bedrooms, h.glassDoors, h.home, h.keyHolders], [5, 3, 0, "house", 4]);
});

test("budget counts only what is missing and never guesses prices", () => {
  const items = [{ id: "a", qty: 3 }, { id: "b", qty: 1 }, { id: "c", qty: 2 }];
  assert.deepEqual(P.budget(items, { a: 1, c: 5 }, { a: 1000 }), { total: 2000, unpriced: 1, toBuy: 3 });
});
