const { rspack } = require("@rspack/core");
const fs = require("node:fs"),
  path = require("node:path"),
  { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");
const routes = ["a", "b"];
const cls = { a: "sale", b: "member" };
const commonCSS = {
  test: /\.css$/,
  chunks: "all",
  name: "common",
  minChunks: 2,
  enforce: true,
};
(async () => {
  const report = {
    rspack: require("@rspack/core/package.json").version,
    runs: [],
  };
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    // Extract the same side-effect CSS imports as the App Router pages.
    const entry = {};
    fs.mkdirSync("out/entries", { recursive: true });
    for (const k of routes) {
      const page = "examples/prices/app/" + k + "/page.js";
      const source = fs.readFileSync(page, "utf8");
      const imports = [...source.matchAll(/^import\s+['"]([^'"]+\.css)['"]/gm)];
      if (imports.length !== 3)
        throw Error("Expected three CSS imports in " + page);
      entry[k] = "./out/entries/" + k + ".js";
      fs.writeFileSync(
        entry[k],
        imports
          .map(
            ([, name]) =>
              "import " +
              JSON.stringify("../../examples/prices/app/" + k + "/" + name),
          )
          .join("\n"),
      );
    }
    for (const mode of ["default", "common", "strict"]) {
      const out = path.resolve("out", "rs-" + mode);
      const compiler = rspack({
        mode: "production",
        entry,
        output: { publicPath: "./", path: out },
        optimization: {
          minimize: false,
          ...(mode === "default"
            ? {}
            : {
                splitChunks:
                  mode === "common"
                    ? {
                        cacheGroups: {
                          default: false,
                          defaultVendors: false,
                          commonCSS,
                        },
                      }
                    : false,
              }),
        },
        module: { rules: [{ test: /\.css$/, type: "css" }] },
        plugins: [
          ...(mode === "strict"
            ? [new rspack.experiments.CssChunkingPlugin({ strict: true })]
            : []),
          ...routes.map(
            (k) =>
              new rspack.HtmlRspackPlugin({
                filename: k + ".html",
                chunks: [k],
                templateContent:
                  '<!doctype html><html><head></head><body><p class="price ' +
                  cls[k] +
                  '">99</p><p class="price ' +
                  cls[k] +
                  ' vip">79</p></body></html>',
              }),
          ),
        ],
      });
      const stats = await new Promise((resolve, reject) =>
        compiler.run((e, r) => (e ? reject(e) : resolve(r))),
      );
      await new Promise((res, rej) =>
        compiler.close((e) => (e ? rej(e) : res())),
      );
      if (stats.hasErrors())
        throw Error(stats.toString({ all: false, errors: true }));
      const run = { mode, steps: [], warnings: stats.hasWarnings() };
      for (const k of routes) {
        const p = await browser.newPage();
        await p.goto(pathToFileURL(path.join(out, k + ".html")).href);
        const { files, colors } = await p.evaluate(() => ({
          files: Array.from(
            document.querySelectorAll("link[rel=stylesheet]"),
            (l) => l.getAttribute("href"),
          ),
          colors: [...document.querySelectorAll("p")].map(
            (el) => getComputedStyle(el).color,
          ),
        }));
        const css = files.map((f) =>
          fs.readFileSync(path.join(out, f), "utf8").trim(),
        );
        console.log(mode, k, colors, files, css);
        run.steps.push({ k, css, files, colors });
        await p.close();
      }
      report.runs.push(run);
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(
    "results/rspack-results.json",
    JSON.stringify(report, null, 2) + "\n",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
