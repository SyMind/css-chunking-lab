import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
const { runs } = JSON.parse(fs.readFileSync("results/rspack-results.json"));
function expected(mode, path) {
  const run = runs.find((r) => r.mode === mode);
  return run.traces.find((t) => t.seq.startsWith(path)).steps[path.length - 1];
}
try {
  for (const width of [1280, 390, 320]) {
    const p = await browser.newPage({ viewport: { width, height: 850 } });
    p.setDefaultTimeout(3500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(new URL("../index.html", import.meta.url).href);
    const status = await p.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      targets: [...document.links]
        .filter((a) => a.getAttribute("href").startsWith("#"))
        .every((a) => document.querySelector(a.hash)),
      headings: document.querySelectorAll("h2").length,
      tables: document.querySelectorAll("table").length,
    }));
    console.log(status, errors);
    assert.equal(status.width, width);
    assert(status.targets && status.headings === 5);
    async function checkPanel(id, step) {
      const panel = p.locator("#" + id);
      const files = await panel.locator(".filename").allTextContents();
      const colors = await panel
        .locator(".price")
        .evaluateAll((arr) => arr.map((el) => getComputedStyle(el).color));
      assert.deepEqual(files, step.files);
      assert.deepEqual(colors, step.colors);
    }
    for (const order of ["off", "common", "reverse", "on"]) {
      await p.click("[data-order=" + order + "]");
      if (order === "reverse") {
        await checkPanel("split", {
          files: [...expected("common", "a").files].reverse(),
          colors: ["rgb(255, 0, 0)", "rgb(0, 0, 255)"],
        });
      } else {
        await checkPanel("split", expected(order, "a"));
      }
    }
    for (const mode of ["on", "strict", "common"]) {
      await p.click("[data-mode=" + mode + "]");
      for (const seq of ["a", "ab", "aba", "b", "ba", "bab"]) {
        await p.click("[data-seq=" + seq + "]");
        await checkPanel("off", expected("off", seq));
        await checkPanel("comparison", expected(mode, seq));
      }
    }
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
