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
      resolve(stats.toJson({ all: false, assets: true, warnings: true }));
    });
  });
}

async function navigate(browser, dir, seq, assets) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.setDefaultTimeout(8000);
  try {
    await page.goto(
      pathToFileURL(path.join(dir, "index.html")).href + "#" + seq[0],
    );
    const steps = [];
    for (const [index, route] of [...seq].entries()) {
      if (index) await page.click('button[value="' + route + '"]');
      await page.waitForSelector('main[data-page="' + route + '"]');
      const data = await page.evaluate(() => ({
        route: document.querySelector("main").dataset.page,
        files: Array.from(
          document.querySelectorAll('link[rel="stylesheet"]'),
          (link) => link.href.split("/").pop(),
        ),
        colors: Array.from(
          document.querySelectorAll("main p"),
          (el) => getComputedStyle(el).color,
        ),
      }));
      for (const file of data.files) assert.ok(assets[file], file);
      steps.push(data);
    }
    assert.deepEqual(errors, []);
    return { seq, steps };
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
      const mode = config.name,
        dir = config.output.path;
      const assets = {};
      for (const name of stats.assets
        .map((a) => a.name)
        .filter((name) => name.endsWith(".css"))
        .sort()) {
        const css = fs.readFileSync(path.join(dir, name), "utf8");
        const selectors = Array.from(
          css.matchAll(/(\.\w+)\s*\{/g),
          (m) => m[1],
        );
        assets[name] = { bytes: Buffer.byteLength(css), selectors };
      }
      const traces = [];
      for (const seq of ["aba", "bab"])
        traces.push(await navigate(browser, dir, seq, assets));
      const bytes = Object.values(assets).reduce(
        (total, a) => total + a.bytes,
        0,
      );
      console.log(
        mode,
        bytes + " B",
        assets,
        traces[0].steps.map((s) => s.colors),
      );
      report.runs.push({ mode, bytes, assets, traces });
    }
  } finally {
    await browser.close();
  }
  for (const { mode, assets } of report.runs) {
    const snapshot = path.join("results/css", mode);
    fs.mkdirSync(snapshot, { recursive: true });
    for (const file of Object.keys(assets))
      fs.copyFileSync(path.join("out", mode, file), path.join(snapshot, file));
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
