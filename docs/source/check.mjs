import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
const { runs } = JSON.parse(fs.readFileSync("results/rspack-results.json"));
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
    assert(status.targets && status.headings === 4);
    const log = p.locator("#call-log");
    assert.equal(await log.textContent(), "空");
    for (const [index, expected] of [
      "base",
      "base → sale",
      "base → sale",
      "base → sale → disabled",
    ].entries()) {
      await p.click("#run-call");
      assert.equal(await log.textContent(), expected);
      if (index === 2)
        assert.match(await p.locator("#call-result").textContent(), /命中缓存/);
    }
    assert.equal(await p.locator("#run-call").isDisabled(), true);
    await p.click("#reset-calls");
    assert.equal(await log.textContent(), "空");
    assert.equal(await p.locator("#run-call").isEnabled(), true);
    async function checkPair(section, scenario, mode) {
      const reverse = mode === "reverse";
      const href = await p
        .locator("#" + section + " .open-demo")
        .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
      assert.deepEqual(
        href,
        reverse
          ? []
          : ["a", "b"].map(
              (id) =>
                "http://127.0.0.1:8080/" +
                scenario +
                "/" +
                mode +
                "/" +
                id +
                ".html",
            ),
      );
      const run = runs.find(
        (r) =>
          r.scenario === scenario && r.mode === (reverse ? "common" : mode),
      );
      for (const [i, id] of ["a", "b"].entries()) {
        const expected = run.pages[id];
        const panel = p.locator("#" + section + " .panel").nth(i);
        const files = await panel.locator(".filename").allTextContents();
        const colors = await panel
          .locator(".preview button")
          .evaluateAll((arr) =>
            arr.map((el) => getComputedStyle(el).backgroundColor),
          );
        assert.deepEqual(
          files,
          reverse ? [...expected.files].reverse() : expected.files,
        );
        assert.deepEqual(
          colors,
          reverse
            ? ["rgb(30, 64, 175)", "rgb(100, 116, 139)"]
            : expected.colors,
        );
        const wrong =
          reverse ||
          mode === "common" ||
          (mode === "all" && id === "a") ||
          (scenario === "mixed" && mode === "on" && id === "b");
        assert.equal(await panel.locator(".wrong").count(), Number(wrong));
      }
    }
    for (const mode of ["off", "all", "common", "reverse", "on"]) {
      await p.click("[data-order=" + mode + "]");
      await checkPair("split", "global", mode);
    }
    for (const scenario of ["global", "mixed", "local"]) {
      await p.click("[data-scope=" + scenario + "]");
      for (const mode of ["off", "on", "strict"]) {
        await p.click("[data-mode=" + mode + "]");
        await checkPair("scope", scenario, mode);
      }
    }
    await p.locator("#scope summary").first().click();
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
