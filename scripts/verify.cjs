const assert = require("node:assert/strict");
const fs = require("node:fs");
const { runs } = require("../results/rspack-results.json");

// Each string describes the rules in one CSS file. Each pair describes A and B.
const rules = {
  header: ["header", "#1e40af"],
  title: ["title", "#1e40af"],
  author: ["author", "#047857"],
  content: ["content", "#1e40af"],
  feedback: ["feedback", "#047857"],
  sidebar: ["sidebar", "#047857"],
  footer: ["footer", "#64748b"],
  base: ["base", "#1e40af"],
  sale: ["action", "#047857"],
  signup: ["action", "#7c3aed"],
  localSale: ["action_*", "#047857"],
  localSignup: ["action_*", "#7c3aed"],
  disabled: ["disabled", "#64748b"],
};
const article = [
  "header",
  "sidebar",
  "title",
  "author",
  "content",
  "feedback",
  "footer",
];
const about = ["header", "title", "content", "footer"];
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
  "mixed-loose/on": [
    ["base localSale disabled"],
    ["base localSale disabled", "signup"],
  ],
  "layout/on": [article, about],
  "layout-loose/on": [
    [about.join(" "), "sidebar", "author", "feedback"],
    [about.join(" ")],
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
  const classes = {};
  assert.deepEqual(fs.readdirSync(dir).sort(), Object.keys(run.assets).sort());
  let total = 0;
  for (const [file, bytes] of Object.entries(run.assets)) {
    const css = fs.readFileSync(dir + file, "utf8");
    assert.equal(Buffer.byteLength(css), bytes);
    total += bytes;
    const matches = css.matchAll(
      /\.([\w-]+)\s*\{\s*(?:background-)?color:\s*(#\w+)/g,
    );
    contents[file] = Array.from(matches, ([, cls, color]) => {
      const selector = /^action_[\w-]{5}$/.test(cls) ? "action_*" : cls;
      const match = Object.keys(rules).find(
        (k) => rules[k][0] === selector && rules[k][1] === color,
      );
      assert.ok(match, css);
      classes[match] = cls;
      return match;
    }).join(" ");
  }
  assert.equal(total, run.bytes);
  if (classes.localSale && classes.localSignup)
    assert.notEqual(classes.localSale, classes.localSignup);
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
    if (run.scenario === "layout" || run.scenario === "layout-loose") {
      const blue = "rgb(30, 64, 175)";
      assert.deepEqual(page.classes, id === "a" ? article : about);
      assert.deepEqual(
        page.colors,
        id === "a"
          ? [blue, green, blue, green, blue, green, gray]
          : [blue, blue, blue, gray],
      );
      continue;
    }
    if (run.scenario === "reversed") {
      const preservesOrder = run.mode === "on";
      assert.deepEqual(page.classes, [
        classes.localSale + " " + classes.localSignup,
      ]);
      assert.deepEqual(page.colors, [
        id === "b" && preservesOrder ? green : purple,
      ]);
      continue;
    }
    const local =
      run.scenario === "local" ||
      (run.scenario.startsWith("mixed") && id === "a");
    const theme = id === "a" ? classes.localSale : classes.localSignup;
    const cls = "base " + (local ? theme : "action");
    assert.deepEqual(page.classes, [cls, cls + " disabled"]);
    const active = id === "a" ? green : purple;
    // In loose mode the local page works, but the global theme on B wins.
    const disabledWins =
      run.mode === "on" && !(run.scenario === "mixed-loose" && id === "b");
    assert.deepEqual(
      page.colors,
      [active, disabledWins ? gray : active],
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
