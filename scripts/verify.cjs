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
  "global/off": [["base sale disabled"], ["base signup disabled"]],
  "global/all": [["base sale signup disabled"], ["base sale signup disabled"]],
  "global/common": [
    ["base disabled", "sale"],
    ["base disabled", "signup"],
  ],
  "global/on": [
    ["base", "sale", "disabled"],
    ["base", "signup", "disabled"],
  ],
  "global/strict": [
    ["base", "sale", "disabled"],
    ["base", "signup", "disabled"],
  ],
  "local/off": [["base localSale disabled"], ["base localSignup disabled"]],
  "local/common": [
    ["base disabled", "localSale"],
    ["base disabled", "localSignup"],
  ],
  "local/on": [
    ["base localSale localSignup disabled"],
    ["base localSale localSignup disabled"],
  ],
  "local/strict": [
    ["base localSale localSignup disabled"],
    ["base localSale localSignup disabled"],
  ],
  "mixed/off": [["base localSale disabled"], ["base signup disabled"]],
  "mixed/common": [
    ["base disabled", "localSale"],
    ["base disabled", "signup"],
  ],
  "mixed/on": [
    ["base localSale disabled"],
    ["base localSale disabled", "signup"],
  ],
  "mixed/strict": [
    ["base localSale", "disabled"],
    ["base localSale", "signup", "disabled"],
  ],
  "reversed/off": [["localSale localSignup"], ["localSignup localSale"]],
  "reversed/common": [["localSale localSignup"], ["localSale localSignup"]],
  "reversed/on": [["localSale localSignup"], ["localSale localSignup"]],
  "reversed/strict": [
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
      const preservesOrder = run.mode === "off" || run.mode === "strict";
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
    // Record known failures explicitly so a change in either direction is visible.
    const active = id === "a" && name !== "global/all" ? green : purple;
    const disabled =
      run.mode === "common" || (name === "mixed/on" && id === "b")
        ? active
        : gray;
    assert.deepEqual(page.colors, [active, disabled], name + "/" + id);
  }
}
console.log(
  "Verified " +
    runs.length +
    " builds and " +
    runs.length * 2 +
    " independent page loads.",
);
