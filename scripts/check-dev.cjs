const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright-core");
const { openPage } = require("./rspack-test.cjs");
const { runs } = require("../results/rspack-results.json");

// Compare dev with the production fixtures by content, since filenames differ.
async function main() {
  const origins = { off: "http://127.0.0.1:8080", on: "http://127.0.0.1:8088" };
  const browser = await chromium.launch({ channel: "chrome" });
  let checked = 0;
  try {
    for (const { scenario, mode, pages } of runs) {
      const key = scenario + "/" + mode;
      for (const [id, expected] of Object.entries(pages)) {
        const dir = origins[mode] + "/" + scenario + "/";
        const actual = await openPage(browser, dir + "?page=" + id);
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
  console.log("Verified " + checked + " direct rspack dev pages");
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
