const assert = require("node:assert/strict");
const fs = require("node:fs");
const { runs } = require("../results/rspack-results.json");

// Each string describes the rules in one CSS file. Each pair describes A and B.
const rules = {
  base: ["ui_base", "#1e40af"],
  sale: ["action", "#047857"],
  signup: ["action", "#7c3aed"],
  localSale: ["ui_sale", "#047857"],
  localSignup: ["ui_signup", "#7c3aed"],
  disabled: ["ui_disabled", "#64748b"],
};
const expected = {
  "global/off": [
    ["base disabled", "sale"],
    ["base disabled", "signup"],
  ],
  "local/off": [
    ["base disabled", "localSale"],
    ["base disabled", "localSignup"],
  ],
  "mixed/off": [
    ["base disabled", "localSale"],
    ["base disabled", "signup"],
  ],
  "reversed/off": [["localSale localSignup"], ["localSale localSignup"]],
  "global/on": [
    ["base", "sale", "disabled"],
    ["base", "signup", "disabled"],
  ],
  "local/on": [
    ["base localSale localSignup disabled"],
    ["base localSale localSignup disabled"],
  ],
  "mixed/on": [
    ["base localSale", "disabled"],
    ["base localSale", "signup", "disabled"],
  ],
  "reversed/on": [
    ["localSale", "localSignup"],
    ["localSignup", "localSale"],
  ],
};
const gray = "rgb(100, 116, 139)",
  green = "rgb(4, 120, 87)",
  purple = "rgb(124, 58, 237)";
const key = (r) => r.scenario + "/" + r.mode;
assert.deepEqual(runs.map(key), Object.keys(expected));
for (const run of runs) {
  const name = key(run);
  const dir = "results/css/" + name + "/";
  const contents = {};
  assert.deepEqual(fs.readdirSync(dir).sort(), Object.keys(run.assets).sort());
  let total = 0;
  for (const [file, bytes] of Object.entries(run.assets)) {
    const css = fs.readFileSync(dir + file, "utf8");
    assert.equal(Buffer.byteLength(css), bytes);
    total += bytes;
    const matches = css.matchAll(/\.(\w+)\s*\{\s*background-color:\s*(#\w+)/g);
    contents[file] = Array.from(matches, ([, cls, color]) => {
      const match = Object.keys(rules).find(
        (k) => rules[k][0] === cls && rules[k][1] === color,
      );
      assert.ok(match, css);
      return match;
    }).join(" ");
  }
  assert.equal(total, run.bytes);
  assert.deepEqual(
    Object.values(contents).sort(),
    [...new Set(expected[name].flat())].sort(),
  );
  for (const [i, id] of ["a", "b"].entries()) {
    const page = run.pages[id];
    assert.deepEqual(
      page.files.map((f) => contents[f]),
      expected[name][i],
      name + "/" + id,
    );
    if (run.scenario === "reversed") {
      const preservesOrder = run.mode === "on";
      assert.deepEqual(page.classes, ["ui_sale ui_signup"]);
      assert.deepEqual(page.colors, [
        id === "b" && preservesOrder ? green : purple,
      ]);
      continue;
    }
    const local =
      run.scenario === "local" || (run.scenario === "mixed" && id === "a");
    const cls =
      "ui_base " + (local ? (id === "a" ? "ui_sale" : "ui_signup") : "action");
    assert.deepEqual(page.classes, [cls, cls + " ui_disabled"]);
    const active = id === "a" ? green : purple;
    // The shared chunk precedes the page color, overriding disabled gray only when off.
    assert.deepEqual(
      page.colors,
      [active, run.mode === "on" ? gray : active],
      name + "/" + id,
    );
  }
}
console.log(
  "Verified " +
    runs.length +
    " builds and " +
    runs.length * 2 +
    " independent page loads.",
);
