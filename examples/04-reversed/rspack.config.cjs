const { CssChunkingPlugin } = require("@rspack/core").rspack.experiments;
const { project } = require("../project.cjs");

module.exports = (env = {}) =>
  project(env, {
    context: __dirname,
    name: "reversed",
    port: 8084,
    entry: { a: "./a.js", b: "./b.js" },
    variants: {
      off: {}, // 默认 SplitChunks
      common: {
        optimization: {
          splitChunks: {
            cacheGroups: {
              default: false,
              defaultVendors: false,
              css: {
                test: /\.css$/,
                chunks: "all",
                minChunks: 2,
                name: "common",
                enforce: true,
              },
            },
          },
        },
      },
      on: { plugins: [new CssChunkingPlugin()] },
      strict: { plugins: [new CssChunkingPlugin({ strict: true })] },
    },
  });
