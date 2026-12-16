import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
const next = JSON.parse(fs.readFileSync("results/next-results.json")).runs;
const rs = JSON.parse(fs.readFileSync("results/rspack-results.json")).runs;
for (const run of next) {
  assert.deepEqual(
    run.network.map((x) => x[1]),
    ["document", "fetch", "fetch"],
  );
  if (run.mode === "strict")
    assert.deepEqual(
      run.steps,
      next.find((x) => x.mode === "default" && x.seq === run.seq).steps,
    );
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
    const prices = (id) =>
      p
        .locator("#" + id + " .price")
        .evaluateAll((arr) => arr.map((el) => getComputedStyle(el).color));
    for (const order of ["first", "last", "apart"]) {
      await p.click("[data-order=" + order + "]");
      const expected =
        order === "last"
          ? ["rgb(255, 0, 0)", "rgb(0, 0, 255)"]
          : rs.find((x) => x.mode === (order === "apart" ? "strict" : "common"))
              .steps[0].colors;
      assert.deepEqual(await prices("split"), expected);
    }
    for (const seq of ["a", "b", "ab", "aba", "ba", "bab", "ab"]) {
      await p.click("[data-seq=" + seq + "]");
      for (const id of ["off", "strict"])
        assert.deepEqual(
          await prices(id),
          next.find((x) => x.mode === id && x.seq.startsWith(seq)).steps[
            seq.length - 1
          ].colors,
        );
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
