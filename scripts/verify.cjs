const assert = require("node:assert/strict");
const fs = require("node:fs");
const { runs } = require("../results/rspack-results.json");

const red = "rgb(255, 0, 0)",
  blue = "rgb(0, 0, 255)";
const color = { a: "rgb(0, 128, 0)", b: "rgb(255, 165, 0)" };
const middle = { a: ".sale", b: ".member" };
const rules = (route) => [".price", middle[route], ".vip"];
assert.deepEqual(
  runs.map((r) => r.mode),
  ["off", "on", "strict", "common"],
);

for (const { mode, assets, bytes, traces } of runs) {
  const dir = "results/css/" + mode + "/";
  const files = Object.keys(assets);
  assert.equal(files.length, { off: 2, on: 4, strict: 4, common: 3 }[mode]);
  assert.deepEqual(fs.readdirSync(dir).sort(), files.sort());
  let total = 0;
  for (const [file, asset] of Object.entries(assets)) {
    const css = fs.readFileSync(dir + file, "utf8");
    assert.equal(Buffer.byteLength(css), asset.bytes);
    total += asset.bytes;
    const selectors = css
      .split("}")
      .slice(0, -1)
      .map((rule) => rule.split("{")[0].trim());
    assert.deepEqual(selectors, asset.selectors);
  }
  assert.equal(bytes, total);
  assert.deepEqual(
    traces.map((t) => t.seq),
    ["aba", "bab"],
  );
  for (const { seq, steps } of traces) {
    const [a, b] = seq;
    assert.equal(steps.map((s) => s.route).join(""), seq);
    // Each nested array is one stylesheet, in DOM order.
    const initial =
      mode === "off"
        ? [rules(a)]
        : mode === "common"
          ? [[".price", ".vip"], [middle[a]]]
          : rules(a).map((c) => [c]);
    const appended = mode === "off" ? rules(b) : [middle[b]];
    for (const [i, step] of steps.entries()) {
      const sheetOrder = step.files.map((f) => assets[f].selectors);
      assert.deepEqual(sheetOrder, i === 0 ? initial : [...initial, appended]);
      const ordinary = mode === "off" && i === 2 ? red : color[step.route];
      const vip =
        mode === "common" || (mode !== "off" && i === 1)
          ? color[step.route]
          : blue;
      assert.deepEqual(step.colors, [ordinary, vip]);
    }
    assert.deepEqual(steps[1].files, steps[2].files);
  }
}
console.log("Verified 4 Rspack builds, 13 CSS assets and 24 navigation steps.");
