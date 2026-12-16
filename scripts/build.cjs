const { rspack } = require("@rspack/core");
const configs = require("../rspack.config.cjs")();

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

async function buildAll() {
  const builds = [];
  for (const config of configs) {
    const stats = await build(config);
    builds.push({ config, stats });
  }
  return builds;
}
module.exports = { buildAll };
