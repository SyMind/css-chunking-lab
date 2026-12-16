import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";

const { runs } = JSON.parse(fs.readFileSync("results/rspack-results.json"));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  p.setDefaultTimeout(5000);
  const url = process.argv[2] || new URL("../demo.html", import.meta.url).href;
  await p.goto(url);
  await p.keyboard.press("ArrowRight");
  await p.locator('iframe[src$="/global/all/a.html"]').waitFor();
  await p.keyboard.press("ArrowLeft");
  await p.locator('iframe[src$="/global/off/a.html"]').waitFor();
  assert.equal(await p.locator("option").count(), runs.length);
  for (const { scenario, mode, pages } of runs) {
    const key = scenario + "/" + mode;
    await p.locator("#cases").selectOption(key);
    await p.waitForURL((url) => url.hash === "#" + key);
    for (const [i, id] of ["a", "b"].entries()) {
      const article = p.locator("article").nth(i);
      const path = "/out/" + key + "/" + id + ".html";
      await p.locator('iframe[src$="' + path + '"]').waitFor();
      const frame = await (
        await article.locator("iframe").elementHandle()
      ).contentFrame();
      await frame.waitForURL("**" + path);
      assert.equal(
        await article.locator("a").evaluate((a) => a.href),
        frame.url(),
      );
      await frame.locator("button:disabled").waitFor();
      const colors = await frame
        .locator("button")
        .evaluateAll((nodes) =>
          nodes.map((n) => getComputedStyle(n).backgroundColor),
        );
      const files = await frame.evaluate(() =>
        Array.from(document.styleSheets, (s) => s.href.split("/").pop()),
      );
      assert.deepEqual(colors, pages[id].colors);
      assert.deepEqual(files, pages[id].files);
      assert.deepEqual(
        await article.locator(".files code").allTextContents(),
        files,
      );
      await article.locator(".files button").first().click();
      const source = fs.readFileSync("out/" + key + "/" + files[0], "utf8");
      assert.ok(
        (await article.locator("pre").textContent()).includes(source.trim()),
      );
    }
  }
  await p.setViewportSize({ width: 360, height: 820 });
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    360,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Verified 22 Rspack HTML previews, stylesheet order and CSS viewer.",
  );
} finally {
  await browser.close();
}
