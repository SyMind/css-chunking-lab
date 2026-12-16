const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright-core");
const { openPage } = require("./rspack-test.cjs");
const { runs } = require("../results/rspack-results.json");

// Compare dev with the production fixtures by content, since filenames differ.
async function main() {
  const origin = process.argv[2] || "http://127.0.0.1:8080";
  const browser = await chromium.launch({ channel: "chrome" });
  let checked = 0;
  try {
    for (const { scenario, mode, pages } of runs) {
      if (process.argv[3] && scenario !== process.argv[3]) continue;
      const key = scenario + "/" + mode;
      for (const [id, expected] of Object.entries(pages)) {
        const dir = origin + "/" + key + "/";
        const actual = await openPage(browser, dir + id + ".html");
        assert.deepEqual(actual.colors, expected.colors, key + "/" + id);
        assert.deepEqual(actual.classes, expected.classes);
        assert.equal(actual.files.length, expected.files.length);
        for (const [i, name] of actual.files.entries()) {
          const response = await fetch(dir + name);
          assert.equal(response.status, 200);
          const css = fs.readFileSync(
            "results/css/" + key + "/" + expected.files[i],
            "utf8",
          );
          assert.equal(await response.text(), css, key + "/" + name);
        }
        checked++;
      }
    }
  } finally {
    await browser.close();
  }
  assert.ok(checked);
  console.log("Verified " + checked + " direct rspack dev pages at " + origin);
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
