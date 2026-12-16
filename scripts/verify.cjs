const assert = require("node:assert/strict");
const next = require("../results/next-results.json");
const rs = require("../results/rspack-results.json");
const green = "rgb(0, 128, 0)",
  red = "rgb(255, 0, 0)",
  blue = "rgb(0, 0, 255)",
  orange = "rgb(255, 165, 0)";
const routeColor = (r) => (r === "a" ? green : orange);
assert.equal(next.runs.length, 6);
for (const run of next.runs) {
  const off = run.mode === "off";
  assert.deepEqual(
    run.network.map((x) => x[1]),
    ["document", "fetch", "fetch"],
  );
  assert.equal(run.steps.map((x) => x.route).join(""), run.seq);
  for (const [i, step] of run.steps.entries()) {
    const ordinary = routeColor(step.route);
    assert.deepEqual(step.colors, [
      off && i === 2 ? red : ordinary,
      !off && i === 1 ? ordinary : blue,
    ]);
  }
}
assert.equal(rs.runs.length, 3);
for (const run of rs.runs)
  for (const s of run.steps) {
    assert.equal(
      s.files.length,
      { default: 1, common: 2, strict: 3 }[run.mode],
    );
    assert.deepEqual(s.colors, [
      routeColor(s.k),
      run.mode === "common" ? routeColor(s.k) : blue,
    ]);
  }
const nav = require("../results/navigation-results.json");
assert.equal(nav.runs.length, 4);
for (const run of nav.runs) {
  const full = run.kind === "full";
  assert.equal(run.steps.map((s) => s.route).join(""), run.seq);
  assert.deepEqual(
    run.network.map((x) => x[1]),
    full
      ? ["document", "document", "document"]
      : ["document", "fetch", "fetch"],
  );
  assert.deepEqual(
    run.steps.map((s) => s.colors[0]),
    [blue, red, full ? blue : red],
  );
  assert.deepEqual(
    run.steps.map((s) => s.css.length),
    full ? [1, 1, 1] : [1, 2, 2],
  );
}
console.log(
  "Verified 18 price observations, 6 Rspack entries and 12 navigation observations.",
);
