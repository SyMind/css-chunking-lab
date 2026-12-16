const path = require("node:path");
const { rspack } = require("@rspack/core");
const { CssChunkingPlugin } = rspack.experiments;

// off 和 on 仅相差一个插件，两组都保留 Rspack 默认的 SplitChunks。
const variants = {
  off: {},
  on: { plugins: [new CssChunkingPlugin()] },
  strict: { plugins: [new CssChunkingPlugin({ strict: true })] },
  common: {
    splitChunks: {
      cacheGroups: {
        default: false,
        defaultVendors: false,
        commonCSS: {
          test: /\.css$/,
          chunks: "all",
          minChunks: 2,
          name: "common",
          enforce: true,
        },
      },
    },
  },
};

module.exports = Object.entries(variants).map(([name, options]) => ({
  name,
  context: __dirname,
  mode: "production",
  entry: "./index.js",
  devtool: false,
  output: {
    path: path.resolve(__dirname, "../../out", name),
    publicPath: "./",
    clean: true,
  },
  module: { rules: [{ test: /\.css$/, type: "css" }] },
  optimization: {
    minimize: false,
    ...(options.splitChunks ? { splitChunks: options.splitChunks } : {}),
  },
  plugins: [
    new rspack.HtmlRspackPlugin({ template: "./index.html" }),
    ...(options.plugins || []),
  ],
}));
