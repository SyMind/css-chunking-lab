const { chromium } = require("playwright-core");
const { spawn, execFileSync } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const next = require.resolve("next/dist/bin/next");
const port = process.env.LAB_PORT || "39643";
const url = "http://127.0.0.1:" + port;

async function withServer(app, mode, bundler, run) {
  const cwd = path.resolve("examples", app);
  const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1", CASE_MODE: mode };
  console.log("Building", app, mode, bundler);
  execFileSync(process.execPath, [next, "build", "--" + bundler], {
    cwd,
    env,
    stdio: "inherit",
  });
  const child = spawn(
    process.execPath,
    [next, "start", "-H", "127.0.0.1", "-p", port],
    { cwd, env, stdio: ["ignore", "pipe", "inherit"] },
  );
  const done = once(child, "exit");
  let timer;
  try {
    await new Promise((resolve, reject) => {
      let log = "";
      timer = setTimeout(
        () => reject(Error("Next.js startup timed out")),
        30000,
      );
      done.then(
        () => reject(Error("Next.js exited before it was ready")),
        reject,
      );
      child.stdout.on("data", (data) => {
        log += data;
        if (/ready in/i.test(log)) resolve();
      });
    });
    await run();
  } finally {
    clearTimeout(timer);
    if (child.exitCode === null && child.signalCode === null)
      child.kill("SIGTERM");
    await done;
  }
}

async function observe(browser, seq, fullPage = false) {
  const p = await browser.newPage();
  const steps = [],
    network = [],
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (res) => {
    const req = res.request();
    if (req.isNavigationRequest() || req.headers().rsc === "1") {
      network.push([
        new URL(res.url()).pathname,
        req.resourceType(),
        req.headers().rsc || null,
        res.headers()["content-type"],
      ]);
    }
  });
  try {
    for (const [i, route] of [...seq].entries()) {
      if (!i || fullPage)
        await p.goto(url + "/" + route, { waitUntil: "networkidle" });
      else await p.click('a[href="/' + route + '"]');
      await p.waitForSelector('[data-page="' + route + '"]');
      await p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      const step = await p.evaluate(() => {
        const prices = [...document.querySelectorAll(".price")];
        return {
          route: document.querySelector("[data-page]").dataset.page,
          colors: prices.map((el) => getComputedStyle(el).color),
          css: [...document.querySelectorAll("link[rel=stylesheet]")].map(
            (link) => [...link.sheet.cssRules].map((rule) => rule.selectorText),
          ),
        };
      });
      steps.push(step);
    }
    assert.deepEqual(errors, []);
    assert.equal(
      network.filter((x) => x[1] === "document").length,
      fullPage ? seq.length : 1,
    );
    return { seq, steps, network };
  } finally {
    await p.close();
  }
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome" });
  const info = {
    next: require("next/package.json").version,
    chrome: browser.version(),
  };
  const prices = [],
    navigation = [];
  try {
    for (const mode of ["off", "default", "strict"]) {
      await withServer("prices", mode, "webpack", async () => {
        for (const seq of ["aba", "bab"])
          prices.push({ mode, ...(await observe(browser, seq)) });
      });
    }
    for (const bundler of ["turbopack", "webpack"]) {
      await withServer("navigation", "default", bundler, async () => {
        for (const kind of ["link", "full"]) {
          navigation.push({
            bundler,
            kind,
            ...(await observe(browser, "aba", kind === "full")),
          });
        }
      });
    }
  } finally {
    await browser.close();
  }
  for (const [key, runs] of [
    ["next", prices],
    ["navigation", navigation],
  ]) {
    fs.writeFileSync(
      "results/" + key + "-results.json",
      JSON.stringify({ ...info, runs }, null, 2) + "\n",
    );
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
