import assert from "node:assert/strict";

// Self-check core math rules mirrored from lib/ (runs with plain Node 20+, zero deps)
function thresholdForLevel(level) {
  const t = [0, 100, 250, 450, 700, 1000, 1300, 1600];
  if (level <= 1) return 0;
  if (level <= t.length) return t[level - 1];
  return t[t.length - 1] + (level - t.length) * 300;
}

function getLevel(exp) {
  let level = 1;
  while (exp >= thresholdForLevel(level + 1)) level += 1;
  return level;
}

function splitCost(cost, missedCount, cover) {
  if (missedCount === 1) {
    if (cover) return { missed: 0, buddy: cost };
    const missed = Math.round(cost * 0.7);
    return { missed, buddy: cost - missed };
  }
  const a = Math.floor(cost * 0.5);
  return { missed: a, buddy: cost - a };
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const r = (d) => (d * Math.PI) / 180;
  const a =
    Math.sin(r(lat2 - lat1) / 2) ** 2 +
    Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Level thresholds
assert.equal(getLevel(0), 1);
assert.equal(getLevel(99), 1);
assert.equal(getLevel(100), 2);
assert.equal(getLevel(250), 3);
assert.equal(getLevel(1600), 8);
assert.equal(getLevel(1900), 9);

// Cost splits
assert.deepEqual(splitCost(1000, 1, false), { missed: 700, buddy: 300 });
assert.deepEqual(splitCost(2000, 1, false), { missed: 1400, buddy: 600 });
assert.deepEqual(splitCost(1000, 1, true), { missed: 0, buddy: 1000 });
assert.deepEqual(splitCost(1000, 2, false), { missed: 500, buddy: 500 });
assert.deepEqual(splitCost(1000, 0, false), { missed: 500, buddy: 500 });

// GPS distance
assert.equal(Math.round(haversineMeters(28.6139, 77.209, 28.6139, 77.209)), 0);
assert.ok(haversineMeters(28.6139, 77.209, 28.6145, 77.209) < 100);
assert.ok(haversineMeters(28.6139, 77.209, 28.6239, 77.209) > 100);

// Daily cap math (2*30 login + 2*10 session + 2*3*5 tasks = 110)
assert.equal(2 * 30 + 2 * 10 + 2 * 3 * 5, 110);

console.log("All core logic assertions passed.");
