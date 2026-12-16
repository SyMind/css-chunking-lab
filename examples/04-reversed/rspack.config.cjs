const { CssChunkingPlugin } = require("@rspack/core").rspack.experiments;
const { project } = require("../project.cjs");

module.exports = (env = {}) =>
  project(env, {
    context: __dirname,
    name: "reversed",
    port: 8084,
    entry: "./index.js",
    optimization: { splitChunks: { minSize: 0 } },
    plugins:
      process.env.CSS_CHUNKING === "1"
        ? [new CssChunkingPlugin({ strict: true })]
        : [],
  });
