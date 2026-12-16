const { rspack } = require("@rspack/core");
const createConfigs = require("../rspack.config.cjs");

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

function configsFor(value) {
  const before = process.env.CSS_CHUNKING;
  try {
    process.env.CSS_CHUNKING = value;
    return createConfigs();
  } finally {
    if (before === undefined) delete process.env.CSS_CHUNKING;
    else process.env.CSS_CHUNKING = before;
  }
}

async function buildAll() {
  const builds = [];
  for (const config of [...configsFor("0"), ...configsFor("1")]) {
    const stats = await build(config);
    builds.push({ config, stats });
  }
  return builds;
}
module.exports = { buildAll };
