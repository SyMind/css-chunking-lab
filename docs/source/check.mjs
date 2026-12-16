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
    assert(status.targets && status.headings === 6);
    const log = p.locator("#call-log");
    const cssOrder = p.locator("#runtime .panel").last().locator(".order code");
    assert.equal(await log.textContent(), "尚未调用");
    for (const expected of ["base", "base → sale", "base → sale → disabled"]) {
      await p.click("#run-call");
      assert.equal(await log.textContent(), expected);
      assert.equal(await cssOrder.textContent(), "base → disabled → sale");
    }
    assert.equal(await p.locator("#run-call").isDisabled(), true);
    await p.click("#reset-calls");
    assert.equal(await log.textContent(), "尚未调用");
    assert.equal(await p.locator("#run-call").isEnabled(), true);
    async function checkPair(section, scenario, mode) {
      const href = await p
        .locator("#" + section + " .open-demo")
        .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
      assert.deepEqual(
        href,
        ["a", "b"].map(
          (id) =>
            `http://127.0.0.1:${mode === "on" ? 8088 : 8080}/${scenario}/?page=${id}`,
        ),
      );
      const run = runs.find((r) => r.scenario === scenario && r.mode === mode);
      if (section === "scope") {
        const counts = await p.locator("#scope .file-count").textContent();
        assert.deepEqual(counts.match(/\d+/g).map(Number), [
          Object.keys(run.assets).length,
          run.pages.a.files.length,
          run.pages.b.files.length,
        ]);
      }
      for (const [i, id] of ["a", "b"].entries()) {
        const expected = run.pages[id];
        const panel = p.locator("#" + section + " .panel").nth(i);
        if (section !== "split")
          assert.equal(
            await panel.locator(".button-class").textContent(),
            expected.classes[0],
          );
        const files = await panel.locator(".filename").allTextContents();
        const colors = await panel
          .locator(".preview button")
          .evaluateAll((arr) =>
            arr.map((el) => getComputedStyle(el).backgroundColor),
          );
        assert.deepEqual(files, expected.files);
        assert.deepEqual(colors, expected.colors);
        const wrong = mode === "off";
        assert.equal(await panel.locator(".wrong").count(), Number(wrong));
      }
    }
    for (const mode of ["off", "on"]) {
      await p.click("[data-order=" + mode + "]");
      await checkPair("split", "global", mode);
    }
    await checkPair("scope", "global", "on");
    for (const scenario of ["global", "local"]) {
      await p.click("[data-scope=" + scenario + "]");
      for (const mode of ["off", "on"]) {
        await p.click("[data-mode=" + mode + "]");
        await checkPair("scope", scenario, mode);
      }
    }
    const layout = p.locator("#layout");
    async function checkLayout(id, overlap) {
      for (const [index, scenario] of ["layout", "layout-loose"].entries()) {
        const run = runs.find((r) => r.scenario === scenario);
        const expected = run.pages[id];
        const panel = layout.locator(".panel").nth(index);
        assert.deepEqual(
          await panel.locator(".filename").allTextContents(),
          expected.files,
        );
        assert.deepEqual(
          (await panel.locator("h4").textContent()).match(/\d+/g).map(Number),
          [
            expected.files.length,
            expected.files.reduce((sum, f) => sum + run.assets[f], 0),
          ],
        );
        const colors = await panel
          .locator(".layout-preview span")
          .evaluateAll((els) => els.map((el) => getComputedStyle(el).color));
        const desired = [...expected.colors];
        if (index === 1 && overlap && id === "a") desired[2] = desired[1];
        assert.deepEqual(colors, desired);
        assert.equal(
          await panel.locator(".open-demo").getAttribute("href"),
          `http://127.0.0.1:8088/${scenario}/?page=${id}` +
            (overlap ? "&overlap=1" : ""),
        );
      }
    }
    await checkLayout("a", false);
    await layout.locator("#overlap").check();
    await checkLayout("a", true);
    await layout.locator("[data-layout=b]").click();
    await checkLayout("b", true);
    await layout.locator("#overlap").uncheck();
    await checkLayout("b", false);
    await layout.locator("[data-layout=a]").click();
    await checkLayout("a", false);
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
