const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");
const { rspack } = require("@rspack/core");
const configs = require("../examples/rspack/rspack.config.cjs");

function build(config) {
  return new Promise((resolve, reject) => {
    rspack(config, (err, stats) => {
      if (err) return reject(err);
      if (stats.hasErrors())
        return reject(Error(stats.toString({ all: false, errors: true })));
      if (stats.hasWarnings())
        console.warn(stats.toString({ all: false, warnings: true }));
      resolve(stats.toJson({ all: false, assets: true }));
    });
  });
}

// Each HTML gets a fresh browser context. No scripts append or reorder links.
async function openPage(browser, dir, id) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.setDefaultTimeout(5000);
  try {
    await page.goto(pathToFileURL(path.join(dir, id + ".html")).href);
    await page.waitForSelector("main button:disabled");
    const data = await page.evaluate(() => {
      const buttons = [...document.querySelectorAll("main button")];
      return {
        files: Array.from(document.styleSheets, (sheet) =>
          sheet.href.split("/").pop(),
        ),
        classes: buttons.map((button) => button.className),
        colors: buttons.map(
          (button) => getComputedStyle(button).backgroundColor,
        ),
      };
    });
    assert.deepEqual(errors, []);
    return data;
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome" });
  const report = {
    rspack: require("@rspack/core/package.json").version,
    chrome: browser.version(),
    runs: [],
  };
  try {
    for (const config of configs) {
      const stats = await build(config);
      const [scenario, mode] = config.name.split("/");
      const dir = config.output.path;
      const assets = {};
      const snapshot = path.join("results/css", scenario, mode);
      fs.mkdirSync(snapshot, { recursive: true });
      for (const name of stats.assets
        .map((a) => a.name)
        .filter((n) => n.endsWith(".css"))
        .sort()) {
        const css = fs.readFileSync(path.join(dir, name));
        fs.writeFileSync(path.join(snapshot, name), css);
        assets[name] = css.length;
      }
      const pages = {};
      for (const id of ["a", "b"]) pages[id] = await openPage(browser, dir, id);
      const bytes = Object.values(assets).reduce((sum, n) => sum + n, 0);
      console.log(
        config.name,
        bytes + " B",
        ...Object.values(pages).map((p) => p.files.join(" → ")),
      );
      report.runs.push({ scenario, mode, bytes, assets, pages });
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(
    "results/rspack-results.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
