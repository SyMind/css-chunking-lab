const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");
const { buildAll } = require("./build.cjs");

// Start each route in a fresh document. Rspack loads the route CSS at runtime.
async function openPage(browser, url) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.setDefaultTimeout(5000);
  try {
    const response = await page.goto(url);
    const html = await response.text();
    assert.doesNotMatch(html, /<link[^>]*rel=["']stylesheet["']/i);
    await page.waitForSelector("main > *");
    const data = await page.evaluate(() => {
      const elements = [...document.querySelectorAll("main > *")];
      return {
        files: Array.from(document.styleSheets, (sheet) =>
          sheet.href.split("/").pop(),
        ),
        classes: elements.map((el) => el.className),
        colors: elements.map((el) =>
          el.matches("button")
            ? getComputedStyle(el).backgroundColor
            : getComputedStyle(el).color,
        ),
      };
    });
    await page.waitForSelector("footer a");
    const route = new URL(url).searchParams.get("page");
    assert.ok((await page.title()).endsWith("Page " + route.toUpperCase()));
    assert.deepEqual(
      await page.locator("footer a").allTextContents(),
      data.files,
    );
    if (data.classes.includes("footer")) {
      const toggle = page.locator("#overlap");
      await toggle.check();
      const footer = page.locator("main .footer");
      const loose = new URL(url).pathname.includes("/layout-loose/");
      const expected =
        loose && route === "a" ? data.colors[1] : data.colors.at(-1);
      assert.equal(
        await footer.evaluate((el) => getComputedStyle(el).color),
        expected,
      );
      assert.deepEqual(
        await page.evaluate(() =>
          Array.from(document.styleSheets, (sheet) =>
            sheet.href.split("/").pop(),
          ),
        ),
        data.files,
      );
      if (url.startsWith("http")) {
        assert.equal(await page.locator("a[data-mode]").count(), 2);
        for (const link of await page.locator("a[data-mode]").all()) {
          const target = new URL(await link.getAttribute("href"));
          assert.equal(target.searchParams.get("page"), route);
          assert.equal(target.searchParams.get("overlap"), "1");
        }
      }
      await toggle.uncheck();
      assert.equal(
        await footer.evaluate((el) => getComputedStyle(el).color),
        data.colors.at(-1),
      );
    }
    assert.equal(await page.locator("iframe").count(), 0);
    assert.deepEqual(errors, []);
    return data;
  } finally {
    await page.close();
  }
}

async function main() {
  const builds = await buildAll();
  const browser = await chromium.launch({ channel: "chrome" });
  const report = {
    rspack: require("@rspack/core/package.json").version,
    chrome: browser.version(),
    runs: [],
  };
  try {
    for (const { config, stats } of builds) {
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
      for (const id of ["a", "b"])
        pages[id] = await openPage(
          browser,
          pathToFileURL(path.join(dir, "index.html")).href + "?page=" + id,
        );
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
module.exports = { openPage };
if (require.main === module)
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
