const fs = require("node:fs");
const path = require("node:path");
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

// Keep the page previews as real Rspack HTML files. Only the inspector needs
// an index so it can show file contents even when opened over file://.
async function buildAll() {
  const builds = [];
  const cases = {};
  for (const config of configs) {
    const stats = await build(config);
    const dir = config.output.path;
    const read = (name) => fs.readFileSync(path.join(dir, name), "utf8");
    const css = {};
    for (const asset of stats.assets) {
      if (asset.name.endsWith(".css")) css[asset.name] = read(asset.name);
    }
    const pages = {};
    for (const id of ["a", "b"]) {
      const html = read(id + ".html");
      pages[id] = Array.from(
        html.matchAll(/<link\b[^>]*\bhref="\.\/([^"]+\.css)"/g),
        (m) => m[1],
      );
      if (
        !pages[id].length ||
        pages[id].some((name) => !Object.hasOwn(css, name))
      ) {
        throw Error(
          "Unexpected stylesheets in " + config.name + "/" + id + ".html",
        );
      }
    }
    cases[config.name] = { css, pages };
    builds.push({ config, stats });
  }
  fs.writeFileSync(
    path.resolve(__dirname, "../out/demo-data.js"),
    "window.rspackDemo = " + JSON.stringify(cases) + ";\n",
  );
  return builds;
}
module.exports = { buildAll };
if (require.main === module)
  buildAll().then(() => console.log("Open docs/demo.html"));
