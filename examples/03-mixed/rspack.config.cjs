const { CssChunkingPlugin } = require("@rspack/core").rspack.experiments;
const { project } = require("../project.cjs");

module.exports = (env = {}) =>
  project(env, {
    context: __dirname,
    name: env.loose ? "mixed-loose" : "mixed",
    port: 8083,
    entry: "./index.js",
    optimization: { splitChunks: { minSize: 0 } },
    plugins:
      process.env.CSS_CHUNKING === "1"
        ? [new CssChunkingPlugin({ strict: !env.loose })]
        : [],
  });
